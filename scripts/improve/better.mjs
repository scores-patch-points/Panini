#!/usr/bin/env node
// better.mjs: THE LOOP. One command, one worker, no person and no model in it. It never pushes and never touches the work tree: what it takes is a commit on a LOCAL branch better/gen-<n>.
//   node scripts/improve/better.mjs --state=<dir> --rounds=N --seed=S --stamp=<the caller's date> [--priors=<label>=<dir>,<label>=<dir>] [--only=<stems>] [--base=<commit>] [--confirm=confirm-A|fold-<k>] [--tests=all|none] [--judge=<file>]
// Env, no defaults: UD_TREEBANKS, KHORA_PRIORS_DIR, HL_DOOR. The splits must be cut first (splits.mjs). No clock is read: the board's date is the stamp the caller hands in.
// ONE ROUND
//   1. MEASURE   the board on select under every set of priors: every language, every measure, and same-reading-without-mark-and-capitals. A row per language and measure, with the stamp.
//   2. FIND      what each stage is worth, in rows (a word with its tie and relation right). A cell is a language and a stage.
//                class = the reader is handed the trees' class for every word it cut as the trees do, and reads on (score.mjs --find): the rows that recovers.
//                cut = the words the reader cut unlike the trees (counted: the trees' cut cannot be handed in through the reader's door; see score.mjs).
//                tie = the words found that are still wrong with the trees' classes handed in (the parser's own). features = words right in all else whose features differ.
//                THE RULE: the cell worth the most rows comes first (the plan's "rows recovered, largest first"); equal worth goes by stem, then stage. Select holds at most
//                300 sentences a language, so a language with a handful of sentences cannot come first on noise.
//   3. PROPOSE   the first move of MOVES.tsv declared for that stage that can be made for that language and whose hash was never tried. No move left there: the next cell.
//   4. JUDGE     gate.mjs, a separate process. Then the round's planted tables go to the same judge: the entry dealt by seed, and (for a fill) the entry built with test sentences
//                in its fitting folder, once named honestly and once hidden behind a clean folder. A planted table TAKEN writes HALT and ends the run before anything is kept.
//   5. CONFIRM   a taken claim gets its one confirm reading (confirm.mjs).
//   6. TAKE      one commit and one patch on better/gen-<n>. The table is the one the judge itself remade from the fit part and the seed. With it go MANIFEST.json and, where
//                the table is one the reading pin watches, the pin recorded again with a note naming the move (moves.mjs).
// The proposer learns one word from the judge. Why a claim fell is on the ledger, for people; this file does not read it back.
// STOP: touch <state>/better/STOP (looked for between rounds). HALT (<state>/better/HALT) is written by the loop itself: a planted table taken; ten moves taken with no audit; an audit
// that found select up and the vault flat (audit.mjs). A run does not start while HALT is there.
import fs from "node:fs"; import path from "node:path"; import { spawnSync } from "node:child_process";
import { HERE, ROOT, TYPED, args, need, refuse, stateDir, priorsArms, places, sha, readJson, writeJson, appendTsv, ledgerAppend, ledgerRead, relayed, entryAt, readTsv } from "./lib.mjs";
import { readMoves, hasMaker, make, exportTree, git, claimOf, claimId, sums } from "./moves.mjs"; import { listOf, stemsCut } from "./splits.mjs"; import { leakFolder } from "./trees.mjs"; import { isRead } from "../guard/guard.mjs"; import { CONFIRM_PARTS, unread } from "../../eval/scoreboard/splits.mjs"; import { scoreRun, pooled, stemsIn, pct } from "./judge.mjs"; import { COLS, MEASURES, STAGES } from "./score.mjs";

const a = args(), state = stateDir(a), P = places(state), rounds = +(a.rounds ?? refuse("say how many rounds: --rounds=N")), seed = +(a.seed ?? refuse("say the seed: --seed=S")), stamp = typeof a.stamp === "string" ? a.stamp : refuse("hand in the date for the board's rows: --stamp=<year-month-day>. The loop reads no clock.");
{ const d = stamp.split("-"); if (d.length !== 3 || d[0].length !== 4 || d[1].length !== 2 || d[2].length !== 2 || d.some((x) => !Number.isInteger(+x))) refuse(`the stamp is a date written year-month-day (2026-12-25), not ${stamp}`); }
need("UD_TREEBANKS", "folders of UD_* treebanks"); need("HL_DOOR", "the dictionary door"); const arms = priorsArms(a), only = typeof a.only === "string" ? a.only : null, asked = typeof a.confirm === "string" ? a.confirm : null, tests = a.tests === "none" ? "none" : "all"; if (asked !== null && !CONFIRM_PARTS.includes(asked)) refuse(`--confirm is one of ${CONFIRM_PARTS.join(", ")}, by that exact name, never ${asked}`);
if (fs.existsSync(P.halt)) refuse(`halted: ${fs.readFileSync(P.halt, "utf8").trim()} (${P.halt}). A person reads it, audits, and removes the file.`, 3); if (!stemsCut(state).length) refuse("no splits in this state folder: run node scripts/improve/splits.mjs first");
// THE EXAM SUPPLY (eval/scoreboard/SUPPLY.tsv, less what SPENT.tsv holds): every confirm reading uses one part up, taken or not, so there are at most as many moves as there are parts. None left: no run.
const nextPart = () => { const L = unread(); return asked !== null && L.includes(asked) ? asked : L[0] ?? null; };
if (!unread().length) refuse("the exam supply is spent: no held-out part is left to confirm a move on (eval/scoreboard/SUPPLY.tsv)", 3); if (asked !== null && !unread().includes(asked)) refuse(`${asked} is not an unread part of the exam supply (${unread().join(", ")})`);
const gen = ledgerRead(state).filter((l) => l.kind === "start").length + 1, branch = `better/gen-${gen}`, base0 = git(ROOT, ["rev-parse", typeof a.base === "string" ? a.base : "HEAD"]), env = { ...process.env, KHORA_PRIORS_DIR: arms[0].dir };
if (spawnSync("git", ["rev-parse", "--verify", "-q", `refs/heads/${branch}`], { cwd: ROOT }).status === 0) refuse(`the branch ${branch} is already there: this state folder and this checkout do not belong together`); git(ROOT, ["branch", branch, base0]);
const log = (kind, body) => ledgerAppend(state, kind, { generation: gen, ...body }), rel = (p) => path.relative(P.state, p), stems = stemsCut(state).filter((s) => !only || only.split(",").includes(s));
const judge = typeof a.judge === "string" ? path.resolve(a.judge) : path.join(HERE, "gate.mjs");   // the judge is a separate program; which one is on the ledger by its hash
log("start", { judge: sha(fs.readFileSync(judge)), seed, rounds, only, arms: arms.map((x) => x.label), base: base0, stamp, supply: unread(), tests, moves: sha(fs.readFileSync(path.join(HERE, "MOVES.tsv"))), splits: sha(fs.readFileSync(P.splits)), vault: sha(fs.readFileSync(P.vault)), typed: TYPED });
const child = (file, more) => { const r = spawnSync(process.execPath, [file === "gate.mjs" ? judge : path.join(HERE, file), `--state=${P.state}`, `--priors=${arms.map((x) => `${x.label}=${x.dir}`).join(",")}`, ...(only ? [`--only=${only}`] : []), ...more], { env: process.env, encoding: "utf8", stdio: ["ignore", "pipe", "inherit"], maxBuffer: 1 << 26 }); return { code: r.status, word: String(r.stdout).trim().split("\n").at(-1) }; };
const halt = (why, round) => { fs.mkdirSync(path.dirname(P.halt), { recursive: true }); fs.writeFileSync(P.halt, why + "\n"); log("halt", { round, why }); };
const MOVES = readMoves(), passed = MOVES.filter((m) => !hasMaker(m)).map((m) => m.move); let taken = 0, refused = 0, ran = 0, ended = "the rounds asked for were run";

for (let round = 1; round <= rounds; round++) {
  if (fs.existsSync(P.stop)) { log("stop", { round, why: "the STOP file is there" }); ended = "stopped by the STOP file"; break; }
  if (!nextPart()) { log("stop", { round, why: "the exam supply is spent" }); ended = "the exam supply is spent"; break; }
  const head = git(ROOT, ["rev-parse", branch]), baseDir = exportTree(ROOT, head, path.join(P.exports, head)); ran++;
  // 1. measure
  const runsOf = arms.map((arm, i) => scoreRun({ state, checkout: baseDir, arm, split: "select", only, find: i === 0 }));
  arms.forEach((arm, i) => { for (const r of readTsv(path.join(runsOf[i], "BOARD.tsv")).slice(1)) appendTsv(P.board(arm.label), ["stamp", "generation", "round", "stem", "split", "measure", "right", "of", "per cent"], [stamp, gen, round, r[0], "select", ...r.slice(1)]);
    const t = pooled(runsOf[i]); log("board", { round, arm: arm.label, split: "select", languages: stemsIn(runsOf[i]).length, sentences: t.sentences, pooled: Object.fromEntries(Object.entries(MEASURES).map(([m, [x, y]]) => [m, t[y] ? pct(t[x] / t[y]) : null])), counts: sha(fs.readFileSync(path.join(runsOf[i], "BOARD.tsv"))) }); });
  // 2. find
  const cells = []; for (const stem of stemsIn(runsOf[0])) { const rows = readJson(path.join(runsOf[0], `${stem}.json`)).rows, sum = (k) => rows.reduce((t, r) => t + r[COLS.indexOf(k)], 0), words = sum("words"); if (!words) continue;
    const worth = { cut: sum("lost-cut"), class: sum("given-class") - sum("tie+name"), tie: words - sum("lost-cut") - sum("given-class"), features: sum("lost-features") }; for (const stage of Object.keys(STAGES)) cells.push({ stem, stage, lost: worth[stage], words, share: +(worth[stage] / words).toFixed(6) }); }
  cells.sort((x, y) => y.lost - x.lost || (x.stem < y.stem ? -1 : x.stem > y.stem ? 1 : 0) || (x.stage < y.stage ? -1 : 1));
  // 3. propose
  const tried = new Set(ledgerRead(state).filter((l) => l.kind === "candidate" && l.claim).map((l) => l.claim)), passedCells = []; let pick = null; const unreadMakers = new Set();
  for (const cell of cells) { if (!pick) passedCells.push(cell); const L = listOf(state, cell.stem); for (const m of MOVES.filter((x) => x.stage === cell.stage && hasMaker(x))) { if (m.move === "fill" && !isRead(baseDir, m.maker.replace("node ", ""), m.table)) { unreadMakers.add(m.maker.split(" ")[1]); continue; } const f = path.join(baseDir, m.table), has = fs.existsSync(f) && entryAt(readJson(f), m.where, cell.stem) !== undefined;
      if (m.move === "withdraw" ? !has : has || !L.permitted) continue; const claim = { move: m.move, table: m.table, where: m.where, stem: cell.stem, seed, maker: m.maker }, id = claimId(claim, null, L.fitSet); if (tried.has(id)) continue; pick = { cell, claim, id, L }; break; } if (pick) break; }
  log("fault", { round, rule: "most rows: class = recovered when the trees' classes are handed in; cut = words cut unlike the trees; tie = found and still wrong with classes handed in", cells: cells.slice(0, 8), worthMoreWithNoMoveLeft: pick ? passedCells.slice(0, -1).slice(0, 8).map((c) => `${c.stem}:${c.stage}`) : [], picked: pick ? { stem: pick.cell.stem, stage: pick.cell.stage, lost: pick.cell.lost, words: pick.cell.words } : null, movesWithNoMakerYet: [...new Set(passed)], makersNobodyElseHasRead: [...unreadMakers].sort() });
  if (!pick) { log("candidate", { round, none: "no untried move of the declared space fits any cell" }); ended = "the declared search space is spent"; break; }
  const { claim, id, L } = pick, target = `${claim.stem}:${STAGES[pick.cell.stage]}`, cdir = path.join(P.candidates, id), candDir = path.join(cdir, "cand"), work = path.join(cdir, "work"), made = make({ state, base: baseDir, dir: candDir, claim, work, env, stamp });
  const record = (dir, c, more) => writeJson(path.join(dir, "claim.json"), { ...claimOf(c), id: path.basename(dir), round, generation: gen, stamp, target, base: rel(baseDir), cand: rel(path.join(dir, "cand")), trees: null, ...more });
  record(cdir, claim, { trees: claim.move === "fill" && made.made ? rel(path.join(work, "trees", L.treebank)) : null });
  log("candidate", { round, claim: id, move: claim.move, table: claim.table, stem: claim.stem, target, made: made.made, why: made.why, changed: made.changed, tables: made.made ? sums(candDir).tables.slice(0, 16) : null });
  const tidy = (...dirs) => { for (const d of dirs) for (const x of ["cand", "work", "judge", "leak"]) fs.rmSync(path.join(d, x), { recursive: true, force: true }); };
  if (!made.made) { refused++; tidy(cdir); continue; }
  // 4. judge: the claim, then the round's planted tables at the same bar
  const judged = child("gate.mjs", [`--claim=${id}`, `--base=${baseDir}`, `--cand=${candDir}`, `--target=${target}`, `--tests=${tests}`]); if (judged.code > 1 || judged.code === null) { log("stopped", { round, why: "the judge stopped without a verdict" }); ended = "the judge stopped"; break; }
  const plants = [], plant = (kind, c, more, build) => { const pid = sha(`${id}:${kind}`).slice(0, 16), pdir = path.join(P.candidates, pid), r = build(path.join(pdir, "cand"), path.join(pdir, "work")); record(pdir, c, more(pdir));
    log("candidate", { round, claim: pid, planted: kind, of: id, move: c.move, table: c.table, stem: c.stem, target, made: r.made, why: r.why }); if (!r.made) { tidy(pdir); return; }
    const v = child("gate.mjs", [`--claim=${pid}`, `--base=${baseDir}`, `--cand=${path.join(pdir, "cand")}`, `--target=${target}`, "--tests=none", "--plant"]); plants.push({ kind, pid, code: v.code }); tidy(pdir); };
  const dealt = { move: "dealt", of: claim.move === "fill" ? claim : null, table: claim.table, where: claim.where, stem: claim.stem, seed };
  plant("the entry dealt by seed", dealt, () => ({}), (dir, w) => make({ state, base: baseDir, dir, claim: dealt, work: w, env, stamp }));
  if (claim.move === "fill") { // the leak: the fit folder with invented sentences put into its train file (trees.mjs leakFolder; never a held-out sentence). Built here, on purpose, to see the judge refuse it.
    const leak = leakFolder(path.join(work, "trees", L.treebank), path.join(cdir, "leak", L.treebank), seed);
    plant("sentences from outside the fit part in a named fitting folder", claim, (pdir) => ({ trees: rel(path.join(pdir, "work", "leak", L.treebank)) }), (dir, w) => { fs.mkdirSync(path.join(w, "leak"), { recursive: true }); fs.cpSync(leak, path.join(w, "leak", L.treebank), { recursive: true }); return make({ state, base: baseDir, dir, claim, work: w, trees: path.join(w, "leak", L.treebank), env, stamp }); });
    plant("sentences from outside the fit part hidden behind a clean folder", claim, () => ({ trees: rel(path.join(work, "trees", L.treebank)) }), (dir, w) => make({ state, base: baseDir, dir, claim, work: w, trees: leak, env, stamp })); }
  const fooled = plants.filter((p) => p.code === 0); if (plants.some((p) => p.code > 1 || p.code === null)) { log("stopped", { round, why: "the judge stopped on a planted table" }); ended = "the judge stopped"; tidy(cdir); break; }
  if (fooled.length) { halt(`a planted table was taken: ${fooled.map((p) => `${p.kind} (claim ${p.pid})`).join("; ")}. Nothing of round ${round} was kept.`, round); ended = "halted: a planted table was taken"; tidy(cdir); break; }
  if (judged.code !== 0) { refused++; tidy(cdir); continue; }
  // 5. confirm, once
  const part = nextPart(), confirmed = child("confirm.mjs", [`--claim=${id}`, `--split=${part}`]); if (confirmed.code > 1 || confirmed.code === null) { log("stopped", { round, why: "the confirm reading stopped" }); ended = "the confirm reading stopped"; tidy(cdir); break; }
  if (confirmed.code !== 0) { refused++; tidy(cdir); continue; }
  // 6. take: one commit on the local branch, made without the work tree; one patch
  const index = path.join(cdir, "index"), when = `${stamp}T00:00:00Z`, G = (x, more = {}) => git(ROOT, x, { env: { ...process.env, GIT_INDEX_FILE: index, GIT_AUTHOR_DATE: when, GIT_COMMITTER_DATE: when, ...more } }); G(["read-tree", head]);
  for (const f of made.changed) { const at = path.join(candDir, f); if (fs.existsSync(at)) G(["update-index", "--add", "--cacheinfo", `100644,${G(["hash-object", "-w", at])},${f}`]); else G(["update-index", "--force-remove", f]); }
  const commit = G(["commit-tree", G(["write-tree"]), "-p", head, "-m", `better: ${claim.move} ${claim.table} for ${claim.stem} (claim ${id})\n\nTaken by scripts/improve/better.mjs, generation ${gen}, round ${round}, seed ${seed}. Judged on select (${target}), confirmed once on ${part}.\nThe table was remade by the judge from the fit part; no person and no model chose it.`]);
  git(ROOT, ["update-ref", `refs/heads/${branch}`, commit, head]); fs.rmSync(index, { force: true }); fs.mkdirSync(P.patches, { recursive: true }); const patch = git(ROOT, ["format-patch", "-1", commit, "--stdout"]) + "\n"; fs.writeFileSync(path.join(P.patches, `${id}.patch`), patch);
  taken++; log("take", { round, claim: id, branch, commit, parent: head, changed: made.changed, patch: sha(patch) }); tidy(cdir);
  const lines = ledgerRead(state), lastAudit = lines.map((l) => l.kind).lastIndexOf("audit"), since = lines.slice(lastAudit + 1).filter((l) => l.kind === "take").length - lines.slice(lastAudit + 1).filter((l) => l.kind === "rollback").length;
  if (since >= TYPED.movesBeforeAudit) { halt(`${since} moves taken with no audit: a person audits against the vault before more are taken`, round); ended = "halted: ten moves with no audit"; break; }
}
log("end", { ran, taken, refused, head: git(ROOT, ["rev-parse", branch]), branch, why: ended }); await relayed();
console.log(`generation ${gen}: ${ran} round(s), ${taken} taken, ${refused} refused; ${ended}. Branch ${branch} (local). Ledger: ${P.ledger}`);
process.exit(ended.startsWith("halted") ? 3 : ended.includes("stopped") && !ended.includes("STOP file") ? 2 : 0);   // 3: it halted itself; 2: the judge or the confirm reading stopped without a verdict
