// punctuation.mjs — PREREG-PUNCTUATION.md, one run. usage: UD_TREEBANKS=<dir> node hypercube/punctuation.mjs
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";
const B = new URL("..", import.meta.url).pathname, TB = process.env.UD_TREEBANKS;
const bytes = readFileSync(join(B, "hypercube", "punct-ranks.json")), sha = createHash("sha256").update(bytes).digest("hex");
if (sha !== "7ef1bc28131dd970b8299dbb7b843a4979fc0996fad2caeda72b318d3d63ef52") throw new Error(`the frozen mark table changed (${sha})`);
const RT = JSON.parse(bytes), rankOf = new Map(); for (const [name, marks] of Object.entries(RT.marks)) for (const m of marks) rankOf.set(m, RT.ranks[name]);
let seed = 20261212; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; }; const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const mean = (a) => a.reduce((s, x) => s + x, 0) / Math.max(1, a.length), pct = (a, q) => a.slice().sort((x, y) => x - y)[Math.floor(q * (a.length - 1))];
const avgRanks = (a) => { const idx = a.map((x, i) => [x, i]).sort((p, q) => p[0] - q[0]), r = new Array(a.length); for (let i = 0; i < idx.length;) { let j = i; while (j + 1 < idx.length && idx[j + 1][0] === idx[i][0]) j++; for (let k = i; k <= j; k++) r[idx[k][1]] = (i + j) / 2 + 1; i = j + 1; } return r; };
const pearson = (a, b) => { const ma = mean(a), mb = mean(b); let n = 0, da = 0, db = 0; for (let i = 0; i < a.length; i++) { n += (a[i] - ma) * (b[i] - mb); da += (a[i] - ma) ** 2; db += (b[i] - mb) ** 2; } return da && db ? n / Math.sqrt(da * db) : 0; };
const markRank = (form) => rankOf.get(form) ?? (/^\.{2,}$/.test(form) ? 1 : null);
function sentences(file) { const out = []; let toks = [], mwt = []; const flush = () => { if (toks.length) out.push({ toks, mwt }); toks = []; mwt = []; }; for (const l of readFileSync(file, "utf8").split("\n")) { if (l === "") { flush(); continue; } if (l[0] === "#") continue; const c = l.split("\t"); if (/^\d+-\d+$/.test(c[0])) { const [a, b] = c[0].split("-").map(Number); mwt.push([a, b]); continue; } if (!/^\d+$/.test(c[0])) continue; toks.push({ id: +c[0], form: c[1], upos: c[3], head: +c[6], deprel: c[7] }); } flush(); return out; }
const manifest = JSON.parse(readFileSync(join(B, "MANIFEST.json"), "utf8")).filter((m) => m.table === "featctx" && m.status === "released"); const out = [];
for (const m of manifest) {
  const dir = join(TB, m.treebank), files = readdirSync(dir).filter((f) => f.endsWith(".conllu")), f = files.find((x) => /-test\./.test(x)) ?? files.find((x) => /-dev\./.test(x)); const V = [];
  for (const s of sentences(join(dir, f))) {
    const word = new Map(); let w = 0; const done = new Set(); const items = []; for (const t of s.toks) { if (done.has(t.id)) continue; const r = s.mwt.find(([a, b]) => t.id >= a && t.id <= b); if (t.upos === "PUNCT") { items.push({ p: t }); done.add(t.id); continue; } w++; if (r) { for (let k = r[0]; k <= r[1]; k++) { word.set(k, w); done.add(k); } } else { word.set(t.id, w); done.add(t.id); } items.push({ w }); }
    if (w < 3) continue; const X = new Array(w - 1).fill(0), rk = new Array(w - 1).fill(null);
    for (const t of s.toks) { if (t.upos === "PUNCT" || t.head === 0 || t.deprel === "root") continue; const a = word.get(t.id), b = word.get(t.head); if (a == null || b == null || a === b) continue; for (let j = Math.min(a, b); j < Math.max(a, b); j++) X[j - 1]++; }
    let cur = 0; for (const it of items) { if (it.w) cur = it.w; else { const r = markRank(it.p.form); if (r && cur >= 1 && cur <= w - 1) rk[cur - 1] = rk[cur - 1] === null ? r : Math.min(rk[cur - 1], r); } }
    V.push({ w, X, rk });
  }
  const marked = V.reduce((a, v) => a + v.rk.filter((r) => r).length, 0), gaps = V.reduce((a, v) => a + v.w - 1, 0), rec = { code: m.code, treebank: m.treebank, sentences: V.length, gaps, markedGaps: marked };
  if (marked < 500) { rec.eligible = false; out.push(rec); console.error(m.code, "not eligible", marked); continue; } rec.eligible = true;
  const sumAll = V.reduce((a, v) => a + v.X.reduce((s, x) => s + x, 0), 0), Dof = (sumM) => (sumAll - sumM) / (gaps - marked) - sumM / marked;
  const realSum = V.reduce((a, v) => a + v.X.reduce((s, x, k) => s + (v.rk[k] ? x : 0), 0), 0), D = Dof(realSum), nullA = [], nullB = [];
  const chunkSum = V.reduce((a, v) => { const c = v.rk.filter((r) => r).length, set = new Set(); for (let k = 1; k <= c; k++) set.add(Math.min(v.w - 1, Math.max(1, Math.round((k * v.w) / (c + 1))))); return a + [...set].reduce((s, g) => s + v.X[g - 1], 0) + (c - set.size) * 0; }, 0); const cCount = V.reduce((a, v) => { const c = v.rk.filter((r) => r).length, set = new Set(); for (let k = 1; k <= c; k++) set.add(Math.min(v.w - 1, Math.max(1, Math.round((k * v.w) / (c + 1))))); return a + set.size; }, 0); const Dchunk = (sumAll - chunkSum) / (gaps - cCount) - chunkSum / cCount;
  for (let r = 0; r < 1000; r++) { let s = 0; for (const v of V) { const c = v.rk.filter((x) => x).length; if (!c) continue; const g = shuffle(Array.from({ length: v.w - 1 }, (_, i) => i)); for (let i = 0; i < c; i++) s += v.X[g[i]]; } nullA.push(Dof(s)); }
  const pairs = []; for (const v of V) v.rk.forEach((r, k) => { if (r) pairs.push([r, v.X[k]]); }); const Xr = avgRanks(pairs.map((p) => p[1])), labelRank = (() => { const labs = pairs.map((p) => p[0]), ar = avgRanks(labs), mp = new Map(); labs.forEach((l, i) => mp.set(l, ar[i])); return mp; })(); const rhoReal = pearson(pairs.map((p) => labelRank.get(p[0])), Xr);
  const nullRho = []; for (let r = 0; r < 1000; r++) { const labs = []; for (const v of V) { const ls = shuffle(v.rk.filter((x) => x)); labs.push(...ls); } // pairs are in the same order as the marked gaps of V
    nullRho.push(pearson(labs.map((l) => labelRank.get(l)), Xr)); }
  const pctOf = (v, g) => { const x = v.X[g - 1], less = v.X.filter((y) => y < x).length, eq = v.X.filter((y) => y === x).length; return v.w - 2 > 0 ? (less + 0.5 * (eq - 1)) / (v.w - 2) : 0.5; };
  const S2 = V.filter((v) => v.rk.filter((x) => x).length >= 2), strongest = (v) => { let best = null; v.rk.forEach((r, k) => { if (r && (best === null || r < v.rk[best - 1])) best = k + 1; }); return best; };
  const h3 = mean(S2.map((v) => pctOf(v, strongest(v)))), mid = mean(S2.map((v) => pctOf(v, Math.max(1, Math.min(v.w - 1, Math.round(v.w / 2)))))), nullH3 = []; for (let r = 0; r < 1000; r++) nullH3.push(mean(S2.map((v) => pctOf(v, 1 + Math.floor(rnd() * (v.w - 1))))));
  rec.H1 = { D: +D.toFixed(4), A98: +pct(nullA, 0.983).toFixed(4), chunkD: +Dchunk.toFixed(4), ok: D > pct(nullA, 0.983) && D > Dchunk, beatsShuffle: D > pct(nullA, 0.983), beatsChunk: D > Dchunk };
  rec.H2 = { rho: +rhoReal.toFixed(4), null98: +pct(nullRho, 0.983).toFixed(4), ok: rhoReal > pct(nullRho, 0.983) };
  rec.H3 = { sentences: S2.length, meanPct: +h3.toFixed(4), random017: +pct(nullH3, 0.017).toFixed(4), middle: +mid.toFixed(4), ok: S2.length >= 50 && h3 < 0.5 && h3 < pct(nullH3, 0.017) && h3 < mid };
  out.push(rec); console.error(m.code, `marked ${marked}/${gaps} D ${rec.H1.D} (shuf98 ${rec.H1.A98}, chunk ${rec.H1.chunkD}) rho ${rec.H2.rho} (${rec.H2.null98}) H3 ${rec.H3.meanPct}/${rec.H3.middle}`);
}
const el = out.filter((r) => r.eligible), n = el.length, C = (a, b) => { let r = 1; for (let i = 0; i < b; i++) r = (r * (a - i)) / (i + 1); return r; }, bar = (() => { for (let k = 0; k <= n; k++) { let p = 0; for (let i = k; i <= n; i++) p += C(n, i); if (p / 2 ** n <= 0.0167) return k; } return n + 1; })();
const cnt = (f) => el.filter(f).length, summary = { eligible: n, notEligible: out.filter((r) => !r.eligible).map((r) => `${r.code}(${r.markedGaps})`), bar: `${bar} of ${n}`, H1: { beatsShuffle: cnt((r) => r.H1.beatsShuffle), beatsChunk: cnt((r) => r.H1.beatsChunk), both: cnt((r) => r.H1.ok), verdict: cnt((r) => r.H1.ok) >= bar ? "supported" : "not supported" }, H2: { positiveAboveNull: cnt((r) => r.H2.ok), verdict: cnt((r) => r.H2.ok) >= bar ? "supported" : "not supported" }, H3: { ok: cnt((r) => r.H3.ok), verdict: cnt((r) => r.H3.ok) >= bar ? "supported" : "not supported" } };
writeFileSync(join(B, "hypercube", "RESULT-PUNCTUATION.json"), JSON.stringify({ prereg: "hypercube/PREREG-PUNCTUATION.md", summary, languages: out }, null, 1)); console.log(JSON.stringify(summary, null, 1));
