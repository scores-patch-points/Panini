// marker-typing.mjs — typing one figure on the middle cube from its marks, with what no mark says handled as inferred, never as marked.
// An axis ends in one of three states (a row's own axis can also be superposed, which types as open and keeps its candidates; marker-candidates.mjs): marked (a mark fixed it), inferred (something other than a mark narrowed it, with the carrier and the rule that did), or open
// (the base: an unmarked slot holds every position at once, and marking only narrows it). Two rules:
//   a mark beats an inference: an inference that contradicts a mark is dropped and kept in `dropped` with the reason, never applied.
//   an inference never counts as a mark: it keeps its carrier and rule, so what is later built on it can be traced back and revised (rule 11).
// This file holds no defaults. A default that decides what a figure is typed as is a typed-in line (rule 13): it comes in as an `inferred` entry, with its rule, from whoever
// measured it, and a figure typed with none leaves the axis open.
import { AXES } from "./marker-layers.mjs";

/** The five things other than a mark that carry meaning. */
export const CARRIERS = Object.freeze({
  construction: "position and construction: word order, what the verb takes, the clause a form sits in",
  paradigm: "the empty slot is a value: the unmarked member of a pair in the language's own paradigm",
  default: "a default the reading falls back on when nothing hedges it",
  word: "a word that does what a mark does elsewhere (apparently, perhaps)",
  omission: "something left out while the structure still implies it",
});

/** typeFigure({ marks, inferred }, lookup) — `marks` are row ids of the translation table, `lookup(id)` gives the row. `inferred` is [{ axis, value, carrier, rule }]. */
export function typeFigure({ marks = [], inferred = [] }, lookup) {
  const axes = Object.fromEntries(Object.keys(AXES).map((a) => [a, { state: "open", value: null, from: null }])), dropped = [], seen = new Map(), superposed = new Map();
  for (const id of marks) {
    const row = lookup(id); if (!row) throw new Error(`no row ${id}`);
    for (const [a, v] of Object.entries(row.cube?.axes ?? {})) {
      if (v.state === "marked") (seen.get(a) ?? seen.set(a, []).get(a)).push({ id, value: v.value });
      else if (v.state === "superposed") (superposed.get(a) ?? superposed.set(a, []).get(a)).push(id);
    }
  }
  for (const [a, ids] of superposed) if (!seen.has(a)) axes[a] = { state: "open", value: null, from: null, superposed: ids }; // narrows nothing; keeps the rows whose live candidates would
  for (const [a, list] of seen) {
    const signs = new Set(list.map((x) => x.value));
    axes[a] = signs.size === 1 ? { state: "marked", value: list[0].value, from: list.map((x) => x.id) } : { state: "open", value: null, from: null, conflict: list.map((x) => x.id) };
  }
  const byAxis = new Map();
  for (const inf of inferred) {
    if (!(inf.axis in AXES)) throw new Error(`no axis ${inf.axis}`);
    if (!(inf.carrier in CARRIERS)) throw new Error(`"${inf.carrier}" is not a carrier of meaning`);
    if (!inf.rule || typeof inf.rule !== "string") throw new Error("an inference names the rule that made it");
    if (inf.value !== 1 && inf.value !== -1) throw new Error("an inference is a sign");
    if (axes[inf.axis].state === "marked") { dropped.push({ ...inf, why: axes[inf.axis].value === inf.value ? "already marked" : "contradicts a mark" }); continue; }
    (byAxis.get(inf.axis) ?? byAxis.set(inf.axis, []).get(inf.axis)).push(inf);
  }
  for (const [a, list] of byAxis) {
    if (new Set(list.map((x) => x.value)).size > 1) { list.forEach((x) => dropped.push({ ...x, why: "inferences disagree" })); continue; }
    axes[a] = { state: "inferred", value: list[0].value, from: null, carrier: list[0].carrier, rule: list[0].rule };
  }
  return { axes, dropped };
}
