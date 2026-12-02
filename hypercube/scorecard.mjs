// scorecard.mjs — PREREG-SCORECARD.md + AMENDMENT 1, first run: dev and validation only. 
// usage: CONDITION=gold|read ZENODOTUS=<tree> FOLD_FEATCTX_DIR=<Panini/tables> KHORA_PRIORS_DIR=<priors> UD_TREEBANKS=<dir> node hypercube/scorecard.mjs
import { readFileSync, readdirSync, existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
const B = new URL("..", import.meta.url).pathname, ZEN = process.env.ZENODOTUS, TB = process.env.UD_TREEBANKS, COND = process.env.CONDITION ?? "gold", NB = 200;
const { karakaRows } = await import(pathToFileURL(join(ZEN, "native/adapters/text/karaka-total.mjs")).href);
const loadGrammar = COND === "read" ? (await import(pathToFileURL(join(ZEN, "native/adapters/text/grammar-ud.js")).href)).loadGrammar : null;
let seed = 20261217; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
const LANGS = { Arabic: "ara", Chinese: "cmn", Czech: "ces", English: "eng", Finnish: "fin", French: "fra", Galician: "glg", German: "deu", Hindi: "hin", Icelandic: "isl", Indonesian: "ind", Italian: "ita", Japanese: "jpn", Korean: "kor", Polish: "pol", Portuguese: "por", Russian: "rus", Spanish: "spa", Swedish: "swe", Thai: "tha", Turkish: "tur" };
const base = (d) => String(d).split(":")[0];
// ---- readings
const data = {}; // name -> Map(id -> {S1:{}, S2:{}, C:{}})
for (const [name, code] of Object.entries(LANGS)) {
  const dir = join(TB, `UD_${name}-PUD`); if (!existsSync(dir)) continue; const f = readdirSync(dir).find((x) => /test\.conllu$/.test(x)); if (!f) continue;
  let g = null; if (COND === "read") { try { g = await loadGrammar(code); } catch { g = null; } if (!g) { console.error(name, "no held parser: out of the read condition"); continue; } }
  const sents = new Map(); let cur = null, id = null, text = null;
  for (const l of readFileSync(join(dir, f), "utf8").split("\n")) { if (l.startsWith("# sent_id = ")) { id = l.slice(12).trim(); cur = []; text = null; continue; } if (l.startsWith("# text = ")) { text = l.slice(9); continue; } if (l === "") { if (cur && id) sents.set(id, { toks: cur, text }); cur = null; id = null; continue; } if (l[0] === "#" || !cur) continue; const c = l.split("\t"); if (/^\d+$/.test(c[0])) cur.push({ id: +c[0], form: c[1], lemma: c[2], upos: c[3], feats: c[5], head: +c[6], deprel: c[7] }); }
  const m = new Map(); let n = 0;
  for (const [sid, s] of sents) { let rows; try { rows = COND === "gold" ? s.toks : await g.rowsOf(s.text); if (!rows?.length) continue; rows = karakaRows(rows, { stem: code }); } catch { continue; }
    const S1 = { ntok: rows.length }, S2 = {}, C = {}; for (const r of rows) { S1["u:" + r.upos] = (S1["u:" + r.upos] ?? 0) + 1; const rel = "r:" + base(r.deprel); S2[rel] = (S2[rel] ?? 0) + 1; C["p:" + r.panini] = (C["p:" + r.panini] ?? 0) + 1; if (/^wh-gloss/.test(r.karakaVia ?? "")) C["wh:" + r.panini] = (C["wh:" + r.panini] ?? 0) + 1; }
    m.set(sid, { S1, S2, C }); if (++n % 200 === 0) console.error(name, n); }
  if (m.size) data[name] = m; console.error(name, COND, m.size, "sentences");
}
const names = Object.keys(data); if (names.length < 5) throw new Error("fewer than 5 languages in condition");
let ids = [...data[names[0]].keys()].filter((i) => names.every((n) => data[n].has(i))).sort(); const N = ids.length, nDev = Math.round(0.4 * N), nVal = Math.round(0.3 * N);
const splits = { dev: ids.slice(0, nDev), validation: ids.slice(nDev, nDev + nVal) };
const colsOf = (k) => { const s = new Set(); for (const n of names) for (const v of data[n].values()) for (const c of Object.keys(v[k])) s.add(c); return [...s].sort(); }, COL = { S1: colsOf("S1"), S2: colsOf("S2"), C: colsOf("C") }; COL.S2 = [...COL.S1, ...COL.S2];
// ---- ridge, exact LOO
function chol(A, d) { const L = new Float64Array(d * d); for (let i = 0; i < d; i++) for (let j = 0; j <= i; j++) { let s = A[i * d + j]; for (let k = 0; k < j; k++) s -= L[i * d + k] * L[j * d + k]; L[i * d + j] = i === j ? Math.sqrt(Math.max(s, 1e-12)) : s / L[j * d + j]; } return L; }
function inv(A, d) { const L = chol(A, d), I = new Float64Array(d * d); for (let c = 0; c < d; c++) { const y = new Float64Array(d); for (let i = 0; i < d; i++) { let s = i === c ? 1 : 0; for (let k = 0; k < i; k++) s -= L[i * d + k] * y[k]; y[i] = s / L[i * d + i]; } for (let i = d - 1; i >= 0; i--) { let s = y[i]; for (let k = i + 1; k < d; k++) s -= L[k * d + i] * I[k * d + c]; I[i * d + c] = s / L[i * d + i]; } } return I; }
const matrix = (name, idl, spec, perm) => { const cols = spec.flatMap((k) => COL[k].map((c) => [k, c])), n = idl.length, X = []; for (let i = 0; i < n; i++) { const row = new Float64Array(cols.length), src = data[name].get(idl[perm ? perm[i] : i]); cols.forEach(([k, c], j) => { const kk = k === "S2" ? (c.startsWith("u:") || c === "ntok" ? "S1" : "S2") : k; row[j] = (spec.includes("S2") && k === "S2" ? (src[kk]?.[c] ?? 0) : (src[k]?.[c] ?? 0)); }); X.push(row); } return { X, cols, n }; };
function prep(M) { const { X, n } = M, d = M.cols.length, mu = new Float64Array(d), sd = new Float64Array(d); for (const r of X) for (let j = 0; j < d; j++) mu[j] += r[j] / n; for (const r of X) for (let j = 0; j < d; j++) sd[j] += (r[j] - mu[j]) ** 2 / n; const keep = []; for (let j = 0; j < d; j++) if (sd[j] > 1e-12) keep.push(j); const dd = keep.length, Z = new Float64Array(n * dd); X.forEach((r, i) => keep.forEach((j, jj) => { Z[i * dd + jj] = (r[j] - mu[j]) / Math.sqrt(sd[j]); })); return { Z, n, d: dd }; }
const LAMS = [0.1, 1, 10, 100];
function hats(P) { const { Z, n, d } = P, G = new Float64Array(d * d); for (let i = 0; i < n; i++) for (let a = 0; a < d; a++) { const za = Z[i * d + a]; if (za) for (let b = 0; b < d; b++) G[a * d + b] += za * Z[i * d + b]; } return LAMS.map((lam) => { const A = G.slice(); for (let j = 0; j < d; j++) A[j * d + j] += lam; const Ai = inv(A, d), Mx = new Float64Array(n * d), h = new Float64Array(n); for (let i = 0; i < n; i++) { let hh = 1 / n; for (let a = 0; a < d; a++) { let s = 0; for (let b = 0; b < d; b++) s += Z[i * d + b] * Ai[b * d + a]; Mx[i * d + a] = s; hh += s * Z[i * d + a]; } h[i] = hh; } return { Mx, h }; }); }
function targetY(name, idl, k) { const cols = COL.C, n = idl.length, Y = cols.map(() => new Float64Array(n)); idl.forEach((id, i) => { const c = data[name].get(id).C; cols.forEach((cn, j) => { Y[j][i] = c[cn] ?? 0; }); }); const keep = []; Y.forEach((y, j) => { const m = y.reduce((a, b) => a + b, 0) / n; if (y.some((v) => v !== m)) keep.push(j); }); return keep.map((j) => { const y = Y[j], m = y.reduce((a, b) => a + b, 0) / n, yc = y.map((v) => v - m); return yc; }); }
// one (source, target, model): returns per-sentence squared LOO errors and baseline errors, columns x n
function fitPair(P, H, Yc) { const { Z, n, d } = P, k = Yc.length; let best = null; const ss0 = Yc.map((y) => y.map((v) => ((v * n) / (n - 1)) ** 2)), sst = ss0.map((a) => a.reduce((x, y) => x + y, 0));
  const B = Yc.map((y) => { const b = new Float64Array(d); for (let i = 0; i < n; i++) { const yi = y[i]; if (yi) for (let a = 0; a < d; a++) b[a] += Z[i * d + a] * yi; } return b; });
  for (const { Mx, h } of H) { const se = Yc.map(() => new Float64Array(n)); let crit = 0; for (let c = 0; c < k; c++) { let tot = 0; for (let i = 0; i < n; i++) { let yh = 0; for (let a = 0; a < d; a++) yh += Mx[i * d + a] * B[c][a]; const e = (Yc[c][i] - yh) / (1 - h[i]); se[c][i] = e * e; tot += e * e; } crit += tot / sst[c]; } if (!best || crit < best.crit) best = { crit, se }; }
  return { se: best.se, ss0 }; }
const MODELS = { M1: ["S1"], M2: ["S2"], M3: ["C"], M4: ["S2", "C"], M5: ["S2", "C*"] };
const result = { prereg: "hypercube/PREREG-SCORECARD.md + AMENDMENT 1", condition: COND, languages: names, ids: { total: N, dev: splits.dev.length, validation: splits.validation.length }, splits: {} };
for (const [sp, idl] of Object.entries(splits)) {
  const n = idl.length, perm = [...Array(n).keys()]; for (let i = n - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [perm[i], perm[j]] = [perm[j], perm[i]]; }
  const store = {}; for (const m of Object.keys(MODELS)) store[m] = {}; const Ys = {}; for (const t of names) Ys[t] = targetY(t, idl);
  for (const s of names) { const Hs = {}; for (const [m, spec] of Object.entries(MODELS)) { const mats = []; if (spec.includes("C*")) { const a = matrix(s, idl, ["S2"], null), b = matrix(s, idl, ["C"], perm); mats.push(a, b); } else mats.push(matrix(s, idl, spec, null));
      const cat = { X: mats[0].X.map((r, i) => (mats.length > 1 ? Float64Array.from([...r, ...mats[1].X[i]]) : r)), cols: mats.flatMap((x) => x.cols), n }; Hs[m] = { P: prep(cat) }; Hs[m].H = hats(Hs[m].P); }
    for (const t of names) { if (t === s) continue; for (const m of Object.keys(MODELS)) store[m][s + ">" + t] = fitPair(Hs[m].P, Hs[m].H, Ys[t]); } console.error(sp, "source", s, "done"); }
  // R2 per model per pair, point values
  const pairs = Object.keys(store.M1), r2 = (fp, w) => { let tot = 0, k = fp.se.length; for (let c = 0; c < k; c++) { let a = 0, b = 0; for (let i = 0; i < n; i++) { const wi = w ? w[i] : 1; a += wi * fp.se[c][i]; b += wi * fp.ss0[c][i]; } tot += 1 - a / b; } return tot / k; };
  const score = (w) => { const out = {}; for (const m of Object.keys(MODELS)) { let s = 0; for (const p of pairs) s += r2(store[m][p], w); out[m] = s / pairs.length; } return out; };
  const pt = score(null), boots = []; for (let b = 0; b < NB; b++) { const w = new Float64Array(n); for (let i = 0; i < n; i++) w[Math.floor(rnd() * n)]++; boots.push(score(w)); }
  const ci = (f) => { const v = boots.map(f).sort((a, b) => a - b); return [v[Math.floor(0.025 * (v.length - 1))], v[Math.ceil(0.975 * (v.length - 1))]].map((x) => +x.toFixed(4)); }, gap = (o) => o.M4 - o.M2, gap0 = (o) => o.M5 - o.M2, diff = (o) => gap(o) - gap0(o);
  const perLang = Object.fromEntries(names.map((l) => { const ps = pairs.filter((p) => p.startsWith(l + ">") || p.endsWith(">" + l)); return [l, +(ps.reduce((a, p) => a + r2(store.M4[p]) - r2(store.M2[p]), 0) / ps.length).toFixed(4)]; }));
  result.splits[sp] = { n, pairs: pairs.length, R2: Object.fromEntries(Object.entries(pt).map(([k, v]) => [k, +v.toFixed(4)])), GAP: { value: +gap(pt).toFixed(4), ci: ci(gap) }, GAP0: { value: +gap0(pt).toFixed(4), ci: ci(gap0) }, GAP_minus_GAP0: { value: +diff(pt).toFixed(4), ci: ci(diff) }, cubeAlone_vs_S1: { value: +(pt.M3 - pt.M1).toFixed(4), ci: ci((o) => o.M3 - o.M1) }, cubeAlone_vs_S2: { value: +(pt.M3 - pt.M2).toFixed(4), ci: ci((o) => o.M3 - o.M2) }, perLanguageGAP: perLang, languagesAboveZero: Object.values(perLang).filter((v) => v > 0).length };
  console.error(sp, JSON.stringify(result.splits[sp].GAP_minus_GAP0)); }
const verdict = Object.fromEntries(Object.entries(result.splits).map(([k, v]) => [k, v.GAP_minus_GAP0.ci[0] > 0])); result.verdict = { cubeAddsBeyondPlainRelations: verdict.dev && verdict.validation, perSplit: verdict };
writeFileSync(join(B, "hypercube", `RESULT-SCORECARD-${COND}.json`), JSON.stringify(result, null, 1)); console.log(JSON.stringify({ condition: COND, ids: result.ids, languages: names.length, verdict: result.verdict, splits: Object.fromEntries(Object.entries(result.splits).map(([k, v]) => [k, { R2: v.R2, GAP: v.GAP, GAP0: v.GAP0, GAP_minus_GAP0: v.GAP_minus_GAP0, languagesAboveZero: v.languagesAboveZero }])) }, null, 1));
