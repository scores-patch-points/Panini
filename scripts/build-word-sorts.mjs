#!/usr/bin/env node
// build-word-sorts.mjs: learns tables/word-sorts.json (reader/adapters/text/word-sorts.js): what each dictionary sort makes likely in the trees, and how far each witness is trusted.
//   node scripts/build-word-sorts.mjs <stem> <treebank folder> [out folder]     one language to <out>/<stem>.json, with its scores: learned on half of dev, scored on the other half, then swapped
//   node scripts/build-word-sorts.mjs --join <out folder>                        joins them into the table (a language already there stays unless the folder holds it again), each through the join gate
// Env as for a read (HL_DOOR, FOLD_UD_CODECS). Only trees whose licence allows release may be joined: the licence is read from the treebank's own LICENSE.txt and checked against bank/INVENTORY.tsv (scripts/fitting-trees.mjs), and kept with each language.
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), [stem, dir, out = "."] = process.argv.slice(2);
import { fittingTrees, permitted } from "./fitting-trees.mjs";
if (stem === "--join") {
  // THE JOIN GATE: on its own cross-fit a language joins only if the dictionary weighed is not below the tagger alone and is above the dictionary dealt among words
  const at = path.join(ROOT, "tables/word-sorts.json"), L = fs.existsSync(at) ? JSON.parse(fs.readFileSync(at, "utf8")).languages : {}; for (const f of fs.readdirSync(dir).filter((x) => /^[a-z]{3}\.json$/.test(x)).sort()) { const j = JSON.parse(fs.readFileSync(path.join(dir, f))); if (!permitted(j.licence)) { console.error(`${f}: ${j.licence}: not joined`); continue; } const { scores, ...T } = j; if (!(scores.sort.weighed >= scores.sort.now && scores.sort.weighed > scores.sort.sham)) { console.error(`${f}: word class weighed ${scores.sort.weighed}, the tagger alone ${scores.sort.now}, dictionary dealt ${scores.sort.sham}: not joined`); continue; } L[f.slice(0, 3)] = T; }   // regex-ok: file names and licence tags
  fs.writeFileSync(path.join(ROOT, "tables/word-sorts.json"), JSON.stringify({ schema: "WordSorts@1", what: "for each language: prior = share of each tree sort; sorts = what a dictionary sort makes likely; weights = the tagger's own sum, the dictionary, the dictionary for a word the parser never saw, the word elsewhere in its text, the same for a new word, the dictionary for a word the parser met in several sorts, the word elsewhere likewise", languages: Object.fromEntries(Object.entries(L).sort()) }) + "\n"); console.log(Object.keys(L).sort().join(" ")); process.exit(0);
}
const P = await import("../reader/adapters/text/ud-parser.js"), S = await import("../reader/adapters/text/word-sorts.js"), { lexiconFor } = await import("../reader/reading.js"), PR = process.env.FOLD_UD_CODECS;
const FT = fittingTrees(dir);
const read = (f, n) => { let doc = 0; return f.split(/\n\n+/).map((b) => { if (/^# newdoc/m.test(b)) doc++; const s = b.split("\n").filter((l) => /^\d+\t/.test(l)).map((l) => { const c = l.split("\t"); return { f: c[1], u: c[3], h: +c[6], r: c[7].split(":")[0] }; }); s.doc = doc; return s; }).filter((s) => s.length > 1).slice(0, n); };   // regex-ok: CoNLL-U
const tr = read(FT.count, 1e9), dv = read(FT.weigh, 700), docs = new Set(dv.map((s) => s.doc)).size >= 20, lx = path.join(PR, `unimorph-${stem}-pos.json.gz`);
const M = await P.loadModelFile(path.join(PR, fs.readdirSync(PR).find((x) => x.startsWith(`ud-parser-${stem}-`))), fs.existsSync(lx) ? { lexFile: lx } : {}), CL = M.tagger.classes, N = CL.length, low = (w) => w.toLowerCase(), word = (w) => /\p{L}/u.test(w);   // regex-ok: has a letter
const cnt = new Map(); for (const s of tr) for (const t of s) { const m = cnt.get(low(t.f)) ?? cnt.set(low(t.f), { n: 0 }).get(low(t.f)); m[t.u] = (m[t.u] ?? 0) + 1; m.n++; }
const all = [...cnt.keys()].filter(word), some = all.filter((_, i) => i % Math.ceil(all.length / 1500) === 0), types = [...new Set(dv.flatMap((s) => s.map((t) => low(t.f))))].filter(word), lex = lexiconFor(stem);
const need = [...new Set([...some, ...types])]; for (let i = 0; i < need.length; i += 200) await lex.want(need.slice(i, i + 200).flatMap(S.casings)); const sortsOf = S.sortsFrom(lex);
const prior = new Float64Array(N).fill(0.5), al = {}; for (const w of some) { const c = cnt.get(w), s = sortsOf(w); CL.forEach((u, i) => { const q = (c[u] ?? 0) / c.n; prior[i] += q; if (s?.length === 1) (al[s[0]] ??= new Float64Array(N))[i] += q; }); }
const pt = prior.reduce((a, b) => a + b, 0), R4 = (x) => +x.toFixed(5), T = { prior: Object.fromEntries(CL.map((c, i) => [c, R4(prior[i] / pt)])), sorts: {}, weights: [0.2, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1] };
for (const s in al) { const n = al[s].reduce((a, b) => a + b, 0); T.sorts[s] = Object.fromEntries(CL.map((c, i) => [c, R4((al[s][i] + 2 * prior[i] / pt) / (n + 2))])); }
const F = dv.map((s) => s.map((t) => t.f)), first = F.map((f) => P.tagWithMargins(M.tagger, f, M.lex, M.clusters));
let x = 3; const rnd = () => (x = (Math.imul(x, 1664525) + 1013904223) >>> 0) / 4294967296, deal = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const dealt = new Map(deal(types).map((w, i) => [types[i], w])), groups = new Map(); dv.forEach((s, a) => { const k = docs ? s.doc : a; (groups.get(k) ?? groups.set(k, []).get(k)).push(a); });
const see = (sorts) => { const E = []; for (const g of groups.values()) { const w = S.witnessesOf(M, g.map((a) => F[a]), { T, sortsOf: sorts, first: g.map((a) => first[a]) }); for (const a of g) E[a] = w(F[a]); } return E; };
const soft = (s) => { const m = Math.max(...s), e = s.map((v) => Math.exp(v - m)), t = e.reduce((a, b) => a + b, 0); return e.map((v) => v / t); };
function fit(E, idx) {
  const W = [...T.weights], ex = [], G2 = new Array(7).fill(1e-6); for (const a of idx) F[a].forEach((_, i) => { const g = CL.indexOf(dv[a][i].u); if (g >= 0 && E[a][i]) ex.push([[first[a].scores[i], ...E[a][i]], g]); });
  for (let it = 0; it < 250; it++) { const g = new Array(7).fill(0); for (const [X, y] of ex) { const p = soft(CL.map((_, c) => X.reduce((t, v, j) => t + W[j] * v[c], 0))); for (let j = 0; j < 7; j++) { let m = 0; for (let c = 0; c < N; c++) m += p[c] * X[j][c]; g[j] += X[j][y] - m; } } for (let j = 0; j < 7; j++) { const q = g[j] / ex.length - 0.001 * W[j]; G2[j] = 0.95 * G2[j] + 0.05 * q * q; W[j] += 0.02 * q / Math.sqrt(G2[j]); } }
  return W;
}
const score = (rows, s) => [rows.reduce((a, r, i) => a + (s[i].u !== "PUNCT" && r.head === s[i].h && r.deprel.split(":")[0] === s[i].r), 0), rows.reduce((a, r, i) => a + (s[i].u !== "PUNCT" && r.upos === s[i].u), 0)], R = { now: [], weighed: [], sham: [] }, Ws = [];
dv.forEach((s, a) => (R.now[a] = score(P.analyse(M, F[a]), s)));
const ix = dv.map((_, i) => i), half = Math.floor(dv.length / 2), A = ix.filter((i) => i < half), B = ix.filter((i) => i >= half), arms = [["weighed", see(sortsOf)], ["sham", see((w) => sortsOf(dealt.get(w) ?? w))]];
for (const [learn, test] of [[A, B], [B, A]]) for (const [k, E] of arms) { const W = fit(E, learn); if (k === "weighed") Ws.push(W); for (const a of test) R[k][a] = score(P.analyse(M, F[a], S.weighedTags(M, F[a], E[a], W).tags), dv[a]); }
const n = dv.flat().filter((t) => t.u !== "PUNCT").length, cmp = (k, j) => { const d = R[k].map((v, i) => v[j] - R.now[i][j]), s = d.reduce((a, b) => a + b, 0); return [s, +(s / Math.sqrt(d.reduce((a, b) => a + b * b, 0) || 1)).toFixed(2)]; }, pc = (k, j) => +(100 * R[k].reduce((a, v) => a + v[j], 0) / n).toFixed(2);
T.weights = Ws[0].map((v, i) => +((v + Ws[1][i]) / 2).toFixed(4)); if (!docs) T.weights[3] = T.weights[4] = T.weights[6] = 0;   // trees that mark no texts say nothing of a word elsewhere in its text
T.from = `${FT.name}, ${FT.parts.count} for the sorts, 700 ${FT.parts.weigh} sentences for the weights`; T.licence = FT.licence; T.giver = M.meta.giver ?? null;   // regex-ok: a licence tag
 T.scores = { n, docs, las: { now: pc("now", 0), weighed: pc("weighed", 0), sham: pc("sham", 0) }, sort: { now: pc("now", 1), weighed: pc("weighed", 1), sham: pc("sham", 1) }, links: { weighed: cmp("weighed", 0), sham: cmp("sham", 0) }, sorts: { weighed: cmp("weighed", 1), sham: cmp("sham", 1) }, halves: Ws.map((w) => w.map((v) => +v.toFixed(3))) };
fs.writeFileSync(path.join(out, `${stem}.json`), JSON.stringify(T)); console.log(stem, JSON.stringify(T.scores)); process.exit(0);
