// voice.mjs — WHO SAID WHAT, inside a document. A layer beside the reader, like custody.mjs and claims.mjs. Pure: text, the file's own header and the reader's full output in; parts out.
//
// A file is not one voice. A part is a span of it with a voice:
//   own     the part's author or interviewee, speaking. `name` is theirs
//   other   somebody else: an interviewer, a writer printed beside the author. `name` when the file gives one, null when it doesn't
//   quoted  words inside quotation marks inside somebody else's part: not that writer's own assertion
//   nobody  not testimony at all: the file's header, a corpus's note, a transcriber's note
//   unknown the senses do not settle it
//
// MANY SENSES, ONE ANSWER. Each sense reads a different thing and says what it saw; the fold takes the most explicit:
//   1. the file's format        frontmatter, comment lines, transcriber's boilerplate          -> nobody
//   2. turns                    "Brenda: ..." or a declared name alone on a line               -> own if it is the interviewee, else other, by name
//   3. a byline                 "By X" heading the text under it                               -> own if X is the header's author, else own under X when no author is filed
//   4. how the text talks       a section that narrates the author BY NAME, as a subject, and never says "I" -> other (read off the reader's rows)
//   5. quotation marks          a sentence-length quotation inside an `other` part             -> quoted
//   6. the author line          nothing above spoke, and the file names one author             -> own, marked `presumed`
// Nothing here decides a claim is true. It decides who it belongs to, and says which sense said so, so a wrong call can be traced and revised.
//
// TYPED GAPS, declared and not measured (nexus rule 13): the three counts below are typed in. They are owed a null.
export const LIMITS = Object.freeze({ turnsPerLabel: 3, namedSubjects: 2, quoteWords: 6 });

const words = (s) => String(s).split(/\s+/).filter(Boolean); // regex-ok: whitespace in a file
const fold = (s) => String(s).normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase(); // regex-ok: combining accents, a character class
const nameTokens = (s) => (String(s ?? "").match(/\p{L}{3,}/gu) ?? []).map(fold); // regex-ok: letters of a name field in a header
const shares = (a, b) => { const B = new Set(nameTokens(b)); return nameTokens(a).some((t) => B.has(t)); };
// whose file it is. An author line can list the interviewer beside the interviewee, with their roles: the interviewer is not the author
const authorField = (h) => {
  const raw = h.author ?? h["interviewee/creator"] ?? h.interviewee ?? h.who ?? h.author_catalog ?? null; if (!raw) return null;
  const kept = String(raw).split(";").filter((part) => !fold(part).includes("(interviewer)"));
  return kept.join(";").trim() || null;
};

function linesOf(text) {
  const out = []; let at = 0;
  for (const raw of String(text).split("\n")) { out.push({ start: at, end: at + raw.length, text: raw.trim() }); at += raw.length + 1; }
  return out;
}

/** sense 1: what in the file is nobody's words */
function formatParts(text, lines) {
  const out = [], fm = /^---\n[\s\S]*?\n---\n/.exec(text); // regex-ok: a frontmatter block, a file format
  if (fm) out.push({ start: 0, end: fm[0].length, voice: "nobody", sense: "the file's header" });
  let i = 0;
  while (i < lines.length) {
    const l = lines[i];
    if (l.start < (fm?.[0].length ?? 0)) { i++; continue; }
    if (l.text.startsWith("#")) { let j = i; while (j + 1 < lines.length && (lines[j + 1].text.startsWith("#") || !lines[j + 1].text)) j++; out.push({ start: l.start, end: lines[j].end, voice: "nobody", sense: "a note about the file" }); i = j + 1; continue; }
    if (/^(produced by\b|transcriber'?s? note)/i.test(l.text)) { let j = i; while (j + 1 < lines.length && lines[j + 1].text) j++; out.push({ start: l.start, end: lines[j].end, voice: "nobody", sense: "a transcriber's note" }); i = j + 1; continue; } // regex-ok: two fixed boilerplate openings of a Project Gutenberg file
    i++;
  }
  return out;
}

/** sense 2: who has the floor, where a transcript says so */
function turnParts(text, lines, header) {
  const starts = [], subject = authorField(header);
  const labelled = new Map();
  for (const l of lines) { const m = /^(\p{L}[\p{L}\s.'-]{0,28}):\s/u.exec(l.text + " "); if (m) labelled.set(fold(m[1]), (labelled.get(fold(m[1])) ?? 0) + 1); } // regex-ok: a transcript's turn label, a file format
  const labels = new Set([...labelled].filter(([, n]) => n >= LIMITS.turnsPerLabel).map(([k]) => k));
  const declared = new Map();
  for (const l of lines) { const m = /^Name of (Interviewee|Interviewer)\s*[–—:-]\s*(.+)$/i.exec(l.text); if (m) declared.set(fold(m[2]), { name: m[2], role: fold(m[1]) }); } // regex-ok: an archive's header lines, a file format
  for (const l of lines) {
    if (labels.size >= 2) { const m = /^(\p{L}[\p{L}\s.'-]{0,28}):\s/u.exec(l.text + " "); if (m && labels.has(fold(m[1]))) starts.push({ at: l.start, name: m[1], own: subject ? shares(m[1], subject) : false }); } // regex-ok: a transcript's turn label, a file format
    else if (declared.size >= 2 && declared.has(fold(l.text))) { const d = declared.get(fold(l.text)); starts.push({ at: l.start, name: d.name, own: d.role === "interviewee" }); }
  }
  if (starts.length < 2) return [];
  const out = [{ start: 0, end: starts[0].at, voice: "unknown", sense: "before the first turn" }];
  starts.forEach((s, k) => out.push({ start: s.at, end: starts[k + 1]?.at ?? text.length, voice: s.own ? "own" : "other", name: s.name, sense: "a turn in a transcript" }));
  return out;
}

const isHeading = (lines, i) => {
  const t = lines[i].text; if (!t || t.length > 90) return false;
  if (t.length > 2 && t.startsWith("=") && t.endsWith("=")) return true;
  const letters = t.match(/\p{L}/gu) ?? []; // regex-ok: letters of a line, to see whether it is set in capitals
  return letters.length >= 4 && t === t.toUpperCase() && (i === 0 || !lines[i - 1].text);
};
// "By X" alone on a line, or "... by First Last" on a first line or a title. No `i` flag: it would let \p{Lu} match lower case, and "by sun or water" is not a byline
const NAME = String.raw`\p{Lu}[\p{L}.'-]*(?:\s+\p{Lu}[\p{L}.'-]*){1,4}`;
const bylineOf = (t, first) => {
  const bare = t.startsWith("=") && t.endsWith("=") ? t.slice(1, -1).trim() : t;
  const m = new RegExp(String.raw`^(?:By|BY|by)\s+(${NAME})\s*$`, "u").exec(bare) // regex-ok: the byline convention of a printed page, a file format
    ?? (first ? /\bBy\s+(\p{Lu}[\p{Lu}.'-]+(?:\s+\p{Lu}[\p{Lu}.'-]+){1,3})\b/u.exec(bare) ?? new RegExp(String.raw`\b[Bb]y\s+(\p{Lu}[\p{Ll}.'-]+(?:\s+\p{Lu}[\p{Ll}.'-]+){1,2})\s*$`, "u").exec(bare) : null); // regex-ok: the same convention, run on into a first line or a title
  return m ? m[1] : null;
};

/** senses 3, 4 and 6: sections under headings and bylines, and how each one talks */
function sectionParts(text, lines, header, read, speakerCode) {
  const author = authorField(header), body = lines.filter((l) => l.text);
  const titled = !author && header.title ? bylineOf(String(header.title), true) : null;
  const firstLine = body.find((l) => l.start > 0 && !l.text.startsWith("---") && !l.text.includes(": "));
  const cuts = [{ start: 0, byline: null }];
  lines.forEach((l, i) => {
    const by = bylineOf(l.text, l === firstLine);
    if (by) cuts.push({ start: l.start, byline: by });
    else if (isHeading(lines, i)) cuts.push({ start: l.start, byline: null });
  });
  const surnames = new Set(nameTokens(author)), out = [];
  let under = titled; // the byline the text is currently under: to begin with, one the file's own title gives
  cuts.forEach((c, k) => {
    const end = cuts[k + 1]?.start ?? text.length; if (end <= c.start) return;
    if (c.byline) under = c.byline;
    let named = 0, i1 = 0;
    for (const s of read?.sentences ?? []) {
      if (s.offset < c.start || s.offset >= end) continue;
      if ((s.word ?? []).some((w) => String(w.deprel).startsWith("nsubj") && w.upos === "PROPN" && surnames.has(fold(w.form)))) named++;
      if ((s.word ?? []).some((w) => w.upos === "PRON" && ["i", "me", "my"].includes(fold(w.form)))) i1++;
    }
    let part;
    if (author && named >= LIMITS.namedSubjects && i1 === 0) part = { voice: "other", name: null, sense: `talks about the author by name (${named} sentences) and never says "I"` };
    else if (under && (!author || shares(under, author) || fold(under) === "the author")) part = { voice: "own", name: author ?? under, sense: `under the byline "By ${under}"` };
    else if (under) part = { voice: "other", name: under, sense: `under the byline "By ${under}"` };
    else if (author) part = { voice: "own", name: author, sense: "presumed from the author line", presumed: true };
    else if (speakerCode) part = { voice: "own", name: speakerCode, sense: "presumed from the speaker code in the file name", presumed: true };
    else part = { voice: "unknown", name: null, sense: "no author, byline or turn" };
    out.push({ start: c.start, end, ...part });
  });
  return out;
}

/** sense 5: inside a written part, a sentence-length quotation is not the writer's own. Not inside a turn: people talking are transcribed */
function quoteParts(text, parts) {
  const out = [];
  for (const p of parts) {
    if (!["own", "other"].includes(p.voice) || p.sense === "a turn in a transcript") continue;
    let open = -1;
    for (let i = p.start; i < p.end; i++) {
      const ch = text[i];
      if (open < 0 && (ch === '"' || ch === "“")) open = i;
      else if (open >= 0 && (ch === '"' || ch === "”")) { if (words(text.slice(open + 1, i)).length >= LIMITS.quoteWords) out.push({ start: open, end: i + 1, voice: "quoted", name: null, sense: "inside quotation marks, in somebody else's text" }); open = -1; }
      else if (open >= 0 && ch === "\n" && text[i + 1] === "\n") open = -1;
    }
  }
  return out;
}

/** the parts of one file, most specific first. `read` is the reader's full output for it (sentences with words), or null: sense 4 then abstains */
export function voicesOf(text, { header = {}, read = null, speakerCode = null } = {}) {
  const lines = linesOf(text), nobody = formatParts(text, lines), turns = turnParts(text, lines, header);
  const main = turns.length ? turns : sectionParts(text, lines, header, read, speakerCode);
  return [...quoteParts(text, main), ...nobody, ...main];
}

/** whose a sentence is: the part that holds most of its characters, since a sentence can start on the last word of somebody else's turn. With no `end`, whose the character at `offset` is */
export function voiceAt(parts, offset, end = offset + 1) {
  const held = new Map(); let p = null, most = 0;
  for (let i = offset; i < end; i++) {
    const x = parts.find((q) => i >= q.start && i < q.end); if (!x) continue;
    const n = (held.get(x) ?? 0) + 1; held.set(x, n); if (n > most) { most = n; p = x; }
  }
  return p ? { voice: p.voice, name: p.name ?? null, sense: p.sense, ...(p.presumed ? { presumed: true } : {}) } : { voice: "unknown", name: null, sense: "outside every part" };
}
