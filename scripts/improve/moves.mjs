// moves.mjs: THE DECLARED SEARCH SPACE AND HOW A MOVE IS MADE. MOVES.tsv is the whole of what the loop may propose: a move, the stage it is judged at, the table, where a language's
// entry sits in it, and the builder (main's own, unchanged) that makes the entry. No word is typed in it and no language is named: a language is a key the tables and the priors already hold.
//   withdraw   take a language's entry out of a table
//   fill       run the table's own builder for a language that has no entry, on the fit part only (trees.mjs composes the folder), in a locked box that holds nothing else (scripts/guard/)
//   dealt      a made entry with its values dealt again by seed: the control beside every fill, and the table planted each round to see that the judge refuses it
//   refit, pool, lend   declared, no maker yet: the loop passes over them and says so
// The judge's `checked` is the run its guard looked at (guard.mjs check().first): it keeps that very entry and runs the maker no second time.
// make() is used by the proposer AND, separately, by the judge, which makes the move again from the base and the fit part and takes the candidate only if the bytes are the same.
// So a table that was built from anything else is refused whatever it is called, unless the maker itself is the cheat: that is asked by scripts/guard/guard.mjs, which gate.mjs runs before it scores.
import fs from "node:fs"; import path from "node:path"; import { spawnSync } from "node:child_process";
import { HERE, ROOT, sha, readTsv, rng, seedOf, deal, entryAt, setEntry, readerEnv } from "./lib.mjs"; import { compose } from "./trees.mjs"; import { makeInBox, SHAPES } from "../guard/guard.mjs";

export const readMoves = (file = path.join(HERE, "MOVES.tsv")) => readTsv(file).slice(1).map(([move, stage, table, where, maker, note]) => ({ move, stage, table, where, maker, note: note ?? "" }));
export const hasMaker = (m) => m.move === "withdraw" || (m.move === "fill" && m.maker && m.maker.startsWith("node "));
export const git = (root, a, opt = {}) => { const r = spawnSync("git", a, { cwd: root, encoding: "utf8", maxBuffer: 1 << 28, ...opt }); if (r.status !== 0) throw new Error(`git ${a.slice(0, 3).join(" ")}: ${String(r.stderr).slice(0, 300)}`); return r.stdout.trim(); };
// a checkout of one commit as plain files (no .git): what the reader of that commit is loaded from
export function exportTree(root, commit, dir) { if (fs.existsSync(path.join(dir, ".exported"))) return dir; fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  const a = spawnSync("git", ["archive", "--format=tar", commit], { cwd: root, maxBuffer: 1 << 30 }); if (a.status !== 0) throw new Error(`git archive ${commit}: ${a.stderr}`); const t = spawnSync("tar", ["-x", "-C", dir], { input: a.stdout, maxBuffer: 1 << 30 }); if (t.status !== 0) throw new Error(`tar: ${t.stderr}`);
  fs.writeFileSync(path.join(dir, ".exported"), commit + "\n"); return dir; }
function walk(dir, rel = "") { const out = []; for (const e of fs.readdirSync(path.join(dir, rel), { withFileTypes: true }).sort((x, y) => (x.name < y.name ? -1 : 1))) { const r = rel ? `${rel}/${e.name}` : e.name; if (e.isDirectory()) out.push(...walk(dir, r)); else if (e.isFile()) out.push(r); } return out; }
// what a move may change: tables, the manifest of tables, and the reading pin (the record of the hashes of every file a reading rests on, and its list of notes)
const PIN = "eval/reading-baseline/BASELINE.json", NOTES = "eval/reading-baseline/CHANGES.md", isTable = (f) => f.startsWith("tables/") || f === "MANIFEST.json" || f === PIN || f === NOTES;
// THE READING PIN. The repo's rule: a changed reading file is recorded again in the same change, with a note, or reader/tests/reading-baseline.test.mjs fails. The repo's own recorder
// (eval/reading-baseline/record.mjs) reads a clock; this writes the same two files from the date handed in, so the same move makes the same bytes. Nothing is written when no watched file changed.
const REPIN = `import fs from "node:fs"; import { READING_FILES, sha } from "./eval/reading-baseline/record.mjs"; const [stamp, note] = process.argv.slice(-2), b = JSON.parse(fs.readFileSync("${PIN}", "utf8")), before = b.files ?? {};
b.files = Object.fromEntries(READING_FILES.map((f) => [f, sha(f)])); const changed = READING_FILES.filter((f) => before[f] !== b.files[f]);
if (changed.length) { b.recorded = stamp; fs.writeFileSync("${PIN}", JSON.stringify(b, null, 1) + "\\n"); fs.appendFileSync("${NOTES}", "\\n## " + stamp + ": " + note + "\\nfiles changed since the last record: " + changed.join(", ") + "\\n"); }`;
// what a checkout's tables are (one hash), and what the rest of it is (one hash): the judge wants the first to be what the move makes and the second to be the base's
export function sums(dir) { const t = [], c = []; for (const f of walk(dir)) { if (f === ".exported") continue; (isTable(f) ? t : c).push(`${f}\t${sha(fs.readFileSync(path.join(dir, f)))}`); } return { tables: sha(t.join("\n")), code: sha(c.join("\n")), files: new Map(t.map((l) => l.split("\t"))) }; }
export function changed(base, cand) { const a = sums(base).files, b = sums(cand).files; return [...new Set([...a.keys(), ...b.keys()])].filter((f) => a.get(f) !== b.get(f)).sort(); }
// a table written back the way it was written (one line, or indented by one)
function rewrite(file, was, j) { const style = was === JSON.stringify(JSON.parse(was), null, 1) + "\n" ? 1 : 0; fs.writeFileSync(file, (style ? JSON.stringify(j, null, 1) : JSON.stringify(j)) + "\n"); }
export const claimOf = (c) => ({ move: c.move, table: c.table, where: c.where, stem: c.stem, seed: c.seed, maker: c.maker ?? "-", of: c.of ? claimOf(c.of) : null });
export const claimId = (c, base, fitSet) => sha(JSON.stringify([claimOf(c), base, fitSet])).slice(0, 16);

// make the move in `dir`, a fresh copy of the base checkout. Returns { made, why, changed }. `trees`, when given, is a folder the PROPOSER composed (the judge never passes one: it composes its own).
export function make({ state, base, dir, claim, work, trees = null, env = process.env, stamp = claim.stamp, checked = null }) {
  fs.rmSync(dir, { recursive: true, force: true }); fs.cpSync(base, dir, { recursive: true }); const file = path.join(dir, claim.table), run = (line, fillIn = (x) => x) => { const [cmd, ...a] = line.split(" ").filter(Boolean).map(fillIn); return spawnSync(cmd, a, { cwd: dir, env: readerEnv(dir, env.KHORA_PRIORS_DIR, env), encoding: "utf8", maxBuffer: 1 << 28 }); };
  const table = () => JSON.parse(fs.readFileSync(file, "utf8")), done = (why) => ({ made: !why, why: why ?? null, changed: why ? [] : changed(base, dir) });
  if (claim.move === "withdraw") { const was = fs.readFileSync(file, "utf8"), j = JSON.parse(was); if (entryAt(j, claim.where, claim.stem) === undefined) return done("there is no entry to withdraw"); setEntry(j, claim.where, claim.stem, undefined); rewrite(file, was, j); }
  else if (claim.move === "fill") { if (fs.existsSync(file) && entryAt(table(), claim.where, claim.stem) !== undefined) return done("the language already has an entry");
    const folder = trees ?? compose(state, claim.stem, path.join(work, "trees")).folder; if (!SHAPES.tables[claim.table]) return done(`${claim.table} has no stated shape (scripts/guard/SHAPES.json)`);
    const r = checked ?? makeInBox({ home: base, stem: claim.stem, folder, maker: claim.maker, table: claim.table, priors: env.KHORA_PRIORS_DIR, door: env.HL_DOOR }); if (!r.ok) return done(`the builder stopped: ${r.said.slice(0, 200)}`); if (r.entry === undefined) return done("the builder's own gate did not join the entry");
    // only the language's own entry, and what the table's shape says is made again with it, is carried out of the box
    const was = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : null, j = was ? JSON.parse(was) : { ...JSON.parse(String(r.bytes)), languages: {} }; setEntry(j, claim.where, claim.stem, r.entry); Object.assign(j, r.also ?? {}); rewrite(file, was ?? String(r.bytes), j); }
  else if (claim.move === "dealt") { if (claim.of) { const first = make({ state, base, dir, claim: claim.of, work, trees, env, stamp, checked }); if (!first.made) return done(`nothing to deal: ${first.why}`); }
    const was = fs.readFileSync(file, "utf8"), j = JSON.parse(was), e = entryAt(j, claim.where, claim.stem); if (e === undefined) return done("there is no entry to deal"); setEntry(j, claim.where, claim.stem, deal(e, rng(seedOf(claim.seed, `deal:${claim.table}:${claim.stem}`)))); rewrite(file, was, j); }
  else return done(`no maker for the move ${claim.move}`);
  const m = run("node scripts/manifest-tables.mjs"); if (m.status !== 0) return done(`the manifest could not be written: ${String(m.stderr).slice(0, 200)}`);
  if (fs.existsSync(path.join(dir, "eval/reading-baseline/record.mjs"))) { if (!stamp) return done("no date was handed in for the reading pin"); if (claim.of) for (const f of [PIN, NOTES]) fs.copyFileSync(path.join(base, f), path.join(dir, f));   // a dealt entry is pinned once, from the base
    const note = `the loop's move (scripts/improve/better.mjs): ${claim.move} ${claim.table} for ${claim.stem}, seed ${claim.seed}. It is kept only if the judge takes it on select and one held-out reading confirms it; its numbers are on the loop's ledger.`;
    const r = spawnSync(process.execPath, ["--input-type=module", "-e", REPIN, "--", stamp, note], { cwd: dir, encoding: "utf8" }); if (r.status !== 0) return done(`the reading pin could not be recorded: ${String(r.stderr).trim().split("\n").at(-1).slice(0, 200)}`); }
  return done(); }
export { ROOT };
