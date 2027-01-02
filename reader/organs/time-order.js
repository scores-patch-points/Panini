// reader/organs/time-order.js — WHICH CAME FIRST, MARKED IN THE READING (owner, 2026-12-30: whatever reads language belongs here). "Dan finished before Eve", "Dan terminó antes que Eva", "Wer schlief zuletzt?": what a word of
// order says of the doing it hangs on is one plain relation between the reading's own nodes, so whoever reasons over an order (janus) needs no word of any language and no table of words:
//   record.time_order   [{ doing, at, way, than, words }]        there only where such a word stands
//     doing   the doing the word of order hangs on (a node's key)              at      the node through which it hangs there (the arc doing → at)
//     way     earlier | later: the one who did it, against `than`; first | last: against all the others; null: the words go both ways, so which came first is not told
//     than    the node it is tied to, or null for first and last                 words   the nodes that say only the order, and nothing else that would have to be accounted for
// Which way a word goes is tables/time-order.json, read off the dictionary's definitions for every language alike (scripts/build-time-order.mjs). No word is typed here, and a language with no table is marked nowhere.
// NOT DONE: two different doings ("ate before Eve slept"), a time in place of a doer ("before noon").
import fs from "node:fs";
const base = (r) => String(r ?? "").split(":")[0], lo = (s) => String(s ?? "").toLowerCase(), feat = (x, n) => x?.feats?.find((f) => f.name === n)?.value ?? null;
const NOMINAL = new Set(["NOUN", "PROPN", "PRON"]), TIES = new Set(["case", "mark", "fixed", "advmod"]), BETWEEN = new Set(["earlier", "later"]), ENDS = new Set(["first", "last"]);
let table = null; const languages = () => (table ??= JSON.parse(fs.readFileSync(new URL("../../tables/time-order.json", import.meta.url), "utf8")).languages);
/** waysIn(language) → (word) → the ways it goes; null for a language with no table */
export const waysIn = (language) => { const t = Object.hasOwn(languages(), language ?? "") ? languages()[language] : null; return t ? (w) => (Object.hasOwn(t, lo(w)) ? t[lo(w)] : []) : null; };

/** timeOrder(meaning, ways, written) → the marks, one for each word of order that hangs on a doing, in the order of the arcs. `written`: node key → the word as it was written. A word is asked after by its lemma, and where
 *  that tells nothing as it was written: a treebank may put "eerste" (first) under "één" (one) and "laatste" (last) under "laat" (late), and the dictionary knows both as they stand */
export function timeOrder(m, ways_, written = null) {
  if (!ways_ || !m?.nodes) return [];
  const ways = (x) => { const v = ways_(x.lemma), w = v.length ? null : written?.get(x.key); return w ? ways_(w) : v; };
  // a word that only makes it a question ("est-ce que"), with the words that are one with it, is no part of what is said
  const asks = new Set(m.nodes.filter((n) => feat(n, "PartType") === "Int").map((n) => n.key)); for (const a of m.arcs) if (asks.has(a.from)) asks.add(a.to);
  const whole = !asks.size || asks.size >= m.nodes.length, nodes = whole ? m.nodes : m.nodes.filter((n) => !asks.has(n.key)), arcs = whole ? m.arcs : m.arcs.filter((a) => !asks.has(a.to));
  const node = new Map(nodes.map((n) => [n.key, n])), marks = (k) => (m.markers ?? []).filter((x) => x.attachedTo === k), out = [];
  for (const a of arcs) { const n = node.get(a.to); if (node.get(a.from)?.upos !== "VERB" || !n) continue;
    const kids = arcs.filter((x) => x.from === a.to).map((x) => node.get(x.to)), ties = marks(a.to).filter((x) => TIES.has(base(x.rel)));
    const than = n.upos === "PROPN" ? n : n.upos === "ADV" ? kids.find((x) => x.upos === "PROPN") : null;
    if (than) { const said = [...(n.upos === "ADV" ? [n] : []), ...ties, ...kids.filter((x) => x.upos === "ADV"), ...marks(than.key)], v = [...new Set(said.flatMap(ways).filter((x) => BETWEEN.has(x)))]; if (!v.length) continue;
      out.push({ doing: a.from, at: a.to, way: v.length === 1 ? v[0] : null, than: than.key, words: [n, ...kids].filter((x) => x !== than && v.length === 1 && ways(x).includes(v[0])).map((x) => x.key) }); }
    else if (n.upos === "ADV" && !kids.some((x) => NOMINAL.has(x.upos)) && ways(n).some((x) => BETWEEN.has(x))) {
      // "depois de Oscar", where the reading hung the other one on the doing and not on the word of order: the one name tied to the same doing by a word that says no order itself is the one it is against
      const v = [...new Set(ways(n).filter((x) => BETWEEN.has(x)))], beside = arcs.filter((x) => x.from === a.from && x.to !== a.to && ["obl", "nmod"].includes(base(x.rel))).map((x) => node.get(x.to)).filter((x) => x?.upos === "PROPN" && marks(x.key).some((t) => TIES.has(base(t.rel))) && !marks(x.key).flatMap(ways).some((w) => BETWEEN.has(w)));
      if (v.length === 1 && beside.length === 1) out.push({ doing: a.from, at: a.to, way: v[0], than: beside[0].key, words: [a.to] }); }
    else if (["ADV", "ADJ"].includes(n.upos) && !kids.some((x) => NOMINAL.has(x.upos))) { const v = [...new Set(ways(n).filter((x) => ENDS.has(x)))]; if (v.length === 1) out.push({ doing: a.from, at: a.to, way: v[0], than: null, words: [a.to, ...arcs.filter((x) => x.from === a.from && x.to !== a.to && base(x.rel) === "fixed" && node.get(x.to)?.upos === "DET").map((x) => x.to)] }); } }   // a determiner hung on the doing as a fixed part is the word of order's own ("Wie zwom het eerst?": "het eerst", first), and says nothing else
  return out;
}

/** the words of a record as they were written, by node */
const writtenOf = (r) => { const at = new Map((r?.surface?.lines ?? []).map((l) => l.split("\t")).map((x) => [x[0], x[1]])); return new Map(Object.entries(r?.surface?.keyOfId ?? {}).map(([id, key]) => [key, at.get(id)])); };

/** withTimeOrder(records, language) → the same records, each with its marks where it has any, and so with the other reading kept beside it (`second`: what a word never met may be). Nothing else in a record is touched */
export const withTimeOrder = (records, language = null) => (records ?? []).map((r) => { const ways = waysIn(r?.language ?? language), own = timeOrder(r?.meaning, ways, writtenOf(r)), other = timeOrder(r?.second?.meaning, ways);
  return own.length || other.length ? { ...r, ...(own.length ? { time_order: own } : {}), ...(other.length ? { second: { ...r.second, time_order: other } } : {}) } : r; });
