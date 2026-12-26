#!/usr/bin/env node
// gate.mjs: THE GATE (2026-12-25). It takes a change whole or refuses it, on the select sentences, against a base, under both sets of priors. A separate process from whatever proposes.
//   node eval/scoreboard/gate.mjs --claim=<id> --base=<checkout> --cand=<checkout> --target=<measure> --priors=<published dir>,<local dir>
//        [--table=tables/x.json]        the gate deals the controls itself: the candidate with this table's entries dealt by seed (deal.mjs), nine times (--deals=N for another number)
//        [--control=<checkout>]         or one dealt control handed in as a checkout
//        [--recipe=<steps>]             with --table and --touched: the makers that build one language's entry, joined by " && " ("node scripts/build-x.mjs {stem} {trees} {out}"), run in the locked box of
//                                       scripts/guard/ for each touched language on its own treebank (UD_TREEBANKS), the test file left out. No shell reads it. --recipe=none: judge the statistics alone
//        [--touched=aaa,bbb]            the languages the claim touches; every other language must read the same bytes as the base
//        [--only-touched]               score only the touched languages (the untouched are then not checked, and the verdict says so)
//        [--base-scored=<dir>,<dir>]    the base already scored on this split by this scorer, one folder for each priors, in the same order
//        [--tests=<files>]              run these test files in both checkouts: the candidate may fail only what the base fails
//        [--verdicts=<tsv>]             lines that excuse a cell shown worse: claim, language, measure, who judged, why the new reading is more accurate (the plan's way out; a person's or a judge's)
//        [--worse=family]               hold the 95% for the whole family of cells, not for each (see 'worse' below); the default is each
//        [--reuse]                      a run already scored in --out is not read again
//        [--out=<dir>] [--tries=<file>] [--split=select]
// THE RULES, all of which must hold under both priors (the first that fails is named first; they are looked at in this order, but for control, which is looked at last):
//   rules    the counter of rule breaches (rules.mjs) is not up in any file. Checked first; nothing is scored for a candidate that fails it.
//   recipe   a table is taken only with the recipe that gives it: the touched languages' entries are taken out of a copy of the candidate, the recipe is run there, and the entries must come
//            back the same, character for character. Checked second; nothing is scored for a table that fails it. A table offered with no recipe is refused. (2026-12-25: a table of dealt
//            numbers read one language's select sentences better than no table, by luck, and no measure of accuracy could refuse it. Where a table came from can.)
//   guard    the maker is one somebody has read (scripts/guard/MAKERS.tsv), ran in a box with no other file in reach, wrote only what the table's stated shape holds, gives the same counts under made-up
//            words and in another order, counts about what the halves of its trees give, and writes nothing from empty trees. Looked at with the recipe; nothing is scored for a table that fails it. (2026-12-25: a maker that read the exam passed this gate's rule of the
//            same bytes twice, for it read the exam twice.)
//   twice    the candidate scored twice gives the same bytes
//   untouched  a language the claim does not touch reads the same bytes as the base
//   gain     the target measure, pooled over the touched languages: the lower bound of its gain is above zero at 0.01 divided by the tries on this split so far (TRIES.tsv; this one counted).
//            Sentences are paired with the base and drawn again by seed, 1,000 draws for each try so far (20,000 at most; past 200 tries the bound is the lowest draw).
//   control  every dealt control's gain is under a quarter of the candidate's. Nine deals, not one: one deal is one draw from a wide spread, and the first planted run (2026-12-25) took a
//            dealt table that its single control did not catch. Each control is read once, on the touched languages, without the second reading, and only for a candidate that
//            every other rule has let through.
//   worse    no language, and not the pool, is shown worse on any of the eleven measures (the whole 95% interval of the paired difference below zero, 1,000 draws).
//            With about 600 cells each held to 95%, chance alone shows some worse: on 2026-12-25 main's own word-sorts table was refused for 3 of 524. --worse=family draws a cell first shown
//            worse again 200,000 times and counts it only if its interval at 1 less 0.05 divided by the number of cells is still below zero. A cell named in --verdicts is excused.
//   same     'reads the same without mark and capitals' is not lower, pooled
//   tests    (when asked) the candidate fails no test the base passes
// The typed lines (0.01, a quarter, nine deals, 95%, 1,000) are the plan's of 2026-12-25, declared so: they are not measured against a null.
// Exit 0: taken. Exit 1: refused. <out>/VERDICT.json holds every rule's numbers; one line is added to TRIES.tsv; the ledger line is printed (kind panini.verdict).
import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import { spawnSync } from "node:child_process"; import { fileURLToPath } from "node:url";
import { SEED, tsv } from "./splits.mjs"; import { MEASURES, DRAWS, load, share, pooled, draws, interval, pct } from "./stats.mjs"; import { dealt, readTable, writeTable } from "./deal.mjs"; import { count, grown, totals } from "./rules.mjs"; import { check, openTrees, SHAPES } from "../../scripts/guard/guard.mjs";
const HERE = path.dirname(fileURLToPath(import.meta.url)), args = Object.fromEntries(process.argv.slice(2).map((a) => { const i = a.indexOf("="); return i < 0 ? [a.slice(2), true] : [a.slice(2, i), a.slice(i + 1)]; }));
const need = ["claim", "base", "cand", "target", "priors"].filter((k) => !args[k]); if (need.length) { console.error(`gate.mjs: not handed in: ${need.map((k) => "--" + k).join(" ")}`); process.exit(2); }
const T = MEASURES.findIndex((m) => m[0] === args.target); if (T < 0) { console.error(`gate.mjs: no such measure: ${args.target} (one of ${MEASURES.map((m) => m[0]).join(", ")})`); process.exit(2); }
const PRIORS = args.priors.split(",").map((p) => path.resolve(p)); if (PRIORS.length !== 2) { console.error("gate.mjs: --priors takes both: the published folder, then the local one"); process.exit(2); }
const BASE = path.resolve(args.base), CAND = path.resolve(args.cand), SPLIT = args.split ?? "select", OUT = path.resolve(args.out ?? fs.mkdtempSync(path.join(os.tmpdir(), "gate-"))), TRIES = path.resolve(args.tries ?? path.join(HERE, "TRIES.tsv"));
const touched = String(args.touched ?? "").split(",").filter(Boolean), onlyTouched = !!args["only-touched"] && touched.length > 0; fs.mkdirSync(OUT, { recursive: true });
if (SPLIT !== "select" && SPLIT !== "fit") { console.error("gate.mjs judges on select: a held-out part is read through confirm.mjs, once a claim"); process.exit(2); }
const tries = tsv(TRIES).slice(1).filter((r) => r[1] === SPLIT).length + 1, alpha = 0.01 / tries, verdict = { claim: args.claim, split: SPLIT, target: args.target, seed: SEED, tries, level: alpha, touched: touched.length ? touched : "all", untouchedChecked: !onlyTouched && touched.length > 0, rules: {}, failed: [] };
const EXCUSED = args.verdicts ? tsv(path.resolve(args.verdicts)).filter((r) => r[0] === args.claim && r[3] && r[4]) : [];
const fail = (rule, why) => { verdict.failed.push(rule); (verdict.rules[rule] ??= {}).why = [...(verdict.rules[rule].why ?? []), why]; };
let unrecipe = false;   // --recipe=none on a table that gained or changed entries: the statistics are judged, and it is never taken
const finish = () => { if (unrecipe) { verdict.statistics = verdict.failed.length === 0; fail("recipe", `${args.table}: --recipe=none: the statistics alone are judged, and a changed table is not taken on them`); }
  verdict.taken = verdict.failed.length === 0; fs.writeFileSync(path.join(OUT, "VERDICT.json"), JSON.stringify(verdict, null, 1) + "\n");
  if (!fs.existsSync(TRIES)) fs.writeFileSync(TRIES, "claim\tsplit\ttarget\tverdict\tfirst rule failed\n"); fs.appendFileSync(TRIES, [args.claim, SPLIT, args.target, verdict.taken ? "taken" : "refused", verdict.failed[0] ?? ""].join("\t") + "\n");
  console.log(JSON.stringify({ kind: "panini.verdict", claim: args.claim, split: SPLIT, target: args.target, tries, verdict: verdict.taken ? "taken" : "refused", failed: [...new Set(verdict.failed)], out: OUT })); process.exit(verdict.taken ? 0 : 1); };
// rules: the counter, first
{ const g = grown(count(BASE), count(CAND)); verdict.rules.rules = { base: totals(count(BASE)), cand: totals(count(CAND)), grew: g }; if (g.length) { for (const x of g) fail("rules", `${x.file}: ${x.kind} ${x.was} to ${x.now}`); finish(); } }
const copy = (src, dst) => { fs.rmSync(dst, { recursive: true, force: true }); fs.cpSync(src, dst, { recursive: true, filter: (p) => { const b = path.basename(p); return b !== ".git" && b !== "node_modules"; } }); return dst; };
// a changed table is taken only named by --table, with its recipe, and changed only in the languages it touches. A table that only lost entries adds no word and goes on to be judged.
const tablesOf = (root) => (fs.existsSync(path.join(root, "tables")) ? fs.readdirSync(path.join(root, "tables"), { recursive: true }).filter((f) => !fs.statSync(path.join(root, "tables", f)).isDirectory()).map((f) => `tables/${f}`) : []);
const bytes = (root, f) => (fs.existsSync(path.join(root, f)) ? fs.readFileSync(path.join(root, f)) : null), parsed = (b) => { try { return JSON.parse(b.toString("utf8")); } catch { return undefined; } };
// as it is read: the order of keys kept, and a number too large to write told apart from nothing
const canon = (v) => JSON.stringify(v, (_, x) => (typeof x === "number" && !Number.isFinite(x) ? `not a number: ${x}` : x));
const lostOnly = (a, b) => { if (b === null) return true; const x = a && parsed(a), y = parsed(b); if (!x?.languages || !y?.languages) return false; const { languages: X, ...rx } = x, { languages: Y, ...ry } = y; return canon(rx) === canon(ry) && Object.keys(Y).every((s) => Object.hasOwn(X, s) && canon(X[s]) === canon(Y[s])); };
// what of a table is not the touched languages' own: must be the base's (the entry made again from all of them, SHAPES.json "also", is checked against its maker below)
const rest = (j) => { const y = structuredClone(j); for (const s of touched) delete y.languages?.[s]; for (const k of Object.keys(SHAPES.tables[args.table]?.also ?? {})) delete y[k]; return canon(y); };
for (const f of [...new Set([...tablesOf(BASE), ...tablesOf(CAND)])].sort()) { const a = bytes(BASE, f), b = bytes(CAND, f); if ((a && b && a.equals(b)) || lostOnly(a, b)) continue;
  if (f !== args.table) { fail("recipe", `${f} changed: a changed table is taken only named by --table, with its recipe`); continue; }
  if (args.recipe === "none") unrecipe = true; const y = parsed(b), x = a ? parsed(a) : y && { ...y, languages: {} }; if (!x?.languages || !y?.languages) fail("recipe", `${f}: not a table of languages: what changed in it cannot be held to the touched ones`); else if (rest(x) !== rest(y)) fail("recipe", `${f}: changed outside the touched languages (${touched.join(" ") || "none named"})`); }
if (verdict.failed.includes("recipe")) { unrecipe = false; finish(); }
// recipe: taken out, the recipe must put back exactly what was offered
if (args.table) { if (!args.recipe || args.recipe === true) { fail("recipe", `${args.table}: no recipe was handed in (a table is taken only with the recipe that gives it; --recipe=none judges the statistics alone)`); finish(); }
  if (args.recipe === "none") verdict.rules.recipe = "NOT CHECKED: --recipe=none was said; this verdict is on the statistics alone";
  else { const offered = readTable(path.join(CAND, args.table)), bank = new Map(tsv(path.join(HERE, "../../bank/SPLITS.tsv")).slice(1).map((c) => [c[0], c[1]])), stores = (process.env.UD_TREEBANKS ?? "").split(":").filter(Boolean), why = [], guard = [];
    if (!touched.length) why.push("the languages it fills were not named (--touched)"); if (!SHAPES.tables[args.table]) guard.push("shape: the table has no stated shape (scripts/guard/SHAPES.json)");
    if (!why.length && !guard.length) for (const s of touched) { const dir = stores.map((u) => path.join(u, bank.get(s) ?? "?")).find((d) => fs.existsSync(d)); if (!dir) { why.push(`${s}: its treebank is not in UD_TREEBANKS`); continue; }
      const g = await check({ home: CAND, stem: s, trees: openTrees(dir), maker: args.recipe, table: args.table, priors: PRIORS[0], door: process.env.HL_DOOR }), got = g.first?.entry; if (g.declined || got === undefined && !g.why.length) why.push(`${s}: ${g.report.declined ?? "the recipe gave no entry"}`); else if (!g.ok) guard.push(...g.why.map((w) => `${s}: ${w}`)); else if (canon(got) !== canon(offered.languages?.[s])) why.push(`not what the recipe gives: ${s}`);
      else { const was = fs.existsSync(path.join(BASE, args.table)) ? readTable(path.join(BASE, args.table)) : {}; for (const k of Object.keys(SHAPES.tables[args.table].also ?? {})) if (canon(offered[k]) !== canon(was[k]) && canon(offered[k]) !== canon(g.first.also?.[k])) why.push(`${s}: the table's ${k} is not what the recipe gives`); } }
    verdict.rules.recipe = { makers: args.recipe, same: !why.length }; verdict.rules.guard = { passed: !guard.length }; for (const w of guard) fail("guard", `${args.table}: ${w}`); for (const w of why) fail("recipe", `${args.table}: ${w}`); if (guard.length || why.length) finish(); } }
// the dealt controls
const DEALS = args.control ? 1 : Math.max(1, +(args.deals ?? 9)), CONTROL = args.control ? path.resolve(args.control) : args.table ? copy(CAND, path.join(OUT, "control-checkout")) : null, TRUE = args.table && !args.control ? readTable(path.join(CAND, args.table)) : null;
const deal = (k) => { if (!TRUE) return; const d = dealt(TRUE, SEED + k, { only: touched.length ? touched : null }); if (!d.moved) { fail("control", `${args.table}: nothing could be dealt`); finish(); } writeTable(path.join(CONTROL, args.table), d.table); (verdict.control ??= { table: args.table, deals: DEALS, dealtPlaces: [] }).dealtPlaces.push(d.moved); };
if (!CONTROL) fail("control", "no dealt control: hand in --table or --control");
// scoring: one child at a time
const score = (checkout, priors, name, control = false) => { const out = path.join(OUT, name); if (args.reuse && fs.existsSync(path.join(out, "RUN.json"))) return out; fs.rmSync(out, { recursive: true, force: true }); const a = [path.join(HERE, "score.mjs"), `--split=${SPLIT}`, `--priors=${priors}`, `--checkout=${checkout}`, `--out=${out}`]; if (touched.length && (onlyTouched || control)) a.push(`--languages=${touched.join(",")}`); if (control) a.push("--same=off");
  const r = spawnSync(process.execPath, a, { encoding: "utf8", maxBuffer: 1 << 26 }); if (r.status !== 0) { console.error(r.stderr || r.stdout); console.error(`gate.mjs: scoring failed (${name}): no verdict`); process.exit(3); } return out; };
const sameBytes = (A, B, stems) => stems.filter((s) => { const a = path.join(A, `${s}.json`), b = path.join(B, `${s}.json`); return !(fs.existsSync(a) && fs.existsSync(b) && fs.readFileSync(a).equals(fs.readFileSync(b))); });
const baseScored = args["base-scored"] ? args["base-scored"].split(",").map((p) => path.resolve(p)) : null, TAGS = ["published", "local"];
const held = {};   // what the control rule needs of each priors, kept until every other rule has been looked at
PRIORS.forEach((pri, k) => { const tag = TAGS[k], baseDir = baseScored ? baseScored[k] : score(BASE, pri, `base-${tag}`), candDir = score(CAND, pri, `cand-${tag}`), againDir = score(CAND, pri, `cand-${tag}-again`);
  const B = load(baseDir), C = load(candDir), stems = [...C.keys()].filter((s) => B.has(s) && C.get(s).counts && B.get(s).counts), R = (verdict.rules[tag] = { languages: stems.length });
  for (const s of stems) if (B.get(s).ids !== C.get(s).ids) { fail("sentences", `${tag} ${s}: base and candidate did not read the same sentences`); }
  if (verdict.failed.includes("sentences")) return;
  // twice
  const tw = sameBytes(candDir, againDir, [...C.keys()]); R.twice = tw.length ? `differ: ${tw.join(" ")}` : "same bytes"; if (tw.length) fail("twice", `${tag}: ${tw.join(" ")}`);
  // untouched
  const mine = touched.length ? stems.filter((s) => touched.includes(s)) : stems, others = touched.length ? stems.filter((s) => !touched.includes(s)) : [];
  if (others.length) { const moved = sameBytes(baseDir, candDir, others); R.untouched = moved.length ? `changed: ${moved.join(" ")}` : `${others.length} languages, same bytes`; if (moved.length) fail("untouched", `${tag}: ${moved.join(" ")}`); } else R.untouched = touched.length ? "not scored (said)" : "every language is touched: nothing to check";
  if (!mine.length) { fail("gain", `${tag}: none of the touched languages was scored`); return; }
  // gain and control, pooled over the touched languages
  const D = new Map(stems.map((s) => [s, draws(B.get(s), C.get(s), { n: DRAWS })])), NB = DRAWS * Math.min(tries, 20), big = tries > 1 ? mine.map((s) => draws(B.get(s), C.get(s), { n: NB })) : mine.map((s) => D.get(s));
  const pb = pooled(mine.map((s) => B.get(s))), pc = pooled(mine.map((s) => C.get(s))), m = MEASURES[T], was = share(pb, m), now = share(pc, m), g = interval(big, T, { n: NB, lower: alpha });
  R.gain = { base: pct(was), cand: pct(now), gain: was == null || now == null ? null : +(100 * (now - was)).toFixed(3), lowerBound: g ? +(100 * g.bound).toFixed(3) : null, level: alpha, draws: NB, cases: pb[m[2]] };
  if (!(g && g.bound > 0)) fail("gain", `${tag}: ${args.target} ${pct(was)} to ${pct(now)}, lower bound ${g ? pct(g.bound) : "none"} at ${alpha}`);
  held[tag] = { B, mine, m, was, now, R };
  // worse
  const worse = [], excused = [], spared = []; let cells = 0; const flagged = [];
  for (const s of mine) MEASURES.forEach((mm, i) => { if (interval([D.get(s)], i)) cells++; }); for (const s of stems) MEASURES.forEach((mm, i) => { const iv = interval([D.get(s)], i); if (iv && iv.hi < 0) flagged.push([s, i]); });
  const BIG = 200000, again = new Map(); for (const [s, i] of flagged) { const mm = MEASURES[i], line = `${s} ${mm[0]} ${pct(share(B.get(s).counts, mm))} to ${pct(share(C.get(s).counts, mm))}`, ex = EXCUSED.find((x) => x[1] === s && x[2] === mm[0]);
    if (ex) { excused.push(`${line} (judged by ${ex[3]}: ${ex[4]})`); continue; }
    if (args.worse === "family" && cells > 1) { if (!again.has(s)) again.set(s, draws(B.get(s), C.get(s), { n: BIG })); const iv = interval([again.get(s)], i, { n: BIG, level: 1 - 0.05 / cells }); if (!(iv && iv.hi < 0)) { spared.push(line); continue; } }
    worse.push(line); }
  MEASURES.forEach((mm, i) => { const iv = interval(stems.map((s) => D.get(s)), i); if (iv && iv.hi < 0) worse.push(`POOLED ${mm[0]}`); }); R.worse = worse; R.worseRule = args.worse === "family" ? `family: 95% over ${cells} cells` : "each cell at 95%"; R.cells = cells; if (excused.length) R.excused = excused; if (spared.length) R.shownWorseAt95ButNotOverTheFamily = spared; for (const w of worse) fail("worse", `${tag}: ${w}`);
  // same without mark and capitals
  const SM = MEASURES.find((x) => x[0] === "same"), sb = share(pooled(stems.map((s) => B.get(s))), SM), sc = share(pooled(stems.map((s) => C.get(s))), SM); R.same = { base: pct(sb), cand: pct(sc) }; if (sb != null && sc != null && sc < sb) fail("same", `${tag}: ${pct(sb)} to ${pct(sc)}`);
});
// control: the dealt controls are scored only for a candidate that every other rule has let through (most candidates fall at the gain, and nine deals cost nine more readings)
if (CONTROL && verdict.failed.length === 0) { const ctrlDirs = { published: [], local: [] }; for (let d = 0; d < DEALS; d++) { deal(d); PRIORS.forEach((pri, k) => ctrlDirs[TAGS[k]].push(score(CONTROL, pri, `control-${d}-${TAGS[k]}`, true))); }
  for (const tag of TAGS) { const h = held[tag]; if (!h) continue; const { B, mine, m, was, now, R } = h, KS = ctrlDirs[tag].map(load), cg = now - was, gains = KS.map((K) => { const ks = mine.filter((s) => K.get(s)?.counts), pk = pooled(ks.map((s) => K.get(s))), pbk = pooled(ks.map((s) => B.get(s))); return share(pk, m) - share(pbk, m); }), top = Math.max(...gains);
    R.control = { deals: KS.length, controlGains: gains.map((g) => +(100 * g).toFixed(3)), highest: +(100 * top).toFixed(3), quarterOfGain: +(25 * cg).toFixed(3) }; if (!(cg > 0 && top < cg / 4)) fail("control", `${tag}: of ${KS.length} dealt controls the best gains ${pct(top)}, the candidate ${pct(cg)}`); } }
else if (CONTROL) for (const tag of TAGS) if (verdict.rules[tag]) verdict.rules[tag].control = "not scored: another rule had already refused the candidate";
// tests
if (args.tests && typeof args.tests === "string") { const run = (dir) => { const r = spawnSync(process.execPath, ["--test", "--test-reporter=tap", ...args.tests.split(",")], { cwd: dir, encoding: "utf8", maxBuffer: 1 << 28 }); return new Set((r.stdout ?? "").split("\n").map((l) => l.trim()).filter((l) => l.startsWith("not ok")).map((l) => l.slice(l.indexOf("-") + 1).trim())); };
  const fb = run(BASE), fc = run(CAND), neu = [...fc].filter((x) => !fb.has(x)); verdict.rules.tests = { baseFails: fb.size, candFails: fc.size, newFails: neu }; for (const x of neu) fail("tests", x); }
finish();
