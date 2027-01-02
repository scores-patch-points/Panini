// ud-tokenize.js — raw text → the treebank's SYNTACTIC words, for any language with a UD treebank. Everything is learned from the treebank's
// own training split; nothing names a language:
//   contractions   a surface token the treebank writes as a multiword token ("del" → de el, "du" → de le, "zum" → zu dem) is expanded to its
//                  most frequent parts, when it is a multiword token more often than a word of its own
//   elision        a chunk that is no known word splits after an apostrophe whose left side is a known word ("L'aéroport" → L' aéroport)
//   abbreviations  a chunk the treebank keeps whole with its final period ("Inc.", "Dr.") keeps it
//   no spaces      a run of characters from a script the treebank writes without spaces (Han, Hiragana, Katakana, Thai …) is cut by a
//                  character segmenter trained on the treebank's own word boundaries
// Output keeps byte spans into the text: { form, start, end }; the parts of a contraction share the contraction's span.
// WHOLE PIECES (2026-12-25): where a pieces table is held for the cutter's prior (tables/ud-pieces-<code>.json.gz, scripts/build-cut-pieces.mjs), the cut above is only the first
// proposal: cutWhole (ud-tokenizer.js) then picks the best cut of the text into whole pieces, by the pieces the fitting trees counted. With no table the cut above stands, unchanged.
import { partsHere } from "./cut-where.js";
import { Perceptron, seeded } from "./english-parser.js";
import { affixPeel } from "./ear.js";
import { cutWhole, loadPieces, UD_PIECES_SCHEMA } from "./ud-tokenizer.js";
import { featctxDirs, IS_NODE } from "../../the-fold/prior-source.mjs";
import { nonCommercial } from "../../the-fold/mode.mjs";
const nodeFs = IS_NODE ? (await import("node:fs")).default : null, nodePath = IS_NODE ? (await import("node:path")).default : null, nodeZlib = IS_NODE ? (await import("node:zlib")).default : null;

export const UD_TOKENIZER_SCHEMA = "UDTokenizer@1";
const UNSPACED = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}]/u;
const PUNCT = /[\p{P}\p{S}]/u;
const lc = (s) => s.toLowerCase();

/** the character class a segmenter feature names: script for letters, digit, punctuation, space */
const kind = (c) => (!c ? "_" : /\p{Script=Han}/u.test(c) ? "H" : /\p{Script=Hiragana}/u.test(c) ? "h" : /\p{Script=Katakana}/u.test(c) ? "k" : /\d/.test(c) ? "D" : /\p{L}/u.test(c) ? "L" : PUNCT.test(c) ? "P" : "S");
function segFeats(cs, i) {
  const c = (k) => cs[i + k] ?? "_", t = (k) => kind(cs[i + k]);
  return ["b", `c0=${c(0)}`, `c-1=${c(-1)}`, `c1=${c(1)}`, `c-2=${c(-2)}`, `c2=${c(2)}`, `c-1c0=${c(-1)}${c(0)}`, `c0c1=${c(0)}${c(1)}`, `c-2c-1=${c(-2)}${c(-1)}`, `c-1c1=${c(-1)}${c(1)}`,
    `t0=${t(0)}`, `t-1t0=${t(-1)}${t(0)}`, `t0t1=${t(0)}${t(1)}`, `t-1t0t1=${t(-1)}${t(0)}${t(1)}`];
}

/** trainTokenizer(sents, { iterations }) → UDTokenizer@1 JSON. sents: parseConllu's shape (tokens and multi) */
export function trainTokenizer(sents, { iterations = 5, seed = "ud-tokenize", log = null } = {}) {
  const asMwt = new Map(), asWord = new Map(), words = new Set(), abbrev = new Set();
  for (const s of sents) {
    for (const t of s.tokens) { const f = lc(t.form); words.add(f); asWord.set(f, (asWord.get(f) ?? 0) + 1); if (/\p{L}\.$/u.test(t.form) && t.form.length > 2) abbrev.add(f); }
    for (const m of s.multi ?? []) {
      const form = lc(m.form ?? m.surface ?? ""), [a, b] = String(m.id ?? m.range ?? "").split("-").map(Number);
      if (!form || !a || !b) continue;
      const parts = s.tokens.slice(a - 1, b).map((t) => lc(t.form)).join(" "), e = asMwt.get(form) ?? new Map();
      e.set(parts, (e.get(parts) ?? 0) + 1); asMwt.set(form, e);
    }
  }
  // an abbreviation keeps its period only when the treebank writes the word with it more often than without ("Inc." yes, "kg." no:
  // "kg" is the unit, and "60 kg." ends a sentence)
  for (const a of [...abbrev]) if ((asWord.get(a) ?? 0) <= (asWord.get(a.slice(0, -1)) ?? 0)) abbrev.delete(a);
  const mwt = {};
  for (const [form, e] of asMwt) { const n = [...e.values()].reduce((x, y) => x + y, 0); if (n > (asWord.get(form) ?? 0)) mwt[form] = [...e.entries()].sort((x, y) => y[1] - x[1])[0][0].split(" "); }
  // the segmenter: only when the treebank has words in an unspaced script
  let segmenter = null;
  const runs = [];
  for (const s of sents) { const ws = s.tokens.map((t) => t.form).filter((f) => UNSPACED.test(f)); if (ws.length) { const cs = [], tags = []; for (const t of s.tokens) { const ch = [...t.form]; ch.forEach((c, k) => { cs.push(c); tags.push(k === 0 ? 1 : 0); }); } runs.push({ cs, tags }); } }
  if (runs.length > sents.length * 0.3) {
    const P = new Perceptron(["I", "B"]), rnd = seeded(seed);
    for (let it = 0; it < iterations; it++) {
      const order = runs.map((_, i) => i); for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
      let ok = 0, n = 0;
      for (const i of order) { const { cs, tags } = runs[i]; for (let k = 0; k < cs.length; k++) { const f = segFeats(cs, k), g = P.best(f); P.update(tags[k], g, f); ok += g === tags[k]; n++; } }
      log?.(`segmenter iteration ${it + 1}: ${(100 * ok / n).toFixed(2)}% boundaries`);
    }
    P.average(); segmenter = P.toJSON();
  }
  // multi-character punctuation the treebank keeps whole ("``", "''", "..."), clitics it writes after a hyphen ("-il", "-t-il"), and whether it
  // cuts words at their hyphens ("Bosnien - Herzegowina"): it does when words with an inner hyphen are rarer as words than as text
  const punctRuns = [...words].filter((w) => w.length > 1 && [...w].every((c) => PUNCT.test(c)));
  const hyphenClitics = [...words].filter((w) => /^-\p{L}/u.test(w));
  let inText = 0, asWords = 0;
  for (const s of sents) { inText += (s.text?.match(/\p{L}-\p{L}/gu) ?? []).length; asWords += s.tokens.filter((t) => /\p{L}-\p{L}/u.test(t.form)).length; }
  return { schema: UD_TOKENIZER_SCHEMA, mwt, abbrev: [...abbrev], words: [...words].filter((w) => /['’]$/.test(w)), punctRuns, hyphenClitics, splitHyphens: inText > 0 && asWords < inText / 2, suffixClitics: suffixClitics(sents), numberParts: numberPartsOf(sents), segmenter };
}

// SUFFIX CLITICS, LEARNED. A multiword token list names only the contractions the treebank happened to hold ("Today's"), so the same ending on a
// word it never saw stays glued ("Arafat's"). An ending is a productive clitic when the treebank cuts it off many DIFFERENT words and almost
// always cuts it where a word ends in it; both are counted on the training split, nothing is listed by hand and no language is named. An ending
// that merely often ends words ("lo" in "cielo") fails the second count.
// TYPED GAP (nexus rule 13): these three lines are typed in, not derived. Varied one at a time on UD_English-EWT train (2026-11-30): MAX learns
// the same endings for 3 to 8; SHARE for 0.5 to 0.95; STEMS does make the difference (2-3 adds "'re", 6 drops "'ve", 10 leaves "'s" and "n't").
const CLITIC_STEMS = 5, CLITIC_SHARE = 0.9, CLITIC_MAX = 4;
const apo = (s) => lc(s).replace(/’/g, "'");
function suffixClitics(sents) {
  const stems = new Map(), cut = new Map(), surfaces = new Map();
  const bump = (m, k) => m.set(k, (m.get(k) ?? 0) + 1);
  for (const s of sents) {
    const inside = new Set();
    for (const m of s.multi ?? []) {
      const form = apo(m.form ?? m.surface ?? ""), [a, b] = String(m.id ?? m.range ?? "").split("-").map(Number);
      if (!form || !a || !b) continue;
      for (let i = a; i <= b; i++) inside.add(i);
      bump(surfaces, form);
      const parts = s.tokens.slice(a - 1, b).map((t) => apo(t.form));
      // only a cut that leaves the letters as they are can be made on an unseen word ("cats's" → cats 's; "du" → de le cannot)
      if (parts.length < 2 || parts.join("") !== form) continue;
      const tail = parts.at(-1), stem = form.slice(0, form.length - tail.length);
      if (!stem || [...tail].length > CLITIC_MAX) continue;
      (stems.get(tail) ?? stems.set(tail, new Set()).get(tail)).add(stem); bump(cut, tail);
    }
    s.tokens.forEach((t, k) => { if (!inside.has(k + 1)) bump(surfaces, apo(t.form)); });
  }
  const out = [];
  for (const [tail, set] of stems) {
    if (set.size < CLITIC_STEMS) continue;
    let ending = 0; for (const [w, n] of surfaces) if (w.length > tail.length && w.endsWith(tail)) ending += n;
    if ((cut.get(tail) ?? 0) / Math.max(1, ending) >= CLITIC_SHARE) out.push(tail);
  }
  return out.sort((a, b) => b.length - a.length || (a < b ? -1 : 1));
}

/** loadTokenizer(json) → a tokenizer tokenizeWith() takes */
export function loadTokenizer(json, { pieces, numberParts = null } = {}) {
  // the pieces table that goes with this prior: handed in (null = none), else the one in the table homes that records this prior's own fitting file
  const table = pieces === undefined ? piecesTableFor(json) : pieces;
  const loaded = table ? loadPieces(table) : null;
  return { numbersWhole: numbersStayWhole(json.numberParts ?? numberParts), pieces: loaded, piecesLicence: table ? { licence: table.licence ?? null, noncommercial: table.noncommercial === true } : null, mwt: new Map(Object.entries(json.mwt ?? {})), abbrev: new Set((json.abbrev ?? []).filter((w) => !loaded?.slips.has(w))), elided: new Set((json.words ?? []).map((w) => w.replace(/’/g, "'"))), punctRuns: [...(json.punctRuns ?? [])].sort((a, b) => b.length - a.length),
    clitics: [...(json.hyphenClitics ?? [])].sort((a, b) => b.length - a.length), splitHyphens: !!json.splitHyphens, suffixes: [...(json.suffixClitics ?? [])].sort((a, b) => b.length - a.length), seg: json.segmenter ? Perceptron.fromJSON(json.segmenter) : null };
}

/** a word with its productive suffix clitics cut off, the last written last ("shouldn't've" → should n't 've); the word itself when it carries
 *  none, or when the treebank gave its own split for it (mwt) */
function cutSuffixes(tok, word) {
  const tails = []; let rest = word;
  for (let guard = 0; guard < 3; guard++) {
    if (tok.mwt.has(lc(rest))) break;
    const flat = apo(rest), s = tok.suffixes.find((x) => flat.length > x.length && flat.endsWith(x) && /[\p{L}\p{N}]/u.test(flat.slice(0, -x.length)));
    if (!s) break;
    tails.unshift(rest.slice(rest.length - s.length)); rest = rest.slice(0, rest.length - s.length);
  }
  return [rest, ...tails];
}

/** a word never met whole, with the bound ending the trees cut off words of its stem's class ("aiutami" -> aiuta mi, though only "aiutarmi" was met): the endings, the classes that carry them and how often each
 *  was cut are counted in the language's contractions prior, the stem has to be a word met. The word itself where the trees gave their own split, or no such prior is held (tok.bound) */
function cutBound(tok, word) { const cut = tok.bound && !tok.mwt.has(lc(word)) ? affixPeel(word, tok.bound) : null; return cut?.tail ? cut.parts : [word]; }

/** cut a run of unspaced characters into words with the segmenter */
function segmentRun(seg, run, at = 0, margins = null) { const cs = [...run], out = []; let cur = "", o = at; cs.forEach((c, k) => { if (k > 0) { const f = segFeats(cs, k); if (margins) { const s = seg.scores(f); margins.set(o, s[1] - s[0]); } if (seg.best(f) === 1) { out.push(cur); cur = ""; } } cur += c; o += c.length; }); if (cur) out.push(cur); return out; }

// THE PIECES TABLES, found once: every ud-pieces-*.json.gz in the table homes (the one door's list, prior-source.mjs) and in their nc/ folders (tables counted from non-commercial trees are kept apart
// there and say so in their header), each kept by the sha256 of the fitting file its cutter's prior was learned from. A prior that records no fitting file has no table; a table for another fitting
// file is not this prior's. Nothing is looked up by a language's name.
let piecesHeld = null;
function piecesTableFor(json) {
  const key = json?.source?.sha256; if (!key || !IS_NODE) return null;
  if (!piecesHeld) { piecesHeld = new Map();
    for (const home of featctxDirs()) for (const dir of nonCommercial() ? [home, nodePath.join(home, "nc")] : [home]) { /* tables/nc/ is read in non-commercial mode only (the-fold/mode.mjs) */ let names = []; try { names = nodeFs.readdirSync(dir).filter((f) => f.startsWith("ud-pieces-") && f.endsWith(".json.gz")).sort(); } catch { continue; }
      for (const f of names) { try { const t = JSON.parse(nodeZlib.gunzipSync(nodeFs.readFileSync(nodePath.join(dir, f)))), k = t?.cutter?.sha256; if (t?.schema === UD_PIECES_SCHEMA && k && !piecesHeld.has(k)) piecesHeld.set(k, t); } catch { /* an unreadable table is no table */ } } } }
  return piecesHeld.get(key) ?? null;
}

// A NUMBER WHOLE ACROSS ITS SPACE (2027-01-01). The cut below parts at every space, so "2 428 km" was read as the number 2 and a noun 428. Whether thousands parted by a space are ONE word is the
// language's own habit, and the trees say it: French, Finnish and Latvian trees write "10 000" as one word every time, German and Norwegian ones never, and in Hebrew "101 104" is a score.
// numberPartsOf(sentences) counts it; the counts stand in the cutter's prior (`numberParts`) or in tables/number-parts.json (scripts/build-number-parts.mjs). With neither, or too few, the cut stands.
const GAP = "[ \\u00a0\\u2009\\u202f]", WHOLE = new RegExp(`^\\d{1,3}(?:${GAP}\\d{3})+(?:[.,]\\d+)?$`), HEAD = /^\d{1,3}$/, PART = /^\d{3}$/, LAST = /^\d{3}[.,]\d+$/, ONE_GAP = new RegExp(`^${GAP}$`);
export function numberPartsOf(sents) {
  let whole = 0, apart = 0;
  for (const s of sents) s.tokens.forEach((t, k) => { const next = s.tokens[k + 1]?.form ?? "", before = s.tokens[k - 1]?.form ?? ""; if (WHOLE.test(t.form)) whole++; else if (HEAD.test(t.form) && !/\d$/.test(before) && (PART.test(next) || LAST.test(next))) apart++; });
  return { whole, apart };
}
/** five or more, and nine in ten of them one word: five that all agree are the fewest that could not as well be a coin's */
export const numbersStayWhole = (c) => !!c && c.whole >= 5 && c.whole >= 9 * c.apart;
function joinNumbers(raw, cut) {
  const out = [];
  for (let i = 0; i < cut.length; i++) {
    let j = i; const t = cut[i];
    if (HEAD.test(t.form) && !/[\d.,]/.test(raw[t.start - 1] ?? "")) while (j + 1 < cut.length && ONE_GAP.test(raw.slice(cut[j].end, cut[j + 1].start)) && (PART.test(cut[j + 1].form) || LAST.test(cut[j + 1].form))) { j++; if (LAST.test(cut[j].form)) break; }
    out.push(j > i ? { form: raw.slice(t.start, cut[j].end), start: t.start, end: cut[j].end } : t); i = j;
  }
  return out;
}
/** tokenizeWith(tok, text) → [{ form, start, end }] the treebank's syntactic words */
// A LONG DASH IS NEVER INSIDE A WORD: "it?--why", "I--well", "Woodhouse—indeed" are two words and a dash, in any language. A single hyphen is the
// treebank's own policy (below) and is not touched. (Found 2026-12-22: "it?--why" was read as one word and became a second doer of "hear".)
const cutDashes = (chunk) => {
  if (chunk.includes("://")) return [[chunk, 0]];
  const out = []; let from = 0;
  for (const d of chunk.matchAll(/\p{Pd}{2,}|[\u2014\u2015]/gu)) { if (d.index > from) out.push([chunk.slice(from, d.index), from]); out.push([d[0], d.index]); from = d.index + d[0].length; }
  if (from < chunk.length) out.push([chunk.slice(from), from]);
  return out;
};
export function tokenizeWith(tok, text) { const cut = cutWith(tok, text); return tok.numbersWhole ? joinNumbers(String(text ?? ""), cut) : cut; }
function cutWith(tok, text) {
  if (!tok.pieces) return presentCut(tok, text);
  const raw = String(text ?? ""), margins = tok.seg && tok.pieces.scale ? new Map() : null, base = presentCut(tok, raw, margins);
  return cutWhole(raw, base, tok.pieces, { margins, open: (form, start, end) => { const here = tok.where ? partsHere(tok.where, form, raw, start, end) : undefined, parts = here === undefined ? tok.mwt.get(lc(form)) ?? tok.pieces.opens.get(lc(form)) : here; return parts ? opened(parts, form).map((x) => ({ form: x, start, end })) : null; } });
}
/** the present character table's margin for a word boundary at each place it judges: Map(offset -> margin). For the builder of the pieces table (how large its margins run). */
export function charMargins(tok, text) { const margins = new Map(); if (tok.seg) presentCut(tok, String(text ?? ""), margins); return margins; }
// a multiword token's parts, the first written as the token was (kept from the cut below, which did this in place)
const opened = (parts, p) => parts.map((x, k) => (k === 0 && /^\p{Lu}/u.test(p) ? x[0].toUpperCase() + x.slice(1) : x));
function presentCut(tok, text, margins = null) {
  const raw = String(text ?? ""), out = [];
  const push = (form, start, end) => out.push({ form, start, end });
  for (const m of raw.matchAll(/\S+/g)) for (const [piece, off] of cutDashes(m[0])) {
    let chunk = piece, at = m.index + off;
    if (tok.punctRuns.includes(chunk)) { push(chunk, at, at + chunk.length); continue; }   // a run the treebank writes as one mark stays one
    // leading and trailing punctuation, except an abbreviation's own period and a number's separators
    const lead = [], trail = [];
    const runAt = (end) => tok.punctRuns.find((r) => (end ? chunk.endsWith(r) : chunk.startsWith(r)) && chunk.length > r.length) ?? null;
    while (chunk.length > 1 && PUNCT.test(chunk[0]) && !/^['’]\p{L}/u.test(chunk)) { const r = runAt(false) ?? chunk[0]; lead.push(r); chunk = chunk.slice(r.length); }
    while (chunk.length > 1 && PUNCT.test(chunk.at(-1)) && !tok.abbrev.has(lc(chunk))) { const r = runAt(true) ?? chunk.at(-1); trail.unshift(r); chunk = chunk.slice(0, -r.length); }
    if (tok.punctRuns.includes(chunk) || (chunk.length > 1 && [...chunk].every((c) => PUNCT.test(c)) && !tok.punctRuns.length)) { push(chunk, at, at + chunk.length); at += chunk.length; for (const p of trail) { push(p, at, at + p.length); at += p.length; } continue; }
    for (const p of lead) { push(p, at, at + p.length); at += p.length; }
    const pieces = [];
    // an elided word glued to the next ("L'aéroport", "d'eau", "qu'il")
    const el = /^(\p{L}+['’])(\p{L}.*)$/u.exec(chunk);
    // an elision is the same word with a straight or a curly apostrophe ("l'", "l’")
    let rest = chunk; if (el && tok.elided.has(lc(el[1]).replace(/’/g, "'"))) { pieces.push(el[1]); rest = el[2]; }
    // a clitic after a hyphen ("a-t-il" → a -t-il), then the treebank's own hyphen policy
    const cl = tok.clitics.find((c) => lc(rest).endsWith(c) && rest.length > c.length);
    const tail = cl ? rest.slice(rest.length - cl.length) : null; if (cl) rest = rest.slice(0, rest.length - cl.length);
    const words = (tok.suffixes.length ? cutSuffixes(tok, rest) : [rest]).flatMap((w) => cutBound(tok, w));
    rest = words[0];
    if (tok.splitHyphens && /\p{L}-\p{L}/u.test(rest)) for (const x of rest.split(/(-)/)) { if (x) pieces.push(x); } else pieces.push(rest);
    pieces.push(...words.slice(1));
    if (tail) pieces.push(tail);
    for (const p of pieces) {
      if (tok.seg && UNSPACED.test(p)) {
        // split the chunk into unspaced runs and the rest (digits, Latin, punctuation inside it)
        for (const r of p.match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}\p{Script=Lao}\p{Script=Khmer}\p{Script=Myanmar}ー々〆]+|\d+(?:[.,]\d+)*|[\p{L}\p{M}]+|[^\s]/gu) ?? [p]) {
          const ws = UNSPACED.test(r) ? segmentRun(tok.seg, r, at, margins) : [r];
          for (const w of ws) { push(w, at, at + w.length); at += w.length; }
        }
        continue;
      }
      const here = tok.where ? partsHere(tok.where, p, raw, at, at + p.length) : undefined, parts = here === undefined ? tok.mwt.get(lc(p)) : here; // a word the trees write both ways: by what stands beside it
      if (parts) { opened(parts, p).forEach((x) => push(x, at, at + p.length)); at += p.length; }
      else { push(p, at, at + p.length); at += p.length; }
    }
    for (const p of trail) { push(p, at, at + p.length); at += p.length; }
  }
  // a run of unspaced script inside running punctuation-free text was handled above; trailing sentence punctuation is its own token
  return out;
}
