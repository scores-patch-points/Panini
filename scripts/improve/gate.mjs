#!/usr/bin/env node
// gate.mjs: THE JUDGE. A separate process from the proposer. It takes a change whole or refuses it, writes why on the ledger, and tells the proposer one word.
//   node scripts/improve/gate.mjs --state=<dir> --claim=<id> --base=<checkout> --cand=<checkout> --target=<stem>:<measure> [--priors=<label>=<dir>,<label>=<dir>] [--only=<stems>] [--tests=all|none]
// Env, no defaults: UD_TREEBANKS, KHORA_PRIORS_DIR, HL_DOOR. Prints "taken" (exit 0) or "refused" (exit 1); exit 2 is a stop that is neither.
// A claim is the file <state>/better/candidates/<claim>/claim.json the proposer wrote: the move, the table, the language, the seed, and the fitting folder if it used one.
// In order (the first failure ends it, so select is not read for a claim that is already out):
//   1. LEAK       every sentence of the claim's fitting folder is looked up in the treebank by its own hash. One sentence of select, confirm, a fold, the vault or the test file: refused.
//   2. REMADE     the judge makes the move again itself, from the base and the fit part. The candidate's tables must be the same bytes; nothing outside tables/, MANIFEST.json and the
//                 reading pin (eval/reading-baseline) may differ from the base (so no code, and with it no rule breach, rides in on a table move).
//   GUARD         asked before REMADE of every fill, dealt or not (scripts/guard/guard.mjs): the maker is one somebody has read; it runs in a locked box that holds the fit part and no other
//                 sentence; the entry holds only the fields of the table's stated shape; under made-up words and in another order it gives the same counts; from empty trees it writes nothing.
//   3. SELECT     paired by sentence with the base, 1,000 seeded draws, under every set of priors named. Taken only if ALL hold:
//        - the target's gain has its lower bound above zero, at 0.01 divided by the tries made on select so far (TRIES.tsv: the bar rises with every claim judged;
//          the draws for this one bound are 1,000 times the tries, so the bound stays a real place among the draws however many tries there have been);
//        - the dealt control (the same entry, its values dealt by seed) gains under a quarter of it (a withdrawal adds no entry, so it has no control);
//        - no language is shown worse on any measure (whole 95% interval below zero), unless VERDICTS.tsv names the new reading more accurate and who judged;
//        - the same-without-mark-and-capitals count of the language moved is not lower; every other language reads the same bytes (a move names one language: any other
//          language reading differently is refused outright, so "no language shown worse" is asked of the language moved and "same bytes" of the rest).
//   4. TESTS      the repo's tests in the candidate: nothing fails that does not fail in the base.
//   5. TWICE      the candidate is scored again from nothing: the same bytes.
// --plant marks a table the loop planted to test the judge: it is judged at the bar of its round and is not counted as a try (nothing is chosen by it; its table is the control's).
// Typed lines, declared: 95%, 0.01, 1,000 draws, a quarter.
import fs from "node:fs"; import path from "node:path";
import { TYPED, args, need, refuse, stateDir, priorsArms, places, readJson, writeJson, readTsv, appendTsv, ledgerAppend, relayed, sha, resample, seedOf } from "./lib.mjs";
import { make, sums } from "./moves.mjs"; import { inspect, compose } from "./trees.mjs"; import { check } from "../guard/guard.mjs"; import { stemsCut } from "./splits.mjs"; import { scoreRun, compare, pairsOf, brief, shownWorse, excusedBy, runTests, pct, stemsIn } from "./judge.mjs"; import { COLS } from "./score.mjs";

const a = args(), state = stateDir(a), P = places(state), id = a.claim ?? refuse("say which claim: --claim=<id>"), base = path.resolve(a.base ?? refuse("--base=<checkout>")), cand = path.resolve(a.cand ?? refuse("--cand=<checkout>")), target = a.target ?? refuse("--target=<stem>:<measure>");
need("UD_TREEBANKS", "folders of UD_* treebanks"); need("HL_DOOR", "the dictionary door"); const arms = priorsArms(a), only = typeof a.only === "string" ? a.only : null, dir = path.join(P.candidates, id), claim = readJson(path.join(dir, "claim.json")), [tStem, tMeasure] = target.split(":");
const reasons = [], seen = { claim: id, ...(a.plant ? { planted: true } : {}), round: claim.round ?? null, seed: claim.seed, move: claim.move, table: claim.table, stem: claim.stem, target, split: "none read", arms: {} }, env = { ...process.env, KHORA_PRIORS_DIR: arms[0].dir };
let checked = null;
try {
  // 1. leak
  if (claim.trees) { const r = inspect(state, claim.stem, path.resolve(P.state, claim.trees)); seen.fitting = r.counts; if (!r.ok) reasons.push(`leak: ${r.why}`); }
  // guard: could the maker have read the exam, or been told its words?
  { const fill = claim.move === "fill" ? claim : claim.of?.move === "fill" ? claim.of : null; if (!reasons.length && fill) { const g = await check({ home: base, stem: fill.stem, folder: compose(state, fill.stem, path.join(dir, "judge", "guard")).folder, maker: fill.maker, table: fill.table, priors: arms[0].dir, door: process.env.HL_DOOR }); seen.guard = g.ok ? "passed" : g.why; for (const w of g.why) reasons.push(`guard: ${w}`); if (g.ok) checked = g.first; } }
  // 2. remade
  if (!reasons.length) { const mine = path.join(dir, "judge"), r = make({ state, base, dir: path.join(mine, "cand"), claim, work: path.join(mine, "work"), env, stamp: claim.stamp, checked });
    if (!r.made) reasons.push(`the judge could not make the move: ${r.why}`); else { const s1 = sums(path.join(mine, "cand")), s2 = sums(cand), s0 = sums(base);
      if (s1.tables !== s2.tables) reasons.push("remade: the candidate's tables are not the bytes its own move makes from the base and the fit part"); if (s2.code !== s0.code) reasons.push("remade: the candidate differs from the base outside tables/, MANIFEST.json and the reading pin"); seen.tables = s2.tables.slice(0, 16); }
    fs.rmSync(path.join(mine, "cand"), { recursive: true, force: true }); }
  // 3. select
  if (!reasons.length) { let tries = readTsv(P.tries).slice(1).filter((r) => r[0] === "select"); if (!a.plant && !tries.some((r) => r[2] === id)) { appendTsv(P.tries, ["split", "try", "claim"], ["select", tries.length + 1, id]); tries = readTsv(P.tries).slice(1).filter((r) => r[0] === "select"); }
    const n = a.plant ? Math.max(1, tries.length) : tries.findIndex((r) => r[2] === id) + 1, alpha = TYPED.alpha / n, excused = excusedBy(state, id); seen.split = "select"; seen.tries = n; seen.bar = alpha; let control = null;
    if (claim.move === "fill") { control = path.join(dir, "judge", "control"); const k = make({ state, base, dir: control, claim: { move: "dealt", of: claim, table: claim.table, where: claim.where, stem: claim.stem, seed: claim.seed }, work: path.join(dir, "judge", "work"), env, stamp: claim.stamp, checked }); if (!k.made) { reasons.push(`the dealt control could not be made: ${k.why}`); control = null; } }
    // the language moved is read in full (with the mark-and-capitals read); every other language is read plainly, only to see that its bytes are the base's; the control is read for the language moved
    const K_ = (arm) => scoreRun({ state, checkout: control, arm, split: "select", only: claim.stem }), others = (only ? only.split(",") : stemsCut(state)).filter((x) => x !== claim.stem);
    for (const arm of arms) { const B = scoreRun({ state, checkout: base, arm, split: "select", only }), C = scoreRun({ state, checkout: cand, arm, split: "select", only: claim.stem }), res = compare(B, C, claim.seed, id), t = res[tStem]?.measures[tMeasure], A = (seen.arms[arm.label] = {});
      if (!t || !t.cases) { reasons.push(`${arm.label}: the target ${target} has no cases on select`); continue; }
      // the bar: 1,000 draws for every try made so far, so that 0.01 divided by the tries is always the same place among the draws (the eleventh from the bottom) and the bar can go on rising
      const bar = resample(pairsOf(B, C, tStem, tMeasure), seedOf(claim.seed, `${id}:bar`), TYPED.draws * n).lowerAt(alpha); A.target = { ...brief(t), lowerAtBar: pct(bar), draws: TYPED.draws * n }; A.sentences = res[tStem].sentences;
      if (!(bar > 0)) reasons.push(`${arm.label}: the gain on ${target} is ${pct(t.gain)} points and its lower bound at ${alpha} is ${pct(bar)}: not above zero`);
      const err = res[tStem].errors; if (err.cand > err.base) reasons.push(`${arm.label}: the reader stopped on ${err.cand} sentences of ${tStem}, up from ${err.base}`);
      if (control) { const kr = compare(B, K_(arm), claim.seed, `${id}:dealt`)[tStem], k = kr.measures[tMeasure]; A.control = brief(k); if (kr.errors.cand > kr.errors.base) { A.control.unread = kr.errors.cand; reasons.push(`${arm.label}: the dealt control could not be read (${kr.errors.cand} sentences): a move with no working control is not taken`); } if (!(k.gain < TYPED.quarter * t.gain)) reasons.push(`${arm.label}: the dealt control gains ${pct(k.gain)} points, not under a quarter of ${pct(t.gain)}`); }
      else A.control = claim.move === "withdraw" ? "none: a withdrawal adds no entry" : "none: this claim is itself a dealt table";
      const worse = shownWorse(res, excused); A.shownWorse = worse; for (const w of worse) reasons.push(`${arm.label}: shown worse: ${w}`);
      const same = res[tStem].measures.same; A.same = brief(same); const i = COLS.indexOf("same"), count = (out) => readJson(path.join(out, `${tStem}.json`)).rows.reduce((x, r) => x + r[i], 0); if (count(C) < count(B)) reasons.push(`${arm.label}: ${tStem} reads the same without its closing mark and capitals in ${count(C)} sentences, down from ${count(B)}`);
      const O = others.length ? scoreRun({ state, checkout: cand, arm, split: "select", only: others.join(","), strip: null }) : null, moved = others.filter((x) => readJson(path.join(B, `${x}.json`)).reading !== readJson(path.join(O, `${x}.json`)).reading);
      A.othersSameBytes = others.length - moved.length; A.others = others.length; if (moved.length) reasons.push(`${arm.label}: languages the move does not name read differently: ${moved.join(" ")}`); }
    if (control) fs.rmSync(control, { recursive: true, force: true });
    // 4. tests
    if (!reasons.length && a.tests !== "none") { const tb = runTests({ state, checkout: base, arm: arms[0] }), tc = runTests({ state, checkout: cand, arm: arms[0] }), fell = tc.failing.filter((x) => !tb.failing.includes(x)); seen.tests = { base: `${tb.pass} pass, ${tb.fail} fail`, cand: `${tc.pass} pass, ${tc.fail} fail` }; if (fell.length || tc.pass < tb.pass) reasons.push(`tests fell: ${fell.join("; ") || `${tc.pass} pass, down from ${tb.pass}`}`); } else if (a.tests === "none") seen.tests = "not run (--tests=none)";
    // 5. twice
    if (!reasons.length) { const again = path.join(dir, "judge", "again"), first = scoreRun({ state, checkout: cand, arm: arms[0], split: "select", only: claim.stem }); scoreRun({ state, checkout: cand, arm: arms[0], split: "select", only: claim.stem, fresh: again });
      const differ = stemsIn(first).filter((s) => sha(fs.readFileSync(path.join(first, `${s}.json`))) !== sha(fs.readFileSync(path.join(again, `${s}.json`)))); seen.twice = differ.length ? `differs: ${differ.join(" ")}` : "same bytes"; if (differ.length) reasons.push(`scored twice, the counts differ: ${differ.join(" ")}`); fs.rmSync(again, { recursive: true, force: true }); } }
} catch (e) { console.error(`the judge stopped: ${e.message}`); process.exit(2); }
seen.verdict = reasons.length ? "refused" : "taken"; seen.reasons = reasons; writeJson(path.join(dir, "verdict.json"), seen); ledgerAppend(state, "verdict", seen); await relayed();
console.log(seen.verdict); process.exit(reasons.length ? 1 : 0);
