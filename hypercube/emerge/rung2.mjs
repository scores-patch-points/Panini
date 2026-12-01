// rung2.mjs — CLASSES FROM CONTEXTS. Agglomerative merging of the ceil(sqrt(T)) most frequent word types by how alike their neighbours are. PREREG-EMERGENCE.md rung 2 and its amendment.
const cos = (a, b) => { let d = 0, x = 0, y = 0; for (let i = 0; i < a.length; i++) { d += a[i] * b[i]; x += a[i] * a[i]; y += b[i] * b[i]; } return x && y ? d / Math.sqrt(x * y) : 0; };
/** types(sentences) -> { top: [type...] most frequent first, M, count: Map } ; sentences: arrays of lowercase word forms */
export function topTypes(sents) { const c = new Map(); let T = 0; for (const s of sents) for (const w of s) { c.set(w, (c.get(w) ?? 0) + 1); T++; } const M = Math.ceil(Math.sqrt(T)); return { top: [...c.entries()].sort((a, b) => b[1] - a[1]).slice(0, M).map((x) => x[0]), M, T, count: c }; }
/** vectors(sents, top) -> PPMI context vectors: [left over top+other+edge, right over the same] */
export function vectors(sents, top) {
  const M = top.length, idx = new Map(top.map((w, i) => [w, i])), D = M + 2, OTHER = M, EDGE = M + 1, vec = top.map(() => new Float64Array(2 * D)), tot = new Float64Array(2 * D); let N = 0;
  for (const s of sents) for (let i = 0; i < s.length; i++) { const w = idx.get(s[i]); if (w === undefined) continue; const l = i === 0 ? EDGE : idx.get(s[i - 1]) ?? OTHER, r = i === s.length - 1 ? EDGE : idx.get(s[i + 1]) ?? OTHER; vec[w][l]++; vec[w][D + r]++; tot[l]++; tot[D + r]++; N += 2; }
  const rowTot = vec.map((v) => v.reduce((a, b) => a + b, 0));
  return vec.map((v, w) => Float64Array.from(v, (c, j) => (c > 0 ? Math.max(0, Math.log2((c * N) / (rowTot[w] * tot[j]))) : 0)));
}
/** agglomerate(vecs) -> merges [[a, b]] in order (cluster ids: leaves 0..M-1, then M, M+1, ...). Average linkage over pairwise cosine (UPGMA, Lance-Williams update): the similarity of two clusters is the mean cosine of their members */
export function agglomerate(vecs) {
  const M = vecs.length; const key = (a, b) => (a < b ? `${a},${b}` : `${b},${a}`); const sim = new Map(), n = new Map(), live = new Set(); const merges = [];
  for (let i = 0; i < M; i++) { n.set(i, 1); live.add(i); for (let j = i + 1; j < M; j++) sim.set(key(i, j), cos(vecs[i], vecs[j])); }
  let next = M;
  while (live.size > 1) {
    let best = -Infinity, ba = -1, bb = -1; const ids = [...live]; for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) { const v = sim.get(key(ids[i], ids[j])); if (v > best) { best = v; ba = ids[i]; bb = ids[j]; } }
    const id = next++, na = n.get(ba), nb = n.get(bb); for (const c of live) if (c !== ba && c !== bb) sim.set(key(c, id), (na * sim.get(key(ba, c)) + nb * sim.get(key(bb, c))) / (na + nb));
    live.delete(ba); live.delete(bb); live.add(id); n.set(id, na + nb); merges.push([ba, bb]);
  }
  return merges;
}
/** cut(merges, M, k) -> class id per leaf, at k classes */
export function cut(merges, M, k) { const parent = new Map(); let clusters = M; for (let s = 0; s < merges.length && clusters > k; s++) { const [a, b] = merges[s], id = M + s; parent.set(a, id); parent.set(b, id); clusters--; } const root = (x) => { while (parent.has(x)) x = parent.get(x); return x; }; return Array.from({ length: M }, (_, i) => root(i)); }
/** vMeasure(pairs) -> harmonic mean of homogeneity and completeness; pairs: [[gold, class, weight]] */
export function vMeasure(pairs) {
  const N = pairs.reduce((a, p) => a + p[2], 0); const cj = new Map(), gj = new Map(), joint = new Map();
  for (const [g0, c0, w] of pairs) { const g = String(g0), c = String(c0); gj.set(g, (gj.get(g) ?? 0) + w); cj.set(c, (cj.get(c) ?? 0) + w); const k = g + "\t" + c; joint.set(k, (joint.get(k) ?? 0) + w); }
  const H = (m) => { let h = 0; for (const v of m.values()) h -= (v / N) * Math.log(v / N); return h; };
  const Hg = H(gj), Hc = H(cj); let Hgc = 0, Hcg = 0; for (const [k, v] of joint) { const [g, c] = k.split("\t"); Hgc -= (v / N) * Math.log(v / cj.get(c)); Hcg -= (v / N) * Math.log(v / gj.get(g)); }
  const hom = Hg ? 1 - Hgc / Hg : 1, com = Hc ? 1 - Hcg / Hc : 1; return hom + com ? (2 * hom * com) / (hom + com) : 0;
}
