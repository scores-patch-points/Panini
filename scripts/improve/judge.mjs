// judge.mjs: what the judge, the confirm reading and the audit share: one scored run of one checkout (kept, so the same run is never paid for twice), the paired comparison of two runs, and the tests.
import fs from "node:fs"; import path from "node:path"; import { spawnSync } from "node:child_process";
import { HERE, TYPED, places, sha, readJson, writeJson, resample, seedOf, readerEnv, readTsv } from "./lib.mjs"; import { sums } from "./moves.mjs"; import { COLS, MEASURES } from "./score.mjs";

export const pct = (x) => +(100 * x).toFixed(2);
// which priors these are: the names and sizes of the folder's files (a cheap stand-in for hashing 800 files each time; a codec swapped for one of the same size would be missed, and is said here)
export const priorsId = (dir) => sha(fs.readdirSync(dir).sort().map((f) => `${f}\t${fs.statSync(path.join(dir, f)).size}`).join("\n")).slice(0, 16);
// one scored run, kept under <state>/scoreboard/runs/<key>: the key is everything the counts depend on
export function scoreRun({ state, checkout, arm, split, strip = "mark,case", only = null, fresh = null, find = false, env = process.env }) {
  const P = places(state), s = sums(checkout), key = sha(JSON.stringify([s.tables, s.code, priorsId(arm.dir), split, strip, only, ...(find ? ["find"] : [])])).slice(0, 20), out = fresh ?? path.join(P.runs, key);
  if (!fresh && fs.existsSync(path.join(out, "BOARD.tsv"))) return out;
  if (!fresh && !find) { const withFind = path.join(P.runs, sha(JSON.stringify([s.tables, s.code, priorsId(arm.dir), split, strip, only, "find"])).slice(0, 20)); if (fs.existsSync(path.join(withFind, "BOARD.tsv"))) return withFind; }   // the same read, with two more columns: not paid for twice
  fs.rmSync(out, { recursive: true, force: true });
  const a = [path.join(HERE, "score.mjs"), `--state=${P.state}`, `--split=${split}`, `--priors=${arm.dir}`, `--checkout=${checkout}`, `--out=${out}`]; if (strip) a.push(`--strip=${strip}`); if (only) a.push(`--only=${only}`); if (find) a.push("--find");
  const r = spawnSync(process.execPath, a, { env, encoding: "utf8", maxBuffer: 1 << 28 }); if (r.status !== 0) { fs.rmSync(out, { recursive: true, force: true }); throw new Error(`the scorer stopped (${split}, ${arm.label}): ${String(r.stderr).trim().split("\n").at(-1)}`); }
  return out; }
export const stemsIn = (out) => fs.readdirSync(out).filter((x) => x.endsWith(".json")).map((x) => x.slice(0, -5)).sort();
// candidate against base, sentence paired with sentence, each measure of each language the candidate run holds, resampled by seed
export function compare(outBase, outCand, seed, tag) { const res = {};
  for (const stem of stemsIn(outCand)) { const B = readJson(path.join(outBase, `${stem}.json`)), C = readJson(path.join(outCand, `${stem}.json`)); if (B.part !== C.part || B.rows.length !== C.rows.length) throw new Error(`${stem}: the two runs did not read the same sentences`);
    const e = COLS.indexOf("errors"), errs = (R) => R.rows.reduce((t, r) => t + r[e], 0), m = (res[stem] = { sameBytes: B.reading === C.reading, sentences: B.rows.length, errors: { base: errs(B), cand: errs(C) }, measures: {} });
    for (const [name, [num, den]] of Object.entries(MEASURES)) { const i = COLS.indexOf(num), j = COLS.indexOf(den), r = resample(B.rows.map((b, k) => [b[i], b[j], C.rows[k][i], C.rows[k][j]]), seedOf(seed, `${tag}:${stem}:${name}`)); m.measures[name] = r; } }
  return res; }
// one measure of one language as sentence pairs, for a resampling with more draws than the board's
export function pairsOf(outBase, outCand, stem, measure) { const B = readJson(path.join(outBase, `${stem}.json`)), C = readJson(path.join(outCand, `${stem}.json`)), [num, den] = MEASURES[measure], i = COLS.indexOf(num), j = COLS.indexOf(den); return B.rows.map((b, k) => [b[i], b[j], C.rows[k][i], C.rows[k][j]]); }
export const brief = (r, alpha = null) => ({ base: pct(r.base), cand: pct(r.cand), gain: pct(r.gain), low: pct(r.lo), high: pct(r.hi), cases: r.cases, ...(alpha ? { lowerAtBar: pct(r.lowerAt(alpha)) } : {}) });
// "shown worse": the whole 95% interval of candidate minus base is below zero
export function shownWorse(res, excused = () => false) { const out = []; for (const [stem, m] of Object.entries(res)) for (const [name, r] of Object.entries(m.measures)) if (r.cases && r.hi < 0 && !excused(stem, name)) out.push(`${stem} ${name} ${pct(r.gain)} (${pct(r.lo)} to ${pct(r.hi)})`); return out; }
export const pooled = (out) => { const t = Object.fromEntries(COLS.map((k) => [k, 0])); for (const stem of stemsIn(out)) for (const row of readJson(path.join(out, `${stem}.json`)).rows) row.forEach((v, i) => (t[COLS[i]] += v)); return t; };
// a verdict line a person wrote: this claim's reading of this language on this measure is the more accurate one, and who judged
export function excusedBy(state, claim) { const rows = readTsv(places(state).verdicts).slice(1).filter((r) => r[0] === claim); return (stem, measure) => rows.some((r) => r[1] === stem && r[2] === measure && r[3]); }
// the repo's own tests, one file at a time, in that checkout: the names that fail
export function runTests({ state, checkout, arm }) { const P = places(state), s = sums(checkout), f = path.join(P.state, "scoreboard/tests", `${sha(s.tables + s.code + priorsId(arm.dir)).slice(0, 20)}.json`); if (fs.existsSync(f)) return readJson(f);
  const r = spawnSync(process.execPath, ["--test", "--test-concurrency=1"], { cwd: checkout, env: readerEnv(checkout, arm.dir), encoding: "utf8", maxBuffer: 1 << 28 }), lines = String(r.stdout).split("\n"), num = (k) => +(lines.find((l) => l.startsWith(`ℹ ${k} `))?.split(" ")[2] ?? -1);
  const at = lines.findIndex((l) => l.startsWith("✖ failing tests:")), failing = [...new Set((at < 0 ? [] : lines.slice(at + 1)).filter((l) => l.startsWith("✖ ")).map((l) => { const x = l.slice(2), i = x.lastIndexOf(" ("); return i > 0 ? x.slice(0, i) : x; }))].sort();
  const rec = { pass: num("pass"), fail: num("fail"), skipped: num("skipped"), failing }; writeJson(f, rec); return rec; }
export { TYPED };
