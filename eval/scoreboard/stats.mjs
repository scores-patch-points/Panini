// stats.mjs: the board's measures and its one way of comparing two runs. A measure is a share: one count over another, summed over sentences.
// Comparing: the two runs hold the same sentences in the same order (checked by their ids hash). Sentences are drawn again by seed, with replacement, the same draw for both runs; the difference of the
// two shares is taken in every draw. 'Shown worse': the whole 95% interval of the difference is below zero. The 95% and the 1,000 draws are typed lines, declared so (the plan of 2026-12-25).
import fs from "node:fs"; import path from "node:path"; import { SEED, rng, seedOf } from "./splits.mjs";
export const FIELDS = ["sentences", "err", "cleanedDiffers", "words", "found", "upos", "uposDealt", "feats", "uas", "uasDealt", "las", "subj", "subjOK", "sysSubj", "sysSubjOK", "sentWithSubj", "sentNoSysSubj", "root", "rootOK", "p12", "p12OK", "p3", "p3OK", "neg", "negOK", "sysNeg", "sysNegOK",
  "strip", "sameCut", "sameClass", "same", "firstCut", "firstClass", "firstTie", "firstFeats", "clean"];
// the eleven the gate holds a change to: the scout's nine, the cut, and the same reading without mark and capitals. Higher is better in each.
export const MEASURES = [["class", "upos", "words"], ["feats", "feats", "words"], ["attach", "uas", "words"], ["attach+name", "las", "words"], ["said-of", "subjOK", "subj"], ["doing", "rootOK", "root"], ["person-1/2", "p12OK", "p12"], ["person-3", "p3OK", "p3"], ["denial", "negOK", "neg"], ["cut", "found", "words"], ["same", "same", "strip"]];
// shown on the board, not gated: the dealt controls, subjects given that the trees hold, sentences left without a subject, and the first stage that fails
export const SHOWN = [["class-dealt", "uposDealt", "words"], ["attach-dealt", "uasDealt", "words"], ["subject-given-right", "sysSubjOK", "sysSubj"], ["no-subject", "sentNoSysSubj", "sentWithSubj"], ["same-cut", "sameCut", "strip"], ["same-class", "sameClass", "strip"],
  ["first-cut", "firstCut", "sentences"], ["first-class", "firstClass", "sentences"], ["first-tie", "firstTie", "sentences"], ["first-feats", "firstFeats", "sentences"], ["clean", "clean", "sentences"]];
export const DRAWS = 1000, LEVEL = 0.95;
const ix = (f) => FIELDS.indexOf(f);
export const load = (dir) => { const m = new Map(); for (const f of fs.readdirSync(dir).filter((x) => x.endsWith(".json") && x !== "RUN.json" && x !== "VERDICT.json").sort()) { const j = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")); m.set(j.stem, j); } return m; };
export const share = (c, [, num, den]) => (c[den] ? c[num] / c[den] : null);
export const pooled = (recs) => { const t = Object.fromEntries(FIELDS.map((f) => [f, 0])); for (const r of recs) if (r.counts) for (const f of FIELDS) t[f] += r.counts[f] ?? 0; return t; };
// per draw and measure: the base's and the candidate's counts, for one language. Float64Array of draws x measures x 4 (base num, base den, cand num, cand den).
export function draws(base, cand, { n = DRAWS, seed = SEED } = {}) {
  if (base.ids !== cand.ids || base.per.length !== cand.per.length) throw new Error(`${base.stem}: the two runs do not hold the same sentences`);
  const S = base.per.length, M = MEASURES.length, out = new Float64Array(n * M * 4), rnd = rng((seed ^ seedOf(base.stem)) >>> 0), cols = MEASURES.map(([, a, b]) => [ix(a), ix(b)]);
  for (let d = 0; d < n; d++) for (let i = 0; i < S; i++) { const j = Math.floor(rnd() * S), b = base.per[j], c = cand.per[j]; for (let m = 0; m < M; m++) { const o = (d * M + m) * 4, [a, e] = cols[m]; out[o] += b[a]; out[o + 1] += b[e]; out[o + 2] += c[a]; out[o + 3] += c[e]; } }
  return out; }
// the difference of one measure (cand - base) over the draws, for one language's draws or for several added up: its value on the sentences as they are, and the interval at the level asked
export function interval(list, m, { n = DRAWS, level = LEVEL, lower = null } = {}) { const M = MEASURES.length, d = [];
  for (let k = 0; k < n; k++) { let bn = 0, bd = 0, cn = 0, cd = 0; for (const x of list) { const o = (k * M + m) * 4; bn += x[o]; bd += x[o + 1]; cn += x[o + 2]; cd += x[o + 3]; } if (bd && cd) d.push(cn / cd - bn / bd); }
  if (!d.length) return null; d.sort((a, b) => a - b); const q = (p) => d[Math.min(d.length - 1, Math.max(0, Math.floor(p * d.length)))];
  return { lo: q((1 - level) / 2), hi: q(1 - (1 - level) / 2 - 1e-12), bound: lower == null ? null : q(lower), draws: d.length }; }
export const pct = (x) => (x == null ? "-" : (100 * x).toFixed(1));
