// cut-where — A WORD THE TREES WRITE BOTH WHOLE AND CUT. French "des" is "de" + "les" in "la porte des animaux" and one word, the plural of "un", in "ce sont des animaux"; English "its" is now and then "it" + "s".
// The tokenizer's table holds one cut for each such word and made it every time. Which it is, is weighed here from what stands beside it, as the trees count it:
//   the neighbour itself, leaning on its class (after a noun French "des" is nearly always cut, after a verb mostly not), a word never met leaning on its ending;
//   a neighbour of several classes ("porte", a door or carries) is each of them by its own count and by the word before it ("la porte");
//   a word that often stands before the bare first part ("parle de") more often has it inside the cut one too ("parle des livres").
// Nothing is typed in: the words, their cuts and the counts are a table (scripts/build-cut-where.mjs, tables/cut-where.json) that names the file it was counted in. A word not in it is cut as before.
import fs from "node:fs";
const END = 2, LEAST = 10, SHARE = 0.02, HOLD = 4; // letters of a neighbour's ending; a word is taken up when either way was met this often, and in this share of its places; how much the plainer count weighs
export const OPENS = "^", CLOSES = "$";
const low = (x) => String(x ?? "").toLowerCase().replace(/’/g, "'"), tail = (x) => x.slice(-END);
const own = (m, k) => (m && k != null && Object.hasOwn(m, k) ? m[k] : null);
const odds = (p) => { const q = Math.min(0.999, Math.max(0.001, p)); return Math.log(q / (1 - q)); };
const lean = (e, p) => (e ? (e[1] + HOLD * p) / (e[0] + e[1] + HOLD) : p);
const bump = (m, k, by = 1) => { m[k] = (own(m, k) ?? 0) + by; };
const most = (m) => Object.entries(m).sort((x, y) => y[1] - x[1] || (x[0] < y[0] ? -1 : 1))[0][0];
const sorted = (o) => Object.entries(o).sort((x, y) => (x[0] < y[0] ? -1 : 1));

const PIECE = /[\p{L}\p{M}\p{N}'’]+|[^\s]/gu; // regex-ok: a run of letters or one mark
/** what stands beside a place in a text: [the word or mark before, the one after, the one before the one before] */
export function beside(text, start, end) {
  const b = text.slice(Math.max(0, start - 80), start).match(PIECE) ?? [], a = text.slice(end, end + 60).match(PIECE) ?? [];
  return [b.length ? low(b.at(-1)) : OPENS, a.length ? low(a[0]) : CLOSES, b.length > 1 ? low(b.at(-2)) : OPENS];
}

/** how often a word stands before the bare first part of a cut: 0 never, or met too seldom to say; 1 under a twentieth of its places; 2 under a fifth; 3 more */
const taking = (T, part, x) => own(own(T.takes, part), x) ?? 0;
/** the classes a word may be here, each with its share; prior: the word before it, when known */
function classesOf(T, x, prior = null) {
  if (x === OPENS || x === CLOSES) return { [x]: 1 };
  const held = own(T.classes, x); if (!held) return null; if (typeof held === "string") return { [held]: 1 };
  const before = prior === null ? null : prior === OPENS ? OPENS : own(T.classes, prior), step = before && own(T.steps, typeof before === "string" ? before : most(before));
  const all = Object.values(T.every).reduce((a, b) => a + b, 0), from = step ? Object.values(step).reduce((a, b) => a + b, 0) : 0, out = {};
  for (const [c, n] of Object.entries(held)) out[c] = n * (step ? (((own(step, c) ?? 0) + HOLD * (T.every[c] / all)) / (from + HOLD)) / (T.every[c] / all) : 1);
  const sum = Object.values(out).reduce((a, b) => a + b, 0); for (const c of Object.keys(out)) out[c] /= sum; return out;
}

/** learnCutWhere(sents) → a language's table; sents: each a list of { form, upos, lemma, parts | null, partLemma } as written.
 *  { words: { word: { parts, all: [whole, cut], before, beforeClass, beforeEnd, beforeTakes, after, afterClass, afterEnd } }, classes, every, steps, takes } */
export function learnCutWhere(sents) {
  const all = {}, cuts = {}, seen = {}, lemma = {}, T = { words: {}, classes: {}, every: {}, steps: {}, takes: {} }, follows = {};
  for (const s of sents) for (const u of s) { const w = low(u.form); (own(all, w) ?? (all[w] = [0, 0]))[u.parts ? 1 : 0]++; bump(own(seen, w) ?? (seen[w] = {}), u.upos); if (u.parts) { const k = u.parts.map(low).join(" "); bump(own(cuts, w) ?? (cuts[w] = {}), k); lemma[k.split(" ")[0]] ??= low(u.partLemma ?? k.split(" ")[0]); } }
  for (const [w, [a, b]] of sorted(all)) if (Math.min(a, b) >= LEAST && Math.min(a, b) / (a + b) > SHARE) T.words[w] = { parts: most(cuts[w]).split(" "), all: [a, b], before: {}, beforeClass: {}, beforeEnd: {}, beforeTakes: {}, after: {}, afterClass: {}, afterEnd: {} };
  if (!Object.keys(T.words).length) return T;
  const firsts = new Map(Object.values(T.words).map((W) => [W.parts[0], lemma[W.parts[0]]]));
  for (const s of sents) s.forEach((u, i) => { const before = i ? s[i - 1] : null; bump(T.every, u.upos); bump(own(T.steps, before?.upos ?? OPENS) ?? (T.steps[before?.upos ?? OPENS] = {}), u.upos); if (before && !u.parts) for (const [f, l] of firsts) if (low(u.form) === f || low(u.lemma) === l) bump(own(follows, f) ?? (follows[f] = {}), low(before.form)); });
  for (const [w, m] of sorted(seen)) { const n = all[w][0] + all[w][1]; if (n < 2) continue; const kept = Object.entries(m).filter(([, k]) => k / n >= 0.1); T.classes[w] = kept.length > 1 ? Object.fromEntries(kept) : most(m); }
  for (const [f, m] of sorted(follows)) { T.takes[f] = {}; for (const [w, k] of sorted(m)) { const n = all[w][0] + all[w][1], r = k / n; if (n >= 5) T.takes[f][w] = r < 0.05 ? 1 : r < 0.2 ? 2 : 3; } }
  const add = (m, k, cut) => { (own(m, k) ?? (m[k] = [0, 0]))[cut ? 1 : 0]++; };
  for (const s of sents) s.forEach((u, i) => {
    const W = own(T.words, low(u.form)); if (!W) return;
    for (const [side, v, edge] of [["before", s[i - 1], OPENS], ["after", s[i + 1], CLOSES]]) { const x = v ? low(v.form) : edge, c = v?.upos ?? edge; add(W[side], x, u.parts); add(W[`${side}Class`], c, u.parts); add(W[`${side}End`], tail(x), u.parts); if (side === "before") add(W.beforeTakes, `${c} ${taking(T, W.parts[0], x)}`, u.parts); }
  });
  for (const W of Object.values(T.words)) for (const k of ["before", "after"]) for (const [x, [a, b]] of Object.entries(W[k])) if (a + b < 2) delete W[k][x]; // met once beside it: its class's count already holds it
  return T;
}
/** how likely the word is cut between these, 0 to 1. T: a language's table; prior: the word before the one before */
export function cutChance(T, word, before, after, prior = null) {
  const W = T.words[low(word)], p = W.all[1] / (W.all[0] + W.all[1]);
  const side = (s, x, y) => {
    const cs = classesOf(T, x, y); if (!cs) return lean(own(W[s], x), lean(own(W[`${s}End`], tail(x)), p));
    let sum = 0; for (const [c, share] of Object.entries(cs)) { const plain = lean(own(W[`${s}Class`], c), p); sum += share * (s === "before" ? lean(own(W.beforeTakes, `${c} ${taking(T, W.parts[0], x)}`), plain) : plain); }
    return lean(own(W[s], x), sum);
  };
  return 1 / (1 + Math.exp(-(odds(side("before", before, prior)) + odds(side("after", after, null)) - odds(p))));
}
/** the parts of a word at a place in a text, or null where it is whole there; undefined where this table says nothing of it */
export function partsHere(table, word, text, start, end) { const W = own(table?.words, low(word)); if (!W) return undefined; return cutChance(table, word, ...beside(text, start, end)) > 0.5 ? W.parts : null; }

let kept; const files = ["../../../tables/cut-where.json", "../../../tables/nc/cut-where.json"];
/** a language's table, or null; the non-commercial ones only when asked for */
export function cutWhereTable(code, { noncommercial = false } = {}) {
  kept ??= files.map((p) => { const u = new URL(p, import.meta.url); return fs.existsSync(u) ? JSON.parse(fs.readFileSync(u, "utf8")) : null; });
  return own(kept[0]?.languages, code) ?? (noncommercial ? own(kept[1]?.languages, code) : null);
}
