#!/usr/bin/env node
// build-owed.mjs: WHAT DOINGS OWE, counted for every language by one recipe (2026-12-25; read by reader/adapters/text/owed.mjs). No language and no word is named here.
//   node scripts/build-owed.mjs <rows dir> --pull=<number> --select=<rows dir> [--field=t|x] [--out=tables/owed.json.gz]
// <rows dir>: eval/owed/rows.mjs fit, which reads the treebanks' FITTING sentences only, under a licence the door permits. The key of a doing is what the reader sees; what is filled is what the trees say.
// 1. the slot in this form: counts, all languages (each weighted once) -> language -> coarse form -> form. 2. what a doing adds: one number a slot in log-odds, the most likely one given its own counts
// and a pull toward what doings that behave like it add. Alike: how well another doing's numbers explain this one's counts on the OTHER slots; every exemplar counts by its weight, no clusters.
// --pull is the width of that pull (one number for all, chosen on select). At most 2,000 exemplars, drawn by seed, languages in turn: a declared cut for time.
import fs from "node:fs"; import path from "node:path"; import zlib from "node:zlib"; import { fileURLToPath } from "node:url";
import { SLOTS, TIES, formShare, logit, sigmoid } from "../reader/adapters/text/owed.mjs"; import { rng, shuffle, sha } from "../eval/roles/lib.mjs";
export const EXEMPLARS = 2000;
export function loadRows(dir) { const out = {}; for (const f of fs.readdirSync(dir).filter((x) => x.endsWith(".jsonl.gz")).sort()) out[f.slice(0, -9)] = zlib.gunzipSync(fs.readFileSync(path.join(dir, f))).toString("utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)); for (const k of Object.keys(out)) if (!out[k].length) delete out[k]; return out; }
export const slotsOf = (field) => (field === "x" ? TIES : SLOTS);
/** counts only: what steps 1 and 2 are made from */
export function countForms(rows, field = "t") {
  const slots = slotsOf(field), T = { slots, field, all: {}, allCoarse: {}, languages: {}, unseen: slots.map(() => 0) }, sum = slots.map(() => [0, 0]), acc = {};
  for (const stem of Object.keys(rows).sort()) { const L = T.languages[stem] = { slot: {}, coarse: {}, form: {}, doing: {} };
    for (const r of rows[stem]) slots.forEach((s, i) => { const v = r[field][i]; if (v === "?") return; const y = v === "1" ? 1 : 0; for (const c of [L.slot, (L.coarse[r.c] ??= {}), (L.form[r.f] ??= {})]) { const q = (c[s] ??= [0, 0]); q[0] += y; q[1]++; } });
    slots.forEach((s, i) => { const q = L.slot[s]; if (q) { sum[i][0] += (q[0] + 0.5) / (q[1] + 1); sum[i][1]++; } });
    for (const [k, c] of Object.entries(L.coarse)) for (const [s, q] of Object.entries(c)) { const a = ((acc[k] ??= {})[s] ??= [0, 0]); a[0] += q[0] / rows[stem].length; a[1] += q[1] / rows[stem].length; } }
  slots.forEach((s, i) => { T.all[s] = sum[i][1] ? sum[i][0] / sum[i][1] : 0.5; });
  const n = Object.keys(rows).length; for (const [k, c] of Object.entries(acc)) { T.allCoarse[k] = {}; for (const [s, [y, m]] of Object.entries(c)) T.allCoarse[k][s] = (y / n * 100 + T.all[s]) / (m / n * 100 + 1); }   // each language once
  return T;
}
const solve = (obs, mu, pull) => { let d = mu; const w = 1 / (pull * pull); for (let it = 0; it < 12; it++) { let g = -(d - mu) * w, h = w; for (const [b, y, n] of obs) { const p = sigmoid(b + d); g += y - n * p; h += n * p * (1 - p); } const step = Math.max(-2, Math.min(2, g / h)); d += step; if (Math.abs(step) < 1e-6) break; } return d; };
export function buildOwed(rows, { pull, field = "t", seed = "20261225-voids", alike = true } = {}) {
  const T = countForms(rows, field), slots = T.slots, S = slots.length, D = [];
  for (const stem of Object.keys(rows).sort()) { const by = new Map(), memo = new Map();
    for (const r of rows[stem]) { if (!by.has(r.w)) by.set(r.w, { stem, word: r.w, n: 0, obs: slots.map(() => new Map()) }); const d = by.get(r.w); d.n++;
      let b = memo.get(r.f); if (!b) memo.set(r.f, b = slots.map((s) => logit(formShare(T, stem, { form: r.f, coarse: r.c }, s))));
      for (let i = 0; i < S; i++) { const v = r[field][i]; if (v === "?") continue; const q = d.obs[i].get(r.f) ?? [b[i], 0, 0]; q[1] += v === "1" ? 1 : 0; q[2]++; d.obs[i].set(r.f, q); } }
    for (const k of [...by.keys()].sort()) D.push(by.get(k)); }
  for (const d of D) { d.obs = d.obs.map((m) => [...m.values()]); d.first = d.obs.map((o) => solve(o, 0, pull)); d.k = d.obs.map((o) => o.reduce((a, q) => a + q[1], 0)); d.m = d.obs.map((o) => o.reduce((a, q) => a + q[2], 0)); d.b = d.obs.map((o, i) => (d.m[i] ? logit(Math.min(0.99999, Math.max(0.00001, o.reduce((a, q) => a + q[2] * sigmoid(q[0]), 0) / d.m[i]))) : 0)); }
  if (alike) { const by = {}; for (const d of D) (by[d.stem] ??= []).push(d); const queues = Object.keys(by).sort().map((s) => shuffle(by[s], rng(`${seed}:exemplars:${s}`))), E = []; for (let i = 0; E.length < EXEMPLARS && queues.some((q) => q.length > i); i++) for (const q of queues) if (q[i] && E.length < EXEMPLARS) E.push(q[i]);
    const M = E.length, F = new Float64Array(M * S); E.forEach((e, j) => { for (let i = 0; i < S; i++) F[j * S + i] = e.first[i]; });
    const ll = new Float64Array(M * S), tot = new Float64Array(M);
    for (const d of D) { tot.fill(0); for (let i = 0; i < S; i++) { const k = d.k[i], q = d.m[i] - k, b = d.b[i]; for (let j = 0; j < M; j++) { const x = b + F[j * S + i], v = d.m[i] ? -k * Math.log1p(Math.exp(-x)) - q * Math.log1p(Math.exp(x)) : 0; ll[j * S + i] = v; tot[j] += v; } }
      d.mu = slots.map((_, i) => { let top = -Infinity; for (let j = 0; j < M; j++) { if (E[j] === d) continue; const v = tot[j] - ll[j * S + i]; if (v > top) top = v; } let a = 0, z = 0; for (let j = 0; j < M; j++) { if (E[j] === d) continue; const w = Math.exp(tot[j] - ll[j * S + i] - top); a += w * F[j * S + i]; z += w; } return z ? a / z : 0; }); }
  } else for (const d of D) d.mu = slots.map(() => 0);
  const once = slots.map(() => 0); let ones = 0;
  for (const d of D) { const adds = d.obs.map((o, i) => Math.round(1000 * solve(o, d.mu[i], pull)) / 1000); T.languages[d.stem].doing[d.word] = { n: d.n, adds }; if (d.n === 1) { ones++; adds.forEach((x, i) => { once[i] += x; }); } }
  T.unseen = once.map((x) => (ones ? Math.round(1000 * x / ones) / 1000 : 0));   // a doing never met is taken as those met once
  return T;
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [dir, ...rest] = process.argv.slice(2), opt = Object.fromEntries(rest.map((a) => a.slice(2).split("="))); if (!dir || !opt.pull || !opt.select) { console.error("usage: build-owed.mjs <rows dir> --pull=<n> --select=<rows dir> [--field=t|x] [--out=]"); process.exit(2); }
  const T = buildOwed(loadRows(dir), { pull: +opt.pull, field: opt.field ?? "t" }), meta = fs.readdirSync(dir).filter((f) => f.endsWith(".meta.json")).sort().map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")));
  const seen = (opt.field ?? "t") === "x" ? "rx" : "rt"; T.miss = {}; for (const [st, R] of Object.entries(loadRows(opt.select))) for (const r of R) T.slots.forEach((_, i) => { if (r[T.field][i] !== "1") return; for (const k of [`${i}`, `${i}|${st}`, `${i}|${st}|${r.c}`]) { const q = (T.miss[k] ??= [0, 0]); q[0] += r[seen][i] === "0" ? 1 : 0; q[1]++; } });   // the reader's own misses, on dev sentences
  for (const L of Object.values(T.languages)) for (const lvl of ["coarse", "form"]) L[lvl] = Object.fromEntries(Object.entries(L[lvl]).sort(([a], [b]) => (a < b ? -1 : 1)));
  const out = { schema: "Owed@1", licence: "CC BY-SA 4.0", seed: "20261225-voids", giver: "the UD treebanks under `sources`, fitting sentences only: what their trees say is filled, beside the reader's own parse of the same sentences; counted by scripts/build-owed.mjs", licenceNote: "counts from the fitting sentences of the treebanks under `sources`, each CC BY, CC BY-SA or CC0 (scripts/fitting-trees.mjs)", standing: Object.fromEntries((opt.failed ?? "").split(",").filter(Boolean).map((s) => [s, "tested_failed"])), recipe: sha(fs.readFileSync(fileURLToPath(import.meta.url))), pull: +opt.pull, sources: meta.map((m) => ({ stem: m.stem, treebank: m.treebank, sentences: m.sentences, doings: m.matched })), ...T }, file = opt.out ?? path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../tables/owed.json.gz");
  fs.writeFileSync(file, zlib.gzipSync(JSON.stringify(out), { level: 9 })); console.log(`${meta.length} languages, ${meta.reduce((a, m) => a + m.matched, 0)} doings -> ${file} (${fs.statSync(file).size} bytes)`);
}
