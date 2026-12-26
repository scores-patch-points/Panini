#!/usr/bin/env node
// eval/reading-baseline/frozen/run.mjs: the second half of the reading baseline. record.mjs holds the reading-critical files to a hash; this holds the
// reader's OUTPUT on a fixed set of documents to one, so a move of its files can be shown to change nothing.
//   node eval/reading-baseline/frozen/run.mjs --out <dir>                          read every fixture, write the outputs and their hashes into <dir>
//   node eval/reading-baseline/frozen/run.mjs --out <dir> --check                  the same, then compare with FROZEN.json; exit 1 on any difference
//   node eval/reading-baseline/frozen/run.mjs --out <dir> --record --note "why"    the same, then write FROZEN.json and note it in ../CHANGES.md
//   node eval/reading-baseline/frozen/run.mjs --out <dir> --gather [--check | --record --note "why"]     read nothing: take what the other parts made of these reads off the log, then as above
//   --degraded        read without the dictionary, on purpose. A worker has no network, so without this every whole read is refused (2026-12-26: hyperlexicon_not_asked) and the refusal is what is written
//   --only <id,...>   some fixtures (not with --record)       --jobs <n>   languages read at once (default 2)
// Three of the outputs are other parts' work on the same read: janus's claims, khora's spine, Penelope's saying it again. This file loads none of them. It leaves each read on a log of the run
// (<dir>/log, `panini.frozen_read`), the hub starts each part's own step on it (elinor frozen.mjs, which runs this file before and after), and --gather takes their entries (`<part>.frozen_probe`).
// Without them --check compares the reader's own outputs and says which others it did not see; --record refuses.
// Handed in, with no default: ZENODOTUS (the library, whose texts are read) and PHAROS_REPO (the log library). The reader is this checkout.
// KHORA_PRIORS_DIR names the priors (Zenodotus `node scripts/fetch-priors.mjs --all`).
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { spawn, execFileSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { stable } from "./stable.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const SELF = path.resolve(HERE, "..", "..", "..");
const FROZEN = path.join(HERE, "FROZEN.json");
const OTHERS = { claims: "janus", spine: "khora", say: "penelope" };
const GIVEN = { Zenodotus: "ZENODOTUS", pharos: "PHAROS_REPO" };
const homeOf = (repo) => (repo === "Panini" ? SELF : path.resolve(process.env[GIVEN[repo]]));
const LIB = pathToFileURL(path.join(process.env.PHAROS_REPO ?? "", "lib", "pharos.mjs")).href;
const sha = (b) => crypto.createHash("sha256").update(b).digest("hex");

const arg = (name, d = null) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : d; };
const flag = (name) => process.argv.includes(`--${name}`);
const out = arg("out");
if (!out) { console.error('usage: run.mjs --out <dir> [--check | --record --note "why"] [--only id,...] [--jobs n]'); process.exit(2); }
if (flag("record") && !arg("note")) { console.error('a note is required: --record --note "why the output changed"'); process.exit(2); }
if (flag("record") && arg("only")) { console.error("refused: --record writes the whole set, so it cannot be used with --only"); process.exit(2); }
if (!process.env.KHORA_PRIORS_DIR) { console.error("refused: set KHORA_PRIORS_DIR (node scripts/fetch-priors.mjs --all, in Zenodotus)"); process.exit(2); }
for (const [repo, name] of Object.entries(GIVEN)) if (!process.env[name] || !fs.existsSync(process.env[name])) { console.error(`refused: set ${name} to a checkout of ${repo}`); process.exit(2); }

/** A fixture's text: a slice of a file in a handed-in checkout, cut at a paragraph break. Nothing from another repository is copied into this one. */
function textOf(f) {
  const [repo, ...rest] = f.path.split("/");
  let s = fs.readFileSync(path.join(homeOf(repo), ...rest), "utf8").split("\r\n").join("\n");
  if (f.after) { const i = s.indexOf(f.after); if (i < 0) throw new Error(`${f.id}: ${JSON.stringify(f.after)} is not in ${f.path}`); s = s.slice(s.indexOf("\n", i + f.after.length) + 1); }
  if (f.from) { const i = s.indexOf(f.from); if (i < 0) throw new Error(`${f.id}: ${JSON.stringify(f.from)} is not in ${f.path}`); s = s.slice(i); }
  s = s.trim();
  if (f.chars && s.length > f.chars) { const cut = s.lastIndexOf("\n\n", f.chars); s = s.slice(0, cut > f.chars / 2 ? cut : s.lastIndexOf("\n", f.chars)); }
  return s.trim() + "\n";
}

const spec = JSON.parse(fs.readFileSync(path.join(HERE, "fixtures.json"), "utf8"));
const only = arg("only")?.split(",");
const fixtures = spec.fixtures.filter((f) => !only || only.includes(f.id)).map((f) => ({ ...f, probes: f.probes ?? spec.probes, text: textOf(f) }));
const byLanguage = new Map();
for (const f of fixtures) (byLanguage.get(f.language) ?? byLanguage.set(f.language, []).get(f.language)).push(f);

fs.mkdirSync(path.join(out, "outputs"), { recursive: true });
fs.mkdirSync(path.join(out, "logs"), { recursive: true });

/** one language, one process, an empty HOME: the log a read writes to is new, so no read depends on an earlier run */
function worker(language, jobs) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), `freeze-${language}-`));
  const jobsFile = path.join(home, "jobs.json");
  fs.writeFileSync(jobsFile, JSON.stringify(jobs));
  const env = {
    PATH: process.env.PATH, TMPDIR: os.tmpdir(), HOME: home, LANG: "en_US.UTF-8", TZ: "UTC",
    KHORA_PRIORS_DIR: process.env.KHORA_PRIORS_DIR,
    ...(process.env.NODE_V8_COVERAGE ? { NODE_V8_COVERAGE: process.env.NODE_V8_COVERAGE } : {}),
    PANINI_HOME: SELF, FOLD_LIBRARY: homeOf("Zenodotus"), ZENODOTUS_HOME: homeOf("Zenodotus"),
    PHAROS_HOME: homeOf("pharos"), PHAROS_REPO: homeOf("pharos"),
    PHAROS_LIB: LIB,
    FOLD_SUPPORT_AUX: path.join(SELF, "tables", "support-aux.json"),
    FOLD_MOOD_MARKING: path.join(SELF, "tables", "mood-marking.json"), FOLD_HELPER_MOOD: path.join(SELF, "tables", "helper-mood.json"),
    WIKTIONARY_NO_FETCH: "1", HL_DOOR: "http://127.0.0.1:1",
  };
  const log = fs.openSync(path.join(out, "logs", `${language}.log`), "w");
  return new Promise((done) => {
    const child = spawn(process.execPath, ["--max-old-space-size=4096", "--import", path.join(HERE, "nonet.mjs"), path.join(HERE, "worker.mjs"), path.join(out, "outputs"), jobsFile, ...(flag("degraded") ? ["--degraded"] : [])], { env, stdio: ["ignore", log, log] });
    child.on("exit", (code, signal) => { fs.closeSync(log); fs.rmSync(home, { recursive: true, force: true }); done({ language, code, signal }); });
  });
}

const queue = flag("gather") ? [] : [...byLanguage], failed = [], width = Number(arg("jobs", 2));
let finished = 0;
await Promise.all(Array.from({ length: width }, async () => {
  for (let next; (next = queue.shift()); ) {
    const r = await worker(...next);
    if (r.code !== 0) failed.push(r);
    console.log(`${++finished}/${byLanguage.size} ${r.language}${r.code === 0 ? "" : ` FAILED (exit ${r.code} ${r.signal ?? ""})`}`);
  }
}));

// what the other parts wrote of these reads: the newest answer to the newest read of each fixture
const others = {}; let unseen = fixtures.flatMap((f) => f.probes.filter((p) => OTHERS[p]).map((p) => `${f.id}.${p}`));
if (flag("gather")) {
  const P = await import(LIB), h = P.open("khora", { dir: path.join(out, "log"), writer: "panini", members: false }), all = P.entries(h), read = new Map(), answer = new Map();
  for (const e of all) if (e.kind === "panini.frozen_read") read.set(e.id, e.body.id); // in the log's order, so a later read of the same fixture is met later
  const newest = new Map([...read].map(([id, f]) => [f, id]));
  for (const e of all) for (const [probe, part] of Object.entries(OTHERS)) if (e.kind === `${part}.frozen_probe` && e.body.probe === probe && newest.get(read.get(e.body.read)) === e.body.read) { answer.set(`${read.get(e.body.read)}.${probe}`, e.body.value); if (e.body.commit) others[part] = e.body.commit; }
  const places = [[fs.realpathSync(homeOf("Zenodotus")), "<ws>/Zenodotus"], [homeOf("Zenodotus"), "<ws>/Zenodotus"], [SELF, "<ws>/Panini"]];
  for (const k of unseen) if (answer.has(k)) fs.writeFileSync(path.join(out, "outputs", `${k}.json`), stable(JSON.parse(P.getBlob(h, answer.get(k)).toString("utf8")), places));
  unseen = unseen.filter((k) => !answer.has(k));
  if (unseen.length) console.error(`no answer on the log for ${unseen.length}: ${unseen.slice(0, 12).join(", ")}${unseen.length > 12 ? " ..." : ""}`);
}
if (unseen.length && flag("record")) { console.error("refused: --record writes the whole set, and the other parts' outputs are not all on this log (elinor frozen.mjs starts their steps)"); process.exit(2); }

const head = (r) => { try { return execFileSync("git", ["-C", homeOf(r), "rev-parse", "HEAD"], { encoding: "utf8" }).trim(); } catch { return null; } };
const wanted = new Set(fixtures.map((f) => f.id));
const outputs = Object.fromEntries(fs.readdirSync(path.join(out, "outputs")).sort().filter((n) => wanted.has(n.slice(0, n.indexOf("."))) && !unseen.includes(n.slice(0, -".json".length)))
  .map((n) => [n.slice(0, -".json".length), sha(fs.readFileSync(path.join(out, "outputs", n)))]));
const result = {
  stamp: { commits: { ...Object.fromEntries(["Panini", ...Object.keys(GIVEN)].map((r) => [r, head(r)])), ...others }, priors: spec.priors, node: process.version, platform: `${process.platform}-${process.arch}` },
  inputs: Object.fromEntries(fixtures.map((f) => [f.id, sha(f.text)])),
  outputs,
};
fs.writeFileSync(path.join(out, "hashes.json"), JSON.stringify(result, null, 1) + "\n");
console.log(`${Object.keys(outputs).length} outputs from ${fixtures.length} fixtures in ${byLanguage.size} languages -> ${path.join(out, "hashes.json")}`);
if (failed.length) { console.error(`failed: ${failed.map((f) => f.language).join(", ")} (see ${path.join(out, "logs")})`); process.exit(1); }

if (flag("record")) {
  fs.writeFileSync(FROZEN, JSON.stringify(result, null, 1) + "\n");
  fs.appendFileSync(path.join(HERE, "..", "CHANGES.md"), `\n## ${new Date().toISOString().slice(0, 10)}: ${arg("note")}\nfrozen output recorded: ${Object.keys(outputs).length} outputs from ${fixtures.length} texts\n`);
  console.log(`recorded ${FROZEN}`);
}
if (flag("check")) {
  const frozen = JSON.parse(fs.readFileSync(FROZEN, "utf8"));
  const changedInputs = Object.keys(result.inputs).filter((k) => frozen.inputs[k] !== result.inputs[k]);
  const keys = new Set([...Object.keys(frozen.outputs), ...Object.keys(outputs)].filter((k) => wanted.has(k.slice(0, k.indexOf("."))) && !unseen.includes(k)));
  const differs = [...keys].sort().filter((k) => frozen.outputs[k] !== outputs[k]);
  if (unseen.length) console.error(`${unseen.length} outputs of the other parts (claims, spine, say) are not on this log and were not compared: start their steps with elinor frozen.mjs`);
  if (changedInputs.length) console.error(`the fixed texts themselves changed: ${changedInputs.join(", ")}`);
  console.log(differs.length ? `${differs.length} of ${keys.size} outputs differ:\n  ${differs.join("\n  ")}` : `all ${keys.size} outputs are as frozen`);
  process.exit(differs.length || changedInputs.length ? 1 : 0);
}
