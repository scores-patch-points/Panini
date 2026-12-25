#!/usr/bin/env node
// eval/better/judge.mjs: THE JUDGE OF ONE MOVE, a process of its own. It takes a move whole or refuses it, on select, and says only that to the proposer (scripts/better.mjs): its last line is
// "taken" or "refused", its exit 0 or 1 (anything else: the judge itself failed, and the loop halts). What it counted is written beside, for the ledger and for a person.
// It stands in for the scoreboard's gate where a checkout has none; hand better.mjs --judge=<file> to use another judge with the same contract.
//   node eval/better/judge.mjs --claim=<id> --base=<checkout> --cand=<checkout> --target=<measure|rule> --stems=<the languages the move touches> --priors=<label>=<folder>,... --tries=<n> --work=<folder>
//        [--control=<checkout holding the dealt entry>] [--basescores=<folder of <label>/<stem>.json already read from the base>] [--seed=20261225] [--full] [--tests=touching|all]
// Handed in, no defaults: UD_TREEBANKS, HL_DOOR. The tests, in order; a move is taken only when none objects:
//   0 the candidate differs from the base only in tables/, MANIFEST.json and the reading pin record, and in a table only in the entries of the languages named
//   1 GAIN: the target measure, sentences paired, resampled by seed; the lower bound at 0.01 / tries is above zero, under every priors. Target "rule": the count of tables that break a rule falls instead
//   2 CONTROL: the same entry dealt gains under a quarter of what the move gains (a withdrawal has no entry to deal: a gap, said)
//   3 NOT WORSE: no measure of a touched language is shown worse (1,000 draws, the whole 95% interval below zero)
//   5 UNTOUCHED: two languages drawn by seed read the same bytes under the candidate; with --full, and nothing objecting so far, every other language too
//   6 BOTH PRIORS: every folder handed in; a language whose own prior files are the same bytes in two folders is read once, and the record says so
//   7 TWICE: the candidate's touched languages read twice give the same bytes
//   8 TESTS: of the repo's tests that name the changed table, the pin test and the manifest test, the candidate fails none that the base passes (run only when 0 to 7 pass and --tests is given)
// The 0.01, the 1,000 draws, the quarter and the two drawn languages are typed lines, declared so (rule 13: typed gaps).
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
import { arg, flag, priorsOf, stemsOf, differing, readsApart, readMoves, languagesOf, entryOf, gain, shownWorse, seedOf, rng, shuffle, readerEnv, node, walk } from "./lib.mjs";
const HERE = path.dirname(fileURLToPath(import.meta.url)), SCORE = path.join(HERE, "score.mjs"), MOVES = readMoves(path.join(HERE, "MOVES.tsv"));
const claim = arg("claim"), base = path.resolve(arg("base") ?? ""), cand = path.resolve(arg("cand") ?? ""), control = arg("control") ? path.resolve(arg("control")) : null, target = arg("target"), touched = (arg("stems") ?? "").split(",").filter(Boolean);
const priors = priorsOf(arg("priors")), tries = Math.max(1, +arg("tries", "1")), seed = +arg("seed", "20261225"), work = arg("work"), baseScores = arg("basescores"), full = flag("full"), tests = arg("tests");
if (!claim || !arg("base") || !arg("cand") || !target || !touched.length || !priors.length || !work || !process.env.UD_TREEBANKS || !process.env.HL_DOOR) { console.error("refused to judge: needs --claim --base --cand --target --stems --priors --work, UD_TREEBANKS and HL_DOOR"); process.exit(2); }
const W = path.join(path.resolve(work), claim); fs.rmSync(W, { recursive: true, force: true }); fs.mkdirSync(W, { recursive: true });
const ALL = stemsOf(priors[0].dir), ALLSET = new Set(ALL), apart = priors.map((p, k) => (k ? differing(priors[0].dir, p.dir) : []));
/** under which priors a language is read: the first always; another only where its prior files differ */
const labelsFor = (stem) => priors.filter((_, k) => !k || readsApart(apart[k], stem, ALLSET));
function score(checkout, p, stems, out) { if (!stems.length) return; const r = node([SCORE, `--checkout=${checkout}`, `--priors=${p.dir}`, `--out=${out}`, `--stems=${stems.join(",")}`, `--seed=${seed}`], { env: readerEnv(checkout, p.dir) }); if (r.status !== 0) { console.error(`the scorer failed: ${String(r.stderr).slice(-400)}`); process.exit(3); } }
const bytes = (dir, p, stem) => { const f = path.join(dir, p.label, `${stem}.json`); return fs.existsSync(f) ? fs.readFileSync(f, "utf8") : null; };
/** read `stems` from a checkout under every priors that reads them apart, into <dir>/<label>/ */
const readInto = (checkout, dir, stems) => { for (const p of priors) score(checkout, p, stems.filter((s) => labelsFor(s).includes(p)), path.join(dir, p.label)); };
const why = [], V = { claim, split: "select", target, languages: touched, tries, level: 0.01 / tries, seed };

// 0 where the candidate differs
const MAY = (f) => f.startsWith("tables/") || f === "MANIFEST.json" || f === "eval/reading-baseline/BASELINE.json" || f === "eval/reading-baseline/CHANGES.md";
const changed = differing(base, cand); V.changed = changed; if (!changed.length) why.push("the candidate is the base: nothing to judge");
for (const f of changed) { if (!MAY(f)) { why.push(`${f} changed: a table move changes no code`); continue; } if (!f.startsWith("tables/")) continue;
  const t = MOVES.find((m) => m.table === f); if (!t) { why.push(`${f} changed and the menu does not name it`); continue; }
  const langs = new Set([...languagesOf(base, t), ...languagesOf(cand, t)]), moved = [...langs].filter((s) => JSON.stringify(entryOf(base, t, s)) !== JSON.stringify(entryOf(cand, t, s))), stray = moved.filter((s) => !touched.includes(s)); if (stray.length) why.push(`${f}: entries of ${stray.join(" ")} changed and the move does not name them`); }

// the readings: base (from the board when it holds them), candidate, candidate again, the dealt control; untouched languages drawn by seed
const others = ALL.filter((s) => !touched.includes(s)), drawn = shuffle(others, rng(seedOf(seed, "untouched", claim))).slice(0, 2).sort();
const B = path.join(W, "base"), C = path.join(W, "cand"), C2 = path.join(W, "cand2"), K = path.join(W, "control");
for (const p of priors) { const need = [...touched, ...drawn].filter((s) => labelsFor(s).includes(p)), have = need.filter((s) => baseScores && fs.existsSync(path.join(baseScores, p.label, `${s}.json`))); fs.mkdirSync(path.join(B, p.label), { recursive: true });
  for (const s of have) fs.copyFileSync(path.join(baseScores, p.label, `${s}.json`), path.join(B, p.label, `${s}.json`)); score(base, p, need.filter((s) => !have.includes(s)), path.join(B, p.label)); }
readInto(cand, C, [...touched, ...drawn]); readInto(cand, C2, touched); if (control) readInto(control, K, touched);
V.priors = Object.fromEntries(touched.map((s) => [s, Object.fromEntries(priors.map((p, k) => [p.label, labelsFor(s).includes(p) ? "read" : `same prior files as ${priors[0].label}: read once`]))]));
const rec = (dir, p, s) => { const t = bytes(dir, p, s); return t ? JSON.parse(t) : null; };
/** the paired differences of one measure over the touched languages, under one priors: candidate right minus base right, sentence by sentence */
function paired(dir, p, m) { const d = []; for (const s of touched) { if (!labelsFor(s).includes(p)) continue; const a = rec(B, p, s), b = rec(dir, p, s); if (!a?.rows || !b?.rows || a.ids !== b.ids || a.rows.length !== b.rows.length) { why.push(`${s} under ${p.label}: the two readings are not of the same sentences (${a?.status ?? "no base reading"}; ${b?.status ?? "no reading"})`); continue; } a.rows.forEach((r, i) => d.push(b.rows[i][2 * m] - r[2 * m])); } return d; }
const first = rec(B, priors[0], touched[0]) ?? rec(C, priors[0], touched[0]), MEASURES = first?.measures ?? []; V.measures = MEASURES;
const total = (dir, p, m) => touched.reduce((a, s) => { const r = labelsFor(s).includes(p) ? rec(dir, p, s) : null; return r?.totals ? [a[0] + r.totals[m][0], a[1] + r.totals[m][1]] : a; }, [0, 0]);

// 1 gain, 2 control
if (target === "rule") { const count = (dir) => MOVES.filter((t) => t.breaks && fs.existsSync(path.join(dir, t.table))).length, a = count(base), b = count(cand); V.rule = { base: a, candidate: b }; if (!(b < a)) why.push(`tables that break a rule: ${a} before, ${b} after: the count did not fall`); V.control = "none: a withdrawal adds nothing to deal"; }
else { const m = MEASURES.indexOf(target); if (m < 0) why.push(`no measure named ${target}`); else { V.gain = {}; V.counts = {}; if (control) V.control = {};
    for (const p of priors) { if (!touched.some((s) => labelsFor(s).includes(p))) continue; const d = paired(C, p, m), g = gain(d, V.level, seedOf(seed, "gain", claim, p.label)); V.gain[p.label] = g; V.counts[p.label] = { base: total(B, p, m), candidate: total(C, p, m) }; V.draws = g.draws;
      if (!(g.lower > 0)) why.push(`${target} under ${p.label}: gain ${g.point} rows, lower bound ${g.lower} at ${V.level.toExponential(2)}: not shown`);
      if (control) { const dc = paired(K, p, m), gc = gain(dc, V.level, seedOf(seed, "control", claim, p.label)); V.control[p.label] = { point: gc.point, lower: gc.lower, aloneWouldPass: gc.lower > 0, counts: total(K, p, m) }; if (g.point > 0 && !(gc.point < g.point / 4)) why.push(`${target} under ${p.label}: the dealt entry gains ${gc.point} rows, a quarter or more of ${g.point}`); } }
    if (!control) V.control = "none handed in"; } }

// 3 not worse, on every measure
V.worse = []; for (const p of priors) { if (!touched.some((s) => labelsFor(s).includes(p))) continue; MEASURES.forEach((name, m) => { const d = paired(C, p, m); if (shownWorse(d, seedOf(seed, "worse", claim, p.label, name))) { V.worse.push({ measure: name, priors: p.label, rows: d.reduce((a, b) => a + b, 0) }); why.push(`${name} under ${p.label}: shown worse`); } }); }
// 5 untouched, 7 twice
const differs = (x, y, stems) => stems.flatMap((s) => labelsFor(s).filter((p) => bytes(x, p, s) === null || bytes(x, p, s) !== bytes(y, p, s)).map((p) => `${s}/${p.label}`));
V.untouched = { languages: drawn, differ: differs(B, C, drawn) }; if (V.untouched.differ.length) why.push(`untouched languages read differently: ${V.untouched.differ.join(" ")}`);
V.twice = differs(C, C2, touched); if (V.twice.length) why.push(`not the same bytes twice: ${V.twice.join(" ")}`); V.twice = !V.twice.length;

// 5 again, --full: every other language, read only for a move nothing objects to so far
if (full && !why.length) { const rest = others.filter((s) => !drawn.includes(s)); for (const p of priors) { const need = rest.filter((s) => labelsFor(s).includes(p)), have = need.filter((s) => baseScores && fs.existsSync(path.join(baseScores, p.label, `${s}.json`))); for (const s of have) fs.copyFileSync(path.join(baseScores, p.label, `${s}.json`), path.join(B, p.label, `${s}.json`)); score(base, p, need.filter((s) => !have.includes(s)), path.join(B, p.label)); }
  readInto(cand, C, rest); const d = differs(B, C, rest); V.untouched.every = { languages: rest.length, differ: d }; if (d.length) why.push(`untouched languages read differently: ${d.join(" ")}`); }
else if (full) V.untouched.every = "not read: the move was already refused";
// 8 tests: only for a move nothing else objects to
if (tests && !why.length) { const names = changed.filter((f) => f.startsWith("tables/")).map((f) => path.basename(f).split(".")[0]), files = walk(cand).filter((f) => f.endsWith(".test.mjs") && (tests === "all" || f === "reader/tests/reading-baseline.test.mjs" || path.basename(f).includes("manifest") || names.some((n) => fs.readFileSync(path.join(cand, f), "utf8").includes(n)))).filter((f) => fs.existsSync(path.join(base, f)));
  const run = (checkout, p) => { const r = node(["--test", "--test-reporter=tap", ...files], { cwd: checkout, env: readerEnv(checkout, p.dir) }), out = String(r.stdout).split("\n"), failed = out.filter((l) => l.trim().startsWith("not ok ") && !l.includes("# SKIP") && !l.includes("# TODO")).map((l) => l.trim().split(" - ").slice(1).join(" - ")).sort(), n = (k) => +(out.find((l) => l.startsWith(`# ${k} `)) ?? "").split(" ")[2] || 0; return { pass: n("pass"), fail: n("fail"), skipped: n("skipped"), failed }; };
  V.tests = { files: files.length }; for (const p of priors) { const a = run(base, p), b = run(cand, p); V.tests[p.label] = { base: { pass: a.pass, fail: a.fail, skipped: a.skipped }, candidate: { pass: b.pass, fail: b.fail, skipped: b.skipped }, failing: b.failed }; const fresh = b.failed.filter((x) => !a.failed.includes(x)); if (fresh.length) why.push(`tests under ${p.label}: the candidate fails what the base passes: ${fresh.join("; ")}`); } }
else V.tests = tests ? "not run: the move was already refused" : "not run: not asked";

V.why = why; V.verdict = why.length ? "refused" : "taken"; fs.writeFileSync(path.join(W, "verdict.json"), JSON.stringify(V) + "\n"); console.log(V.verdict); process.exit(why.length ? 1 : 0);
