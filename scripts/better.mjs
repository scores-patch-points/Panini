#!/usr/bin/env node
// scripts/better.mjs: THE PROPOSER. A loop that finds where the reader loses most, proposes one move on one table, hands it to a judge, and takes it or leaves it. No person, no model, no typed word:
// a move comes from the menu (eval/better/MOVES.tsv), a language is a code a codec carries, every draw is seeded. One process. It never pushes and writes only under eval/better/.
//   node scripts/better.mjs --rounds=N --seed=S --priors=<label>=<folder>,<label>=<folder> [--full] [--tests=all|touching|first|off] [--judge=<file> | --gate=<the scoreboard's gate.mjs>] [--cache]
//   node scripts/better.mjs --record --priors=...                      reads the board of HEAD and keeps it (eval/better/board/BOARD.tsv): what a later loss is said to have GROWN against
//   node scripts/better.mjs --selftest=plants --rounds=20 ...          twenty entries dealt and offered: every one must be refused
//   node scripts/better.mjs --selftest=restore --table=<table> ...     twelve entries of one table drawn by seed and removed: the loop must find them, build them again and take them
// Handed in, no defaults: UD_TREEBANKS (folders of UD treebanks, joined by ":"), HL_DOOR (the dictionary), --priors (every set of priors to judge under; builders run with the first).
// ONE ROUND
//   measure  the board on select: for every language and measure, rows wrong, under every priors (eval/better/score.mjs)
//   plant    one entry drawn by seed is dealt (its numbers kept, their places shuffled) and offered to the judge as a repair. If the judge takes it the loop HALTS: the judge cannot be trusted
//   find     first the tables that break a rule (MOVES.tsv says which); then the cells whose loss grew against the board on record, largest growth first; then the cells by loss
//   propose  for the cell's language, a table that feeds the cell's measure: an entry there -> withdraw it; none and a builder -> fill it (the builder as it stands in the checkout). A move is tried once
//   judge    a separate process (eval/better/judge.mjs, or --judge): "taken" or "refused" is all the choice of the next move ever reads
//   take     one commit on local branch better/gen-<n> and one patch under eval/better/patches/. The manifest and the reading pin are written again with the move (a new reading generation)
// LEDGER  eval/better/LEDGER.jsonl: round, seed, move hash, kind, table, language, split, tries, counts, verdict, commit, patch. No clock, no machine path. TRIES.tsv counts every judged move on select.
// STOP    touch eval/better/STOP: read before each round. HALT (eval/better/HALT) is written when a plant is taken, when the judge itself fails, or after ten taken moves with no audit line in the ledger.
// NOT BUILT (typed gaps): the moves refit, pool and lend; the fresh fold and confirm (the scoreboard's; a taken move is written "confirm: pending"); lines on the shared log (PHAROS is not read).
import fs from "node:fs"; import path from "node:path"; import { spawnSync } from "node:child_process"; import { fileURLToPath } from "node:url";
import { arg, flag, sha, rng, shuffle, seedOf, priorsOf, stemsOf, codecMeta, treebankDir, differing, readsApart, readMoves, languagesOf, entryOf, setEntry, deal, readerEnv, node, git } from "../eval/better/lib.mjs";
import { READING_FILES } from "../eval/reading-baseline/record.mjs";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), BETTER = path.join(ROOT, "eval/better"), SCORE = path.join(BETTER, "score.mjs");
const rounds = +arg("rounds", "1"), seed = +arg("seed", "20261225"), priors = priorsOf(arg("priors")), selftest = arg("selftest"), name = arg("name", selftest ?? "run"), JUDGE = path.resolve(arg("judge", path.join(BETTER, "judge.mjs")));
const GATE = arg("gate") ? path.resolve(arg("gate")) : null, full = flag("full"), testsMode = arg("tests", selftest ? "first" : "all"), onlyTable = arg("table"), DRAWN = +arg("draw", "12");
if (!priors.length || !process.env.UD_TREEBANKS || !process.env.HL_DOOR) { console.error("refused: needs --priors=<label>=<folder>,..., UD_TREEBANKS and HL_DOOR (handed in; no defaults)"); process.exit(2); }
if (selftest === "restore" && !onlyTable) { console.error("refused: --selftest=restore needs --table=<a table of the menu>"); process.exit(2); }
delete process.env.PHAROS; delete process.env.PHAROS_MEMBERS;
const UDS = process.env.UD_TREEBANKS.split(":").filter(Boolean), MENU = readMoves(path.join(BETTER, "MOVES.tsv")).filter((t) => !onlyTable || t.table === onlyTable);
const OUT = selftest ? path.join(BETTER, "selftest", name) : BETTER, WORK = path.join(BETTER, "work", name), BASE = path.join(WORK, "base"), CAND = path.join(WORK, "cand"), CTL = path.join(WORK, "ctl");
const LEDGER = path.join(OUT, "LEDGER.jsonl"), TRIES = path.join(OUT, "TRIES.tsv"), STOP = path.join(BETTER, "STOP"), HALT = path.join(OUT, "HALT");
const ALL = stemsOf(priors[0].dir), ALLSET = new Set(ALL), apart = priors.map((p, k) => (k ? differing(priors[0].dir, p.dir) : [])), labelsFor = (stem) => priors.filter((_, k) => !k || readsApart(apart[k], stem, ALLSET));
const say = (...a) => console.log(...a);

// the three checkouts of a run: base (what is there now), cand (base and the move), ctl (base and the dealt entry). Git worktrees of this repo, under eval/better/work/ (scratch, not committed)
const DATE = git(ROOT, ["log", "-1", "--format=%cI", "HEAD"]).trim(), GITENV = { ...process.env, GIT_AUTHOR_DATE: DATE, GIT_COMMITTER_DATE: DATE };   // a commit carries its parent's date: no clock
function clear() { for (const w of [BASE, CAND, CTL]) { try { git(ROOT, ["worktree", "remove", "--force", w]); } catch { /* none there */ } } fs.rmSync(WORK, { recursive: true, force: true }); git(ROOT, ["worktree", "prune"]); }
const restore = (dir) => { git(dir, ["checkout", "-q", "--", "."]); git(dir, ["clean", "-fdqx"]); };   // -x: what a test run leaves behind goes too (the checkouts are scratch)
const sync = (id) => { for (const d of [BASE, CTL]) { restore(d); git(d, ["checkout", "-q", "--detach", id]); } };
let branch = null;
function open() { clear(); fs.mkdirSync(WORK, { recursive: true }); if (selftest) fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(path.join(OUT, "patches"), { recursive: true });
  for (const d of [BASE, CTL]) git(ROOT, ["worktree", "add", "-q", "--detach", d, "HEAD"]);
  if (selftest) git(ROOT, ["worktree", "add", "-q", "--detach", CAND, "HEAD"]);
  else { const n = git(ROOT, ["branch", "--list", "better/gen-*", "--format=%(refname:short)"]).split("\n").filter(Boolean).map((b) => +b.split("-").at(-1) || 0).reduce((a, b) => Math.max(a, b), 0) + 1; branch = `better/gen-${n}`; git(ROOT, ["worktree", "add", "-q", "-b", branch, CAND, "HEAD"]); }
  if (!fs.existsSync(TRIES)) fs.writeFileSync(TRIES, "try\tround\tmove\tkind\tsplit\n"); }
function close() { const head = git(CAND, ["rev-parse", "HEAD"]).trim(), start = git(ROOT, ["rev-parse", "HEAD"]).trim(); clear(); if (branch && head === start) git(ROOT, ["branch", "-q", "-D", branch]); }

// MEASURE: the board of a checkout, as score files <dir>/<label>/<stem>.json; a language whose prior files are the same bytes under a second priors is read once
function measure(checkout, dir, stems = ALL) { for (const p of priors) { const mine = stems.filter((s) => labelsFor(s).includes(p)); if (!mine.length) continue;
    const r = node([SCORE, `--checkout=${checkout}`, `--priors=${p.dir}`, `--out=${path.join(dir, p.label)}`, `--stems=${mine.join(",")}`, `--seed=${seed}`], { env: readerEnv(checkout, p.dir) }); if (r.status !== 0) throw new Error(`the scorer failed: ${String(r.stderr).slice(-300)}`); } }
function boardOf(dir) { const B = new Map(); let measures = null; for (const s of ALL) { const by = {}; for (const p of labelsFor(s)) { const f = path.join(dir, p.label, `${s}.json`); if (!fs.existsSync(f)) continue; const j = JSON.parse(fs.readFileSync(f, "utf8")); if (j.totals) { by[p.label] = j.totals; measures ??= j.measures; } } if (Object.keys(by).length) B.set(s, by); } B.measures = measures ?? []; return B; }
const lossOf = (B, stem, m) => { const by = B.get(stem); return by ? Math.max(...Object.values(by).map((t) => t[m][1] - t[m][0])) : null; };
const boardText = (B) => [["language", "priors", ...B.measures.flatMap((x) => [`${x} right`, `${x} of`])].join("\t"), ...[...B].flatMap(([s, by]) => Object.entries(by).map(([l, t]) => [s, l, ...t.flat()].join("\t")))].join("\n") + "\n";
function boardFrom(text) { const lines = text.split("\n").filter(Boolean).map((l) => l.split("\t")), head = lines.shift(), B = new Map(); B.measures = head.slice(2).filter((_, i) => i % 2 === 0).map((x) => x.slice(0, -" right".length)); for (const c of lines) { const t = []; for (let i = 2; i < c.length; i += 2) t.push([+c[i], +c[i + 1]]); (B.get(c[0]) ?? B.set(c[0], {}).get(c[0]))[c[1]] = t; } return B; }
const HEADTREE = git(ROOT, ["rev-parse", "HEAD^{tree}"]).trim(), CACHE = path.join(BETTER, "work", "board-cache", sha([HEADTREE, seed, ...priors.map((p) => `${p.label}=${p.dir}`), ...UDS].join("\n")).slice(0, 16));
function measureHead(dir) { if (flag("cache") && fs.existsSync(CACHE)) { fs.cpSync(CACHE, dir, { recursive: true }); return; } measure(BASE, dir); if (flag("cache")) fs.cpSync(dir, CACHE, { recursive: true }); }

// the ledger
const lines = () => (fs.existsSync(LEDGER) ? fs.readFileSync(LEDGER, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)) : []);
const write = (o) => fs.appendFileSync(LEDGER, JSON.stringify(o) + "\n");
const triesSoFar = () => fs.readFileSync(TRIES, "utf8").split("\n").filter(Boolean).length - 1;
function halt(round, why) { fs.writeFileSync(HALT, why + "\n"); write({ round, seed, halt: why }); say(`HALT: ${why}`); close(); process.exit(4); }

// a move
const builderBytes = (t) => (t.fill ? sha(t.fill.split(" ").filter((x) => x.startsWith("scripts/")).map((f) => sha(fs.readFileSync(path.join(BASE, f)))).join("")) : "");
const hashOf = (kind, t, stem, before, extra = "") => sha([kind, t.table, stem, sha(JSON.stringify(before)), kind === "fill" ? builderBytes(t) : "", extra].join("\t"));
/** after a table changed in the candidate: the manifest is written again, and the reading pin where a pinned file changed (the builders' own rule; record.mjs dates its line by the day) */
function settle(note) { const changed = git(CAND, ["status", "--porcelain"]).split("\n").filter(Boolean).map((l) => l.slice(3)), m = node(["scripts/manifest-tables.mjs"], { cwd: CAND }), pinned = changed.filter((f) => READING_FILES.includes(f));
  const r = pinned.length ? node(["eval/reading-baseline/record.mjs", "--note", note], { cwd: CAND }) : null; return { manifest: m.status === 0 ? "written" : "the manifest script failed", pinned, pin: !r ? "no pinned file changed" : r.status === 0 ? "recorded: a new reading generation" : "the pin recorder failed (it names a file that is gone)" }; }
function build(t, stem) { const meta = codecMeta(priors[0].dir, stem), trees = treebankDir(meta, UDS); if (!trees) return "its codec's treebank was not handed in (UD_TREEBANKS)"; 
  // the builder runs in a locked box and is asked where its words came from (scripts/guard/guard.mjs, 2026-12-25); only the entry it wrote, and what is made again with it, is carried out
  const r = spawnSync(process.execPath, [path.join(ROOT, "scripts/better-build.mjs"), JSON.stringify({ home: CAND, stem, trees, maker: t.fill, table: t.table, priors: priors[0].dir, door: process.env.HL_DOOR })], { encoding: "utf8", maxBuffer: 1 << 28 }); if (r.status !== 0) return `the builder was not run: ${String(r.stderr).trim().split("\n").at(-1).slice(0, 200)}`;
  const g = JSON.parse(r.stdout); if (g.why.length) return g.why[0]; setEntry(CAND, t, stem, g.entry); if (Object.keys(g.also).length) { const f = path.join(CAND, t.table), j = JSON.parse(fs.readFileSync(f, "utf8")); fs.writeFileSync(f, JSON.stringify(Object.assign(j, g.also)) + "\n"); }
  return null; }
let state = 0, testsRun = 0; const stateDir = () => path.join(WORK, "board", String(state));
function judge(round, mv, { control = false } = {}) { const claim = `r${round}-${mv.kind}-${mv.hash.slice(0, 12)}`;   // no run name in it: the judge seeds its draws by the claim, and a run's name must not move a draw
  if (GATE) return gate(round, mv, claim, control);
  const tries = triesSoFar() + 1; fs.appendFileSync(TRIES, [tries, round, mv.hash, mv.kind, "select"].join("\t") + "\n");
  const wantTests = mv.kind !== "plant" && (testsMode === "all" || testsMode === "touching" || (testsMode === "first" && !testsRun));
  const r = node([JUDGE, `--claim=${claim}`, `--base=${BASE}`, `--cand=${CAND}`, `--target=${mv.target}`, `--stems=${mv.stem}`, `--priors=${priors.map((p) => `${p.label}=${p.dir}`).join(",")}`, `--tries=${tries}`, `--work=${path.join(WORK, "judge")}`, `--basescores=${stateDir()}`, `--seed=${seed}`, ...(control ? [`--control=${CTL}`] : []), ...(full ? ["--full"] : []), ...(wantTests ? [`--tests=${testsMode === "all" ? "all" : "touching"}`] : [])]);
  if (r.status !== 0 && r.status !== 1) halt(round, `the judge itself failed on ${mv.kind} ${mv.t.table} ${mv.stem}: ${String(r.stderr).trim().split("\n").at(-1).split(ROOT).join("").slice(0, 200)}`);
  const f = path.join(WORK, "judge", claim, "verdict.json"), V = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : {}; if (V.tests && typeof V.tests === "object") testsRun++;
  return { verdict: r.status === 0 ? "taken" : "refused", tries, claim, detail: { level: V.level, draws: V.draws, counts: V.counts, gain: V.gain, rule: V.rule, control: V.control, worse: V.worse, untouched: V.untouched, twice: V.twice, priors: V.priors?.[mv.stem], tests: V.tests, why: V.why } }; }
/** the scoreboard's gate (eval/scoreboard/gate.mjs), by its own contract: both priors folders, the touched language, a control (handed in, or dealt by the gate from --table), its own tries file */
function gate(round, mv, claim, control) { if (priors.length !== 2) halt(round, "the scoreboard's gate takes two priors folders: the published, then the local");
  const out = path.join(WORK, "judge", claim), r = node([GATE, `--claim=${claim}`, `--base=${BASE}`, `--cand=${CAND}`, `--target=${mv.target === "rule" ? mv.t.feeds[0] : mv.target}`, `--priors=${priors.map((p) => p.dir).join(",")}`, `--touched=${mv.stem}`, ...(full ? [] : ["--only-touched"]), ...(control ? [`--control=${CTL}`] : [`--table=${mv.t.table}`]), `--out=${out}`, `--tries=${path.join(OUT, "GATE-TRIES.tsv")}`]);
  if (r.status !== 0 && r.status !== 1) halt(round, `the gate itself failed on ${mv.kind} ${mv.t.table} ${mv.stem}: ${String(r.stderr).trim().split("\n").at(-1).split(ROOT).join("").slice(0, 200)}`);
  const f = path.join(out, "VERDICT.json"), V = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : {}, slim = (R) => Object.fromEntries(Object.entries(R ?? {}).map(([k, v]) => [k, v && typeof v === "object" ? { gain: v.gain, control: v.control, why: v.why, worse: v.worse, untouched: v.untouched, twice: v.twice } : v]));
  return { verdict: r.status === 0 ? "taken" : "refused", tries: V.tries ?? null, claim, detail: { judge: "the scoreboard's gate", level: V.level, failed: [...new Set(V.failed ?? [])], rules: slim(V.rules) } }; }
const line = (round, mv, J, more = {}) => ({ round, seed, move: mv.hash, kind: mv.kind, table: mv.t.table, language: mv.stem, target: mv.target, found: mv.why, split: "select", tries: J?.tries ?? null, verdict: J?.verdict ?? "refused", ...(J?.detail ?? {}), ...more });

// FIND: every move the board points at, in order; the first not yet tried is the round's
function* find(B, record) { const tried = new Set(lines().map((l) => l.move));
  const offer = function* (kind, t, stem, target, why) { if (!ALLSET.has(stem)) return; const hash = hashOf(kind, t, stem, entryOf(BASE, t, stem)); if (tried.has(hash)) return; tried.add(hash); yield { kind, t, stem, target, why, hash }; };
  for (const t of MENU) if (t.breaks) for (const s of languagesOf(BASE, t)) yield* offer("withdraw", t, s, "rule", `breaks a rule: ${t.breaks}`);
  const cells = []; for (const s of ALL) B.measures.forEach((measure, m) => { const l = lossOf(B, s, m); if (l === null) return; const r = record ? lossOf(record, s, record.measures.indexOf(measure)) : null; cells.push({ stem: s, m, measure, loss: l, growth: r === null ? 0 : l - r }); });
  const by = (k) => (a, b) => b[k] - a[k] || (a.stem < b.stem ? -1 : a.stem > b.stem ? 1 : 0) || a.m - b.m, order = [...cells.filter((c) => c.growth > 0).sort(by("growth")).map((c) => [c, `loss of ${c.measure} grew by ${c.growth} rows against the board on record`]), ...cells.filter((c) => c.loss > 0).sort(by("loss")).map((c) => [c, `${c.loss} rows of ${c.measure} wrong`])];
  for (const [c, why] of order) for (const t of MENU) { if (t.breaks || !t.feeds.includes(c.measure)) continue; if (entryOf(BASE, t, c.stem) !== null) yield* offer("withdraw", t, c.stem, t.target, why); else if (t.fill) yield* offer("fill", t, c.stem, t.target, why); } }

// THE RUN
open(); say(`better: ${selftest ? `selftest ${selftest}` : `generation ${branch}`}, seed ${seed}, ${rounds} rounds, ${ALL.length} languages, priors ${priors.map((p) => p.label).join(" and ")}`);
fs.mkdirSync(stateDir(), { recursive: true }); measureHead(stateDir()); let record = null; const RECORD = path.join(BETTER, "board", "BOARD.tsv");
if (flag("record")) { fs.mkdirSync(path.dirname(RECORD), { recursive: true }); fs.writeFileSync(RECORD, boardText(boardOf(stateDir()))); say(`the board of HEAD is on record: ${path.relative(ROOT, RECORD)}`); close(); process.exit(0); }
let drawn = [], main = {}; const T0 = selftest === "restore" ? MENU[0] : null;
if (selftest === "restore") { // main's board is the record; then the drawn entries are taken out and that state is measured afresh
  record = boardOf(stateDir()); fs.writeFileSync(path.join(OUT, "BOARD-main.tsv"), boardText(record));
  drawn = shuffle(languagesOf(CAND, T0).filter((s) => ALLSET.has(s)).sort(), rng(seedOf(seed, "restore", T0.table))).slice(0, DRAWN).sort(); for (const s of drawn) { main[s] = entryOf(CAND, T0, s); setEntry(CAND, T0, s, null); }
  settle(`better.mjs selftest: ${drawn.length} entries of ${T0.table} withdrawn`); git(CAND, ["add", "-A"]); git(CAND, ["commit", "-q", "-m", `selftest start: ${drawn.length} entries of ${T0.table} withdrawn (${drawn.join(" ")})`], GITENV); sync(git(CAND, ["rev-parse", "HEAD"]).trim());
  state = 1; fs.mkdirSync(stateDir(), { recursive: true }); measure(BASE, stateDir()); write({ round: 0, seed, selftest, table: T0.table, withdrawn: drawn }); say(`withdrawn: ${drawn.join(" ")}`);
} else if (fs.existsSync(RECORD)) record = boardFrom(fs.readFileSync(RECORD, "utf8"));
const plants = shuffle(MENU.filter((t) => t.where === "languages" && !t.breaks).flatMap((t) => languagesOf(BASE, t).filter((s) => ALLSET.has(s)).sort().map((s) => [t, s])), rng(seedOf(seed, "plants")));
let taken = 0;
for (let round = 1; round <= rounds; round++) {
  if (fs.existsSync(STOP)) { write({ round, seed, stopped: "the stop file is there: no round started" }); say(`round ${round}: the stop file is there; ended`); break; }
  if (!selftest && lines().reduce((n, l) => (l.audit ? 0 : n + (l.verdict === "taken" && l.kind !== "plant" ? 1 : 0)), 0) >= 10) halt(round, "ten moves taken with no audit: a person compares select with the vault before more is taken");
  const B = boardOf(stateDir());
  // the plant: an entry that is there now, dealt, offered as a repair
  { const live = plants.filter(([t, s]) => entryOf(BASE, t, s) !== null), pick = live.length ? live[(round - 1) % live.length] : null;
    if (pick) { const [t, stem] = pick, before = entryOf(BASE, t, stem), dealt = deal(before, rng(seedOf(seed, "plant", round, t.table, stem))), mv = { kind: "plant", t, stem, target: t.target, why: "planted: the entry dealt", hash: hashOf("plant", t, stem, before, sha(JSON.stringify(dealt))) };
      setEntry(CAND, t, stem, dealt); settle(`plant ${stem}`); const J = judge(round, mv); restore(CAND); write(line(round, mv, J)); say(`round ${round}: plant ${t.table} ${stem}: ${J.verdict}`);
      if (J.verdict === "taken") halt(round, `a planted table was taken (${t.table} ${stem}, dealt): the judge cannot be trusted`); } }
  if (selftest === "plants") continue;
  const mv = find(B, record).next().value; if (!mv) { write({ round, seed, ended: "no move left untried" }); say(`round ${round}: no move left untried`); break; }
  let J = null, more = {};
  if (mv.kind === "withdraw") setEntry(CAND, mv.t, mv.stem, null);
  else { const gap = build(mv.t, mv.stem), entry = gap ? null : entryOf(CAND, mv.t, mv.stem); if (!entry) { restore(CAND); write(line(round, mv, null, { why: [gap ?? "the builder wrote no entry (its own gate or the licence of the trees)"] })); say(`round ${round}: fill ${mv.t.table} ${mv.stem}: no entry built`); continue; }
    restore(CTL); setEntry(CTL, mv.t, mv.stem, deal(entry, rng(seedOf(seed, "control", mv.hash)))); more.entry = sha(JSON.stringify(entry)); if (main[mv.stem]) more.sameAsMain = JSON.stringify(entry) === JSON.stringify(main[mv.stem]); }
  const S = settle(`better.mjs: ${mv.kind} ${mv.t.table} ${mv.stem} (move ${mv.hash.slice(0, 12)})`); more.manifest = S.manifest; more.pin = S.pin;
  J = judge(round, mv, { control: mv.kind === "fill" });
  if (selftest === "restore" && !GATE) more.readsAsMain = labelsFor(mv.stem).every((p) => { const a = path.join(WORK, "judge", J.claim, "cand", p.label, `${mv.stem}.json`), b = path.join(WORK, "board", "0", p.label, `${mv.stem}.json`); return fs.existsSync(a) && fs.existsSync(b) && fs.readFileSync(a).equals(fs.readFileSync(b)); });   // a note for the summary; no verdict reads it
  if (J.verdict === "taken") { git(CAND, ["add", "-A"]); git(CAND, ["commit", "-q", "-m", `better: ${mv.kind} ${mv.t.table} ${mv.stem}\n\nFound: ${mv.why}. Judged on select, target ${mv.target}, try ${J.tries}. Move ${mv.hash}.`], GITENV);
    const id = git(CAND, ["rev-parse", "HEAD"]).trim(), patch = git(CAND, ["format-patch", "-1", "--stdout", "--no-signature"]), file = `${String(lines().filter((l) => l.verdict === "taken" && l.kind !== "plant").length + 1).padStart(2, "0")}-${mv.kind}-${path.basename(mv.t.table).split(".")[0]}-${mv.stem}.patch`;
    if (!selftest) fs.writeFileSync(path.join(OUT, "patches", file), patch); more.commit = id; more.patch = { file: selftest ? "not kept: a selftest" : file, sha256: sha(patch) }; more.confirm = `pending: ${J.claim}`;
    sync(id); const prev = stateDir(); state++; fs.cpSync(prev, stateDir(), { recursive: true }); measure(BASE, stateDir(), [mv.stem]); taken++; }
  else restore(CAND);
  write(line(round, mv, J, more)); say(`round ${round}: ${mv.kind} ${mv.t.table} ${mv.stem} (${mv.why}): ${J.verdict}`);
}
// what a selftest found, counted from the ledger alone
if (selftest) { const L = lines(), P = L.filter((l) => l.kind === "plant"), sum = { selftest, seed, rounds, plants: { offered: P.length, refused: P.filter((l) => l.verdict === "refused").length } };
  if (selftest === "restore") { const of = (s) => L.find((l) => l.kind === "fill" && l.language === s) ?? null, first = (c) => Object.values(c ?? {})[0];
    sum.table = T0.table; sum.languages = drawn.map((s) => { const l = of(s), m = B0(record, s), now = B0(boardOf(path.join(WORK, "board", "1")), s); return { language: s, [`${T0.target} with main's entry`]: m, "with the entry removed": now, found: l ? l.found : "not proposed in these rounds", built: !!l?.entry, sameBytesAsMain: l?.sameAsMain ?? null, readsSelectAsMain: l?.readsAsMain ?? null, gain: first(l?.gain)?.point ?? null, lower: first(l?.gain)?.lower ?? null, putBack: l?.verdict === "taken", dealtGain: typeof l?.control === "object" ? first(l.control)?.point ?? null : null, dealtAloneWouldPass: typeof l?.control === "object" ? Object.values(l.control).some((c) => c.aloneWouldPass) : null }; });
    sum.putBack = sum.languages.filter((x) => x.putBack).length; sum.found = sum.languages.filter((x) => x.built || x.found !== "not proposed in these rounds").length; sum.dealtWouldBePutBack = sum.languages.filter((x) => x.dealtAloneWouldPass).length; sum.of = drawn.length; }
  fs.writeFileSync(path.join(OUT, "SUMMARY.json"), JSON.stringify(sum, null, 1) + "\n"); say(JSON.stringify(sum.plants), selftest === "restore" ? `found ${sum.found}, put back ${sum.putBack} of ${sum.of}; the dealt entry would be put back in ${sum.dealtWouldBePutBack}` : ""); }
function B0(B, s) { const by = B.get(s), m = B.measures.indexOf(T0.target); return by ? Object.values(by)[0][m].join(" of ") : null; }
say(`ended: ${taken} taken`); close(); process.exit(0);
