// teamim.mjs — PREREG-TEAMIM.md, one run. usage: UD_TREEBANKS=<dir> node hypercube/teamim.mjs
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";
const B = new URL("..", import.meta.url).pathname, TB = process.env.UD_TREEBANKS;
const bytes = readFileSync(join(B, "hypercube", "accent-ranks.json")), sha = createHash("sha256").update(bytes).digest("hex");
if (sha !== "d039b5f6065cc78e21c8562186e7bc23a8b198a1d81a3f902d57e9e3e5d645a7") throw new Error(`the frozen accent table changed (${sha})`);
const T = JSON.parse(bytes), RANK = Object.fromEntries(Object.entries(T.disjunctive).map(([k, v]) => [k, v.rank])), EXCL = T.excluded_books;
let seed = 20261211; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; }; const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const dir = join(TB, "UD_Ancient_Hebrew-PTNK"), verses = [];
for (const f of readdirSync(dir).filter((x) => x.endsWith(".conllu")).sort()) {
  let id = null, toks = [], mwt = []; const flush = () => { if (id && toks.length) verses.push({ id, toks, mwt }); id = null; toks = []; mwt = []; };
  for (const l of readFileSync(join(dir, f), "utf8").split("\n")) { if (l.startsWith("# sent_id = ")) { id = l.slice(12).trim(); continue; } if (l === "") { flush(); continue; } if (l[0] === "#") continue; const c = l.split("\t"); if (/^\d+-\d+$/.test(c[0])) { const [a, b] = c[0].split("-").map(Number); mwt.push([a, b]); continue; } if (!/^\d+$/.test(c[0])) continue; const m = /Cantillation=([^|]+)/.exec(c[9] ?? ""); toks.push({ id: +c[0], head: +c[6], deprel: c[7], cant: m ? m[1].split(",") : [] }); } flush();
}
const V = [], names = {}, byRank = {}; let excluded = 0;
for (const v of verses) {
  const book = /Masoretic-(.+?)-\d+:\d+/.exec(v.id)?.[1] ?? "?"; if (EXCL.includes(book)) { excluded++; continue; }
  const word = new Map(); let w = 0; const done = new Set(); for (const t of v.toks) { if (done.has(t.id)) continue; const r = v.mwt.find(([a, b]) => t.id >= a && t.id <= b); if (r) { w++; for (let k = r[0]; k <= r[1]; k++) { word.set(k, w); done.add(k); } } else { w++; word.set(t.id, w); done.add(t.id); } }
  const m = w; if (m < 3) continue; const X = new Array(m - 1).fill(0);
  for (const t of v.toks) { if (t.head === 0 || t.deprel === "root") continue; const a = word.get(t.id), b = word.get(t.head); if (a == null || b == null || a === b) continue; for (let j = Math.min(a, b); j < Math.max(a, b); j++) X[j - 1]++; }
  const acc = new Array(m).fill(null); for (const t of v.toks) for (const name of t.cant) { const r = RANK[name]; if (r) { const j = word.get(t.id); acc[j - 1] = acc[j - 1] === null ? { r, name } : (r < acc[j - 1].r ? { r, name } : acc[j - 1]); } }
  const disj = []; for (let j = 1; j <= m - 1; j++) if (acc[j - 1]) disj.push({ gap: j, rank: acc[j - 1].r, name: acc[j - 1].name });
  const et = disj.find((d) => d.name === "Etnahta"); V.push({ id: v.id, m, X, disj, etGap: et?.gap ?? null });
  for (const d of disj) { (names[d.name] ??= []).push(X[d.gap - 1]); (byRank[d.rank] ??= []).push(X[d.gap - 1]); }
}
const mean = (a) => a.reduce((s, x) => s + x, 0) / Math.max(1, a.length);
const Dstat = (sets) => { let nd = [], dd = []; V.forEach((v, i) => { const s = new Set(sets[i]); v.X.forEach((x, k) => (s.has(k + 1) ? dd : nd).push(x)); }); return mean(nd) - mean(dd); };
const real = V.map((v) => v.disj.map((d) => d.gap)), D = Dstat(real);
const nullA = [], nullB = []; for (let r = 0; r < 1000; r++) { nullA.push(Dstat(V.map((v) => { const c = v.disj.length; const g = shuffle(Array.from({ length: v.m - 1 }, (_, i) => i + 1)); return g.slice(0, c); }))); nullB.push(Dstat(V.map((v) => { const c = v.disj.length, out = new Set(); for (let k = 1; k <= c; k++) out.add(Math.min(v.m - 1, Math.max(1, Math.round((k * v.m) / (c + 1))))); return [...out]; }))); }
const pct = (a, q) => a.slice().sort((x, y) => x - y)[Math.floor(q * (a.length - 1))], pv = (a, x) => a.filter((y) => y >= x).length / a.length;
// chunk null is deterministic per verse: one value repeated; use it directly
const chunkD = nullB[0];
const ranks = (a) => { const idx = a.map((x, i) => [x, i]).sort((p, q) => p[0] - q[0]), r = new Array(a.length); for (let i = 0; i < idx.length;) { let j = i; while (j + 1 < idx.length && idx[j + 1][0] === idx[i][0]) j++; for (let k = i; k <= j; k++) r[idx[k][1]] = (i + j) / 2 + 1; i = j + 1; } return r; };
const spearman = (xs, ys) => { const a = ranks(xs), b = ranks(ys), ma = mean(a), mb = mean(b); let n = 0, da = 0, db = 0; for (let i = 0; i < a.length; i++) { n += (a[i] - ma) * (b[i] - mb); da += (a[i] - ma) ** 2; db += (b[i] - mb) ** 2; } return da && db ? n / Math.sqrt(da * db) : 0; };
const rho = () => { const rk = [], xs = []; for (const v of V) for (const d of v.disj) { rk.push(d.rank); xs.push(v.X[d.gap - 1]); } return spearman(rk, xs); }, rhoReal = rho();
const nullRho = []; for (let r = 0; r < 1000; r++) { const rk = [], xs = []; for (const v of V) { const rs = shuffle(v.disj.map((d) => d.rank)); v.disj.forEach((d, i) => { rk.push(rs[i]); xs.push(v.X[d.gap - 1]); }); } nullRho.push(spearman(rk, xs)); }
const pctOf = (v, g) => { const x = v.X[g - 1], less = v.X.filter((y) => y < x).length, eq = v.X.filter((y) => y === x).length; return v.m - 2 > 0 ? (less + 0.5 * (eq - 1)) / (v.m - 2) : 0.5; };
const E = V.filter((v) => v.etGap), etMean = mean(E.map((v) => pctOf(v, v.etGap))), midMean = mean(E.map((v) => pctOf(v, Math.max(1, Math.min(v.m - 1, Math.round(v.m / 2)))))); const nullE = []; for (let r = 0; r < 1000; r++) nullE.push(mean(E.map((v) => pctOf(v, 1 + Math.floor(rnd() * (v.m - 1))))));
const zeroShare = (sel) => { let z = 0, n = 0; for (const v of V) v.X.forEach((x, k) => { const isD = v.disj.some((d) => d.gap === k + 1); if (sel(isD)) { n++; if (x === 0) z++; } }); return n ? z / n : null; };
const out = { prereg: "hypercube/PREREG-TEAMIM.md", tableSha256: sha, verses: V.length, excludedPoeticVerses: excluded, disjunctiveGaps: V.reduce((a, v) => a + v.disj.length, 0), gaps: V.reduce((a, v) => a + v.m - 1, 0),
  H1: { D: +D.toFixed(4), nullA: { median: +pct(nullA, 0.5).toFixed(4), p983: +pct(nullA, 0.983).toFixed(4), p: pv(nullA, D) }, nullB_chunk: +chunkD.toFixed(4), beatsA: D > pct(nullA, 0.983), beatsChunk: D > chunkD, verdict: (D > pct(nullA, 0.983) && D > chunkD) ? "supported" : "not supported" },
  H2: { rho: +rhoReal.toFixed(4), null: { median: +pct(nullRho, 0.5).toFixed(4), p983: +pct(nullRho, 0.983).toFixed(4) }, verdict: rhoReal > pct(nullRho, 0.983) ? "supported" : "not supported" },
  H3: { versesWithEtnahta: E.length, meanPercentile: +etMean.toFixed(4), randomGapMean: +pct(nullE, 0.5).toFixed(4), random_p017: +pct(nullE, 0.017).toFixed(4), middleGapRule: +midMean.toFixed(4), verdict: (etMean < 0.5 && etMean < pct(nullE, 0.017) && etMean < midMean) ? "supported" : "not supported" },
  reported: { meanXbyAccent: Object.fromEntries(Object.entries(names).map(([k, v]) => [k, { n: v.length, meanX: +mean(v).toFixed(3) }])), meanXbyRank: Object.fromEntries(Object.entries(byRank).map(([k, v]) => [k, { n: v.length, meanX: +mean(v).toFixed(3) }])), shareXzero: { disjunctive: +zeroShare((d) => d).toFixed(4), other: +zeroShare((d) => !d).toFixed(4) } } };
writeFileSync(join(B, "hypercube", "RESULT-TEAMIM.json"), JSON.stringify(out, null, 1)); console.log(JSON.stringify(out, null, 1));
