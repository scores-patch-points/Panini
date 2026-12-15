// the-fold/fold-episodes.mjs: THE WHOLE BETWEEN A SENTENCE AND A DOCUMENT (2026-11-28, PREREG-ROUND36).
// Two things stand there, and they are kept apart by name:
//   a BLOCK    is what the DOCUMENT declares: a paragraph, a heading, a list item, a quotation, a speaker's turn. It is the author's (or the
//              transcriber's) assertion of where a unit begins. It is read from the document's own structure (markup, layout), taken as
//              evidence, never as the truth about meaning.
//   an EPISODE is what the READER finds: a run of sentences that hang together, found from the reading itself and blind to the blocks.
//              Its focus space is the referents alive inside it. (The distinction is van Dijk's: the episode is the unit of meaning, the
//              paragraph its surface expression; the focus space is Grosz and Sidner's.)
// Where a block boundary and an episode boundary fall together the boundary is settled; where they do not, each says something the other
// does not, and both are kept.
//
// EPISODES ARE FOUND TWO WAYS, each against the same reading with its order destroyed (no threshold is set by hand):
//   by CARRY   (the difference that makes a difference, turned from "how far back" to "where"): at a sentence, how much of what the next
//              `window` sentences mention was already mentioned in the `window` before it. Where nothing is carried over, forgetting
//              everything earlier changes nothing about what follows: a boundary. A boundary is a local minimum of carry at or below the
//              alpha quantile of the carry the SHUFFLED sentence order produces.
//   by SURPRISE (kernel/surprise-segments.js segmentBySurprise, unchanged): the stream of the codec's lemmas, a boundary where the ground
//              was most wrong, against the shuffled stream. A boundary inside a sentence is given to that sentence.
// The window for carry is DECLARED from a measurement, not chosen: on GUM dev 96% of he/she/it/they links reach no further than two
// sentences back (exploratory, 2026-11-28), so window = 2. alpha, draws, seed, order and minLength are the surprise rules janus holds
// (surprise-gate.mjs SURPRISE_DEFAULTS), received, not authored here.
//   blocksOfText(text)                          -> [{ at, end, kind: "p" }]   the blocks a plain text declares by layout: runs between blank lines
//   episodesByCarry(rows, mentions, opts)       -> { boundaries: [sentence index], carry: [per sentence], cut, sentences }
//   episodesBySurprise(rows, opts)              -> { boundaries: [sentence index], figures, cut, refused }
//   groupOfSentence(boundaries)                 -> (s) => the index of the episode sentence s lies in
// Nothing here reads a spelling: the carry is over referent ids, the surprise over lemmas the codec gave.
import { segmentBySurprise } from "../kernel/surprise-segments.js";
import { lcg, shuffled } from "../kernel/continuation.js";
import { SURPRISE_DEFAULTS } from "./surprise-gate.mjs";

export function blocksOfText(text) {
  const out = []; let at = 0; const T = String(text ?? ""), isBlank = (line) => { for (let i = 0; i < line.length; i++) { const c = line.charCodeAt(i); if (c !== 32 && c !== 9 && c !== 13) return false; } return true; };
  let start = null, pos = 0;
  while (pos <= T.length) { const nl = T.indexOf("\n", pos), end = nl < 0 ? T.length : nl, line = T.slice(pos, end);
    if (isBlank(line)) { if (start !== null) { out.push({ at: start, end: at, kind: "p" }); start = null; } } else { if (start === null) start = pos; at = end; }
    if (nl < 0) break; pos = nl + 1; }
  if (start !== null) out.push({ at: start, end: at, kind: "p" });
  return out;
}
const sentenceIndex = (rows) => { const order = [], seen = new Set(); for (const r of rows) if (!seen.has(r.s)) { seen.add(r.s); order.push(r.s); } return order; };
const quantile = (sorted, q) => sorted[Math.min(sorted.length - 1, Math.max(0, Math.floor(q * (sorted.length - 1))))];
export function episodesByCarry(rows, mentions, { window = 2, alpha = SURPRISE_DEFAULTS.alpha, draws = SURPRISE_DEFAULTS.draws, seed = SURPRISE_DEFAULTS.seed } = {}) {
  for (const [k, v] of Object.entries({ alpha, draws, seed, window })) if (!Number.isFinite(v)) throw new TypeError(`episodesByCarry: ${k} is declared (the surprise rules were not received)`);
  const order = sentenceIndex(rows), pos = new Map(order.map((s, i) => [s, i])), sets = order.map(() => new Set()); for (const m of mentions) { const i = pos.get(m.s); if (i !== undefined) sets[i].add(m.being); }
  const carryOf = (S) => S.map((_, i) => { if (i === 0) return 1; const before = new Set(), after = new Set(); for (let j = Math.max(0, i - window); j < i; j++) for (const x of S[j]) before.add(x); for (let j = i; j < Math.min(S.length, i + window); j++) for (const x of S[j]) after.add(x); if (!after.size) return 1; let c = 0; for (const x of after) if (before.has(x)) c++; return c / after.size; });
  const carry = carryOf(sets), rng = lcg(seed), pooled = []; for (let d = 0; d < draws; d++) for (const x of carryOf(shuffled(sets, rng)).slice(1)) pooled.push(x); pooled.sort((a, b) => a - b);
  if (!pooled.length) return { boundaries: [], carry, cut: null, sentences: order };
  const cut = quantile(pooled, alpha), boundaries = [];
  for (let i = 1; i < carry.length; i++) if (carry[i] <= cut && carry[i] <= (carry[i - 1] ?? Infinity) && carry[i] <= (carry[i + 1] ?? Infinity) && (!boundaries.length || i - pos.get(boundaries.at(-1)) >= window)) boundaries.push(order[i]);
  return { boundaries, carry, cut, sentences: order };
}
export function episodesBySurprise(rows, { order = SURPRISE_DEFAULTS.order, alpha = SURPRISE_DEFAULTS.alpha, draws = SURPRISE_DEFAULTS.draws, seed = SURPRISE_DEFAULTS.seed, minLength = SURPRISE_DEFAULTS.minLength } = {}) {
  const ev = rows.filter((r) => r.upos !== "PUNCT"), seg = segmentBySurprise(ev.map((r) => String(r.lemma ?? r.upos)), { order, alpha, draws, seed, minLength });
  const first = sentenceIndex(rows)[0], boundaries = [...new Set(seg.boundaries.map((i) => ev[i].s))].filter((s) => s !== first);
  return { boundaries, figures: seg.figures, cut: seg.cut, refused: seg.refused };
}
export const groupOfSentence = (boundaries) => { const b = [...boundaries].sort((x, y) => x - y); return (s) => { let g = 0; for (const x of b) { if (x <= s) g++; else break; } return g; }; };
export const blockAt = (blocks, at) => { let lo = 0, hi = (blocks?.length ?? 0) - 1, r = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (blocks[m].at <= at) { r = m; lo = m + 1; } else hi = m - 1; } return r >= 0 && at < blocks[r].end ? r : -1; };
