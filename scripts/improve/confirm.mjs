#!/usr/bin/env node
// confirm.mjs: THE ONE CONFIRM READING OF A TAKEN CLAIM. Once. A claim already in SPENT.tsv is refused and nothing is read.
//   node scripts/improve/confirm.mjs --state=<dir> --claim=<id> [--split=confirm-A|fold-<k>] [--priors=...]
// Env, no defaults: UD_TREEBANKS, KHORA_PRIORS_DIR, HL_DOOR. Prints "confirmed" (exit 0) or "refused" (exit 1).
// What is read: held-out sentences, never select. A part is read ONCE, whoever asks: one the scoreboard's list (eval/scoreboard/SPENT.tsv) or this state's own holds is refused, and the read is written in both.
// confirm-A, the default, is spent since 2026-12-25 (seven claims read it), so a fold must be named: --split=fold-<k>.
// The claim is written into SPENT.tsv BEFORE the sentences are read, so a reading that stops half way is still spent.
// Confirmed only if, under every set of priors: the target's gain has the lower end of its 95% interval above zero, and the language moved is not shown worse on any measure
// (whole interval below zero). Only the language moved is read.
// The base and the candidate are the checkouts the judge compared (claim.json names them).
import fs from "node:fs"; import path from "node:path";
import { args, need, refuse, stateDir, priorsArms, places, readJson, writeJson, readTsv, appendTsv, ledgerAppend, relayed } from "./lib.mjs"; import { scoreRun, compare, brief, shownWorse, excusedBy, pct } from "./judge.mjs"; import { CONFIRM_PARTS, readBy, takePart, unread } from "../../eval/scoreboard/splits.mjs";

const a = args(), state = stateDir(a), P = places(state), id = a.claim ?? refuse("say which claim: --claim=<id>"), dir = path.join(P.candidates, id), split = typeof a.split === "string" ? a.split : "confirm-A";
if (!fs.existsSync(path.join(dir, "verdict.json"))) refuse(`claim ${id} has no verdict: the judge has not seen it`); const claim = readJson(path.join(dir, "claim.json")), verdict = readJson(path.join(dir, "verdict.json"));
if (verdict.verdict !== "taken") refuse(`claim ${id} was refused on select: there is nothing to confirm`); if (!CONFIRM_PARTS.includes(split)) refuse(`a confirm reading is of one of ${CONFIRM_PARTS.join(", ")}, by that exact name, never ${split}`);
const spent = readTsv(P.spent).slice(1); if (spent.some((r) => r[0] === id)) { ledgerAppend(state, "confirm", { claim: id, round: claim.round ?? null, split, verdict: "refused", reasons: ["this claim's confirm reading is already spent: read nothing"] }); await relayed(); console.log("refused"); console.error(`refused: claim ${id} is already in SPENT.tsv. A claim is confirmed once.`); process.exit(1); }
if ("spent" in a) refuse("--spent is not taken: there is one list of what is spent, the scoreboard's (eval/scoreboard/SPENT.tsv)"); const other = [...spent.filter((r) => r[1] === split).map((r) => r[0]), ...readBy(split)][0]; if (other) refuse(`${split} is spent: ${other} read it. A held-out part is read once, whoever asks`);
if (!unread().includes(split)) refuse(`${split} is not in the exam supply (eval/scoreboard/SUPPLY.tsv): the loop reads no other part`);
need("UD_TREEBANKS", "folders of UD_* treebanks"); need("HL_DOOR", "the dictionary door"); const arms = priorsArms(a), only = claim.stem, [tStem, tMeasure] = verdict.target.split(":");   // only the language moved is read: the others read the same bytes on select, and held-out sentences are not spent on them
try { process.env.BOARD_TICKET = takePart(`improve:${id}`, [split]); } catch (e) { refuse(e.message); }   // the one list of what is spent is the scoreboard's; the ticket goes to the scorer this run starts
appendTsv(P.spent, ["claim", "split", "generation"], [id, split, claim.generation ?? "-"]);
const reasons = [], seen = { claim: id, round: claim.round ?? null, seed: claim.seed, target: verdict.target, split, arms: {} }, base = path.resolve(P.state, claim.base), cand = path.resolve(P.state, claim.cand), excused = excusedBy(state, id);
try { for (const arm of arms) { const B = scoreRun({ state, checkout: base, arm, split, only }), C = scoreRun({ state, checkout: cand, arm, split, only }), res = compare(B, C, claim.seed, `${id}:confirm`), t = res[tStem]?.measures[tMeasure], A = (seen.arms[arm.label] = {});
    if (!t || !t.cases) { reasons.push(`${arm.label}: ${verdict.target} has no cases in ${split}`); continue; } A.target = brief(t); A.sentences = res[tStem].sentences;
    if (!(t.lo > 0)) reasons.push(`${arm.label}: on ${split} the gain on ${verdict.target} is ${pct(t.gain)} points, interval ${pct(t.lo)} to ${pct(t.hi)}: its lower end is not above zero`);
    const worse = shownWorse(res, excused); A.shownWorse = worse; for (const w of worse) reasons.push(`${arm.label}: shown worse on ${split}: ${w}`); }
} catch (e) { console.error(`the confirm reading stopped (and is spent): ${e.message}`); process.exit(2); }
seen.verdict = reasons.length ? "refused" : "confirmed"; seen.reasons = reasons; writeJson(path.join(dir, "confirm.json"), seen); ledgerAppend(state, "confirm", seen); await relayed(); console.log(seen.verdict); process.exit(reasons.length ? 1 : 0);
