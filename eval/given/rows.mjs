// rows.mjs: each word that could point back, with its key, whether its one was mentioned earlier in the document (the sets' own marks), and what the landed ranker leaves on "nobody".
//   node eval/given/rows.mjs <texts.jsonl> <own.jsonl> <out.jsonl> [trees]      texts: { id, set, language, text, sentences, rows, gold, cut }; own: the reader's rows for the same texts
// `trees` takes the sets' trees for every set; else they stand only where there is no reader. A document is also read with its start thrown away (from sentence `c`): `lost` = its earlier ones are all in that part.
import fs from "node:fs"; import { pointingWords, pointsBack } from "../../reader/adapters/text/points-back.js"; import { givenKey } from "../../reader/adapters/text/given-owed.mjs";
const lines = (f) => fs.readFileSync(f, "utf8").split("\n").filter(Boolean), obj = (r) => ({ id: r[0], form: r[1], lemma: r[2], upos: r[3], feats: r[4], head: r[5], deprel: r[6], start: r[7], end: r[8] });
export function wordsWithMarks(t, S) {
  const M = pointingWords(S), at = new Map(), seen = new Map(), put = (k, m) => (at.get(k) ?? at.set(k, []).get(k)).push(m), marks = new Map(); let found = 0, asked = 0;
  for (const m of M) { const o = t.sentences[m.r.s][0], r = S[m.r.s][m.r.k]; put(`${m.kind === "unwritten" ? "z" : "w"}${o + r.start}:${o + r.end}`, m); }
  const G = t.gold.map((g, i) => ({ ...g, i, p: g.h[0] - (g.z ? 0.5 : 0) })).sort((a, b) => a.p - b.p || a.i - b.i);
  for (const g of G) { const past = seen.get(g.e) ?? []; if (!(g.z && g.role !== "nsubj")) { asked++; const c = (at.get(`${g.z ? "z" : "w"}${g.h[0]}:${g.h[1]}`) ?? []).find((m) => !marks.has(m)); if (c) { found++; marks.set(c, past.filter((q) => q.p < g.p).map((q) => q.s)); } } seen.set(g.e, [...past, g]); }
  return { M, marks, found, asked };
}
export function rowsOfText(t, own, { useTrees = false } = {}) {
  const trees = useTrees || !own, S = (trees ? t.rows : own).map((s) => s.map(obj)), { M, marks, found, asked } = wordsWithMarks(t, S), zeros = t.zeros, c = Math.max(1, Math.floor(t.cut * S.length)), nb = (X, from) => new Map(pointsBack(X, { language: t.language }).map((x) => [`${x.s + from}|${x.k}|${x.kind}`, x.nothing])), whole = nb(S, 0), late = nb(S.slice(c), c), out = [];
  for (const m of M) { if (m.kind === "unwritten" && !zeros) continue; const past = marks.get(m) ?? [], k = `${m.r.s}|${m.r.k}|${m.kind}`, y = past.length ? 1 : 0;
    out.push({ d: t.id, set: t.set, l: t.language, s: m.r.s, k: m.r.k, z: m.kind === "unwritten" ? 1 : 0, w: m.r.form, trees: trees ? 1 : 0, key: givenKey(m), y, mk: marks.has(m) ? 1 : 0, nob: +whole.get(k).toFixed(4), ...(m.r.s >= c ? { c, lost: y && past.every((s) => s < c) ? 1 : 0, here: y && past.some((s) => s >= c) ? 1 : 0, nobCut: +late.get(k).toFixed(4) } : {}) }); }
  return { out, found, asked };
}
if (process.argv[1]?.endsWith("given/rows.mjs")) { const [texts, own, dest, mode] = process.argv.slice(2), A = lines(texts), B = lines(own), Z = new Set(["ca_ancora", "es_ancora", "hu_korkor", "hu_szegedkoref", "pl_pcc"]), fd = fs.openSync(dest, "w"), st = {};   // sets whose marks hold unsaid doers (counted in the preparation: the others have none)
  A.forEach((l, i) => { const t = JSON.parse(l), o = JSON.parse(B[i]); if (o.id !== t.id) throw new Error("texts and rows out of step"); t.zeros = Z.has(t.set); const r = rowsOfText(t, o.own, { useTrees: mode === "trees" }), s = (st[t.set] ??= { docs: 0, words: 0, given: 0, found: 0, asked: 0 }); s.docs++; s.words += r.out.length; s.given += r.out.reduce((a, x) => a + x.y, 0); s.found += r.found; s.asked += r.asked; fs.writeSync(fd, r.out.map((x) => JSON.stringify(x) + "\n").join("")); });
  if (!process.argv.includes("quiet")) for (const [k, s] of Object.entries(st)) console.log(k, JSON.stringify(s), "marked heads found", (s.found / s.asked).toFixed(3)); }
