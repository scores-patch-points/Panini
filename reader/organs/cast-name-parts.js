// cast-name-parts.js — A NAME'S PARTS THE PARSE ATTACHES TO IT (opt-in: readWith({ castNameParts: true }); off, nothing here runs and the entry is JSON-identical to base).
//
// The capital tier starts its run scan at a sentence's second token, because a capital that opens a sentence is the sentence's and not evidence of a name
// (surfaces.js::extractSurfaces). So in "Mara Quillfeather was a Scottish botanist." the being is "Quillfeather", mention [5,17), and "Mara" is outside it:
// the given-name prior never sees "Mara", the being has no gender, and "She" binds to nothing (found 2026-12-22 on a three-sentence test text).
// cast-identity.js repairs a name a capital run truncated by capitalisation and by recurrence; it has no step that reads the parse.
//
// The parse does say it: "Mara" is a proper-noun row attached to "Quillfeather" as `compound` (or `flat`). This step reads only those marks. For each mention of a
// being whose head row is a proper noun, a proper-noun row that the parse attaches to that head as compound/flat and that touches the mention (only white space
// between) joins the mention, repeatedly to the left. Nothing is decided by how a word looks: no capital test, no word list. A being whose head is not a proper
// noun, or a part that is not one, is left as it was.
//
// A join is REFUSED, and the mention left as it was, when: the mention does not lie inside one sentence; the part overlaps a mention of ANOTHER being (it is
// already that being's, and a name is never split between two); the join would start in the middle of a word (the character before it is a letter, a digit, a
// dash or an apostrophe: "Anne-Marie" would otherwise come out "Marie").
//
// Offsets: the parse's rows are relative to the sentence text the parser read, which is the newline-normalised text; the cast's spans are raw offsets. The caller
// hands in `toRaw(order, relative)` (read-core: raw(cuts[order].offset + relative)) so the two meet in raw space; without it the sentence's raw offset is used,
// which is exact when the text has no CRLF.
//
// Typed limits: a part that FOLLOWS the head ("Quillfeather Jr."), a name the parser writes with its FIRST word as head and the rest as `flat` (UD's own
// convention; this parser writes the first name as `compound`), a title the parser tags as a proper-noun compound ("Dr Quillfeather" joins as a name part),
// and nested mentions of two beings ("Quillfeather" inside "Quillfeather Jones": the shorter is extended, the longer is not) are not handled. Pure.

const NAME_ATTACH = new Set(["compound", "flat"]);                       // the parse's own relations for a name's parts (a subtype after ":" is the same relation)
const attachesAsName = (deprel) => NAME_ATTACH.has(String(deprel ?? "").split(":")[0]);
// regex-ok: one character of the raw text asked whether a word is still going (a letter, digit, dash or apostrophe), a Unicode class and no word list
const WORD_CONTINUES = /[\p{L}\p{N}\p{Pd}'’]/u;
const overlaps = (a0, a1, b0, b1) => a0 < b1 && b0 < a1;

/** extendByParse({ cast, parsed, text, bytes, toRaw }) -> { cast, joined: [{ ref, from, to, said }] } — `bytes[i]` is the UTF-8 byte offset of character i. */
export function extendByParse({ cast, parsed, text, bytes = null, toRaw = null }) {
  const joined = [], seen = new Set();
  const at = (s, rel) => (toRaw ? toRaw(s.order, rel) : s.offset + rel);
  const sentences = (parsed ?? []).filter((s) => s.rows).map((s) => ({ s, from: at(s, 0), to: at(s, s.text.length) }));
  const sentenceOf = (a) => sentences.find((x) => a >= x.from && a < x.to) ?? null;
  const owned = (cast ?? []).flatMap((row) => (row.mentionSpans ?? []).map(([a, b]) => ({ ref: row.ref, a, b })));
  const out = (cast ?? []).map((row) => {
    let changed = false;
    const spans = (row.mentionSpans ?? []).map(([a, b]) => {
      const w = sentenceOf(a);
      if (!w || b > w.to) return [a, b];                                                  // not inside one sentence: left alone
      const { s } = w, pos = (r) => ({ start: at(s, r.start), end: at(s, r.end) });
      const within = s.rows.filter((r) => Number.isFinite(r.start) && Number.isFinite(r.end) && pos(r).start >= a && pos(r).end <= b);
      const ids = new Set(within.map((r) => r.id));
      const head = within.find((r) => !ids.has(r.head)) ?? within[within.length - 1];
      if (!head || head.upos !== "PROPN") return [a, b];
      let from = a;
      for (;;) {
        const part = s.rows.find((r) => r.head === head.id && r.upos === "PROPN" && attachesAsName(r.deprel) && Number.isFinite(r.start) && Number.isFinite(r.end)
          && pos(r).end <= from && pos(r).start < from && text.slice(pos(r).end, from).trim() === "");
        if (!part) break;
        const p = pos(part);
        if (owned.some((o) => o.ref !== row.ref && overlaps(p.start, p.end, o.a, o.b))) break;     // already another being's
        from = p.start;
      }
      if (from !== a && from > 0 && WORD_CONTINUES.test(text[from - 1])) from = a;          // would start in the middle of a word
      if (from === a) return [a, b];
      changed = true;
      const key = `${row.ref}:${from}:${a}`;
      if (!seen.has(key)) { seen.add(key); joined.push({ ref: row.ref, from: a, to: from, said: text.slice(from, b) }); }
      return [from, b];
    });
    if (!changed) return row;
    const surfaces = [...new Set([...(row.allSurfaces ?? [row.surface]), ...spans.map(([a, b]) => text.slice(a, b))])];
    const surface = [...surfaces].sort((x, y) => y.length - x.length)[0];
    return { ...row, surface, allSurfaces: surfaces, mentionSpans: spans, mentionsAt: bytes ? spans.map(([a]) => bytes[a]) : row.mentionsAt };
  });
  return { cast: out, joined };
}
