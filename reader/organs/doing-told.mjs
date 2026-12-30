// doing-told.mjs: HOW THE DICTIONARY EXPLAINS A DOING, AND HOW IT EXPLAINS THE DOINGS IT EXPLAINS IT BY, each explanation read. "Stop" is told as "not to continue", "aufhören" as "to stop; to quit; to cease",
// "prevent" as "to keep from doing something". Whoever must know what one doing does to another ("help me begin", "keep them from") asks here and judges for itself: this finds and reads, and says nothing of what it means.
//   doingTold({ words, language, sensesOf, record }) -> { "<language>|<word>": [ [meaning, ...] ] }     for each doing its first FEW meanings, each in the parts the dictionary sets side by side, each part as the reader's record
//     sensesOf(word, language) -> [{ pos, glosses, of }]; record(text) -> { meaning }. The doings met in what is read, and the nouns a doing is made with ("put an end to"), are looked up in turn, at most HOPS on and MOST in all, so a circle ("cease: to stop") ends
// The dictionary explains in English, so after the first step every doing is an English one. TYPED GAPS: a doing the dictionary has only as a noun is not told; what stands in brackets in an explanation is read as if it stood open.
export const FEW = 5, HOPS = 3, MOST = 60; // DECLARED: bounds on size
/** the parts of an explanation of a doing, by the dictionary's own marks between them */
export const partsOf = (g) => String(g).replace(/[()[\]]/g, " ").split(/;|,(?= (?:not )?to )/).map((x) => x.replace(/\s+/g, " ").trim().replace(/[.]$/, "")).filter(Boolean); // regex-ok: the dictionary's own marks and its "to"
export function doingTold({ words, language, sensesOf, record }) {
  const out = {}, told = (w, l, d = 0) => { const s = sensesOf(w, l).filter((x) => x.pos === "verb"), own = s.filter((x) => x.glosses.length && !x.of.length); return own.length || d > 1 ? own : s.flatMap((x) => x.of).slice(0, 1).flatMap((b) => told(String(b), l, d + 1)); };
  let next = [...new Set(words)].map((w) => [w, language]);
  for (let hop = 0; next.length && hop <= HOPS; hop++) { const met = new Set(); for (const [w, l] of next) { const k = `${l}|${w}`; if (Object.hasOwn(out, k) || Object.keys(out).length >= MOST) continue;
      out[k] = told(w, l).slice(0, FEW).map((s) => partsOf(s.glosses.at(-1)).map((t) => record(t)?.meaning ?? null).filter(Boolean)); for (const m of out[k].flat()) for (const n of [...m.nodes, ...m.markers]) if (n.upos === "VERB" || (n.upos === "NOUN" && m.arcs.some((a) => a.to === n.key && ["obj", "obl"].includes(String(a.rel).split(":")[0])))) met.add(String(n.lemma).toLowerCase()); }
    next = [...met].filter((w) => !Object.hasOwn(out, `eng|${w}`)).map((w) => [w, "eng"]); }
  return out;
}
