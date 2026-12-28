// what an install reads can be learned again: every learned file has a row in the ledger, a recipe with a hole is refused, and the trainer gives the same bytes twice (scripts/relearn.mjs, scripts/ledger.mjs)
import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import { spawnSync } from "node:child_process"; import { fileURLToPath } from "node:url";
import { refusal, recipeFor, filesOf, compare } from "../../scripts/relearn.mjs"; import { held, rows, COLUMNS } from "../../scripts/ledger.mjs";
import { trainerOf, COLUMNS as RECIPE_COLUMNS } from "../../scripts/codec-recipes.mjs";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
test("every learned file held here has a row in bank/LEDGER.tsv (behind? run scripts/ledger.mjs)", () => { const have = new Set(rows().map((r) => r[0])); assert.deepEqual(held().filter((f) => !have.has(f)), []); assert.ok(rows().every((r) => r.length === COLUMNS.length)); });
test("a table an outside neural model had a hand in says so in the ledger", () => { const L = new Map(rows().map((r) => [r[0], r[COLUMNS.indexOf("outside neural model")]])); for (const l of fs.readFileSync(path.join(ROOT, "bank/NEURAL-HANDS.tsv"), "utf8").split("\n").slice(1).filter((l) => l.startsWith("tables/"))) { const [f, model] = l.split("\t"); assert.equal(L.get(f), model); } });
test("a recipe with a hole, a licence that may not be shared, or no recipe at all is refused and never guessed", () => {
  assert.match(refusal(null), /no recipe/); const whole = recipeFor("afr"); assert.equal(refusal(whole), null);
  assert.match(refusal({ ...whole, commit: "not stated" }), /does not state: commit/); assert.match(refusal({ ...whole, licence: "CC BY-NC-SA 4.0" }), /not handed out/); assert.match(refusal(recipeFor("tam")), /not handed out/);   // regex-ok: our own messages
});
test("of a treebank only the fitting file and the one it is scored on are asked for: a test file stays unopened where there is a dev file", () => assert.deepEqual(filesOf(recipeFor("afr")), ["af_afribooms-ud-train.conllu", "af_afribooms-ud-dev.conllu"]));
test("a difference is counted, not explained", () => assert.deepEqual(compare('{"a":1,"t":{"x":1,"y":2},"g":{"w":{"p":[1],"q":[2]}}}', '{"a":1,"t":{"x":1,"z":2},"g":{"w":{"p":[1],"q":[3]}}}'), { a: "same", t: { same: 1, differ: 0, onlyNew: 1, onlyPublished: 1 }, g: { same: 0, differ: 1, onlyNew: 0, onlyPublished: 0, weights: { same: 1, differ: 1, onlyNew: 0, onlyPublished: 0 } } }));
test("the trainer gives the same bytes twice, with no clock in them, and keeps a relation's subtype when asked", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "relearn-")), tb = path.join(dir, "ud/UD_Made-Up"); fs.mkdirSync(tb, { recursive: true });
  const words = ["ba", "ke", "lo", "mi", "nu"], sents = Array.from({ length: 30 }, (_, i) => { const w = words[i % 5], v = words[(i * 3 + 1) % 5] + "ta", rel = i % 3 ? "nsubj" : "nsubj:pass"; return `# sent_id = m${i}\n# text = ${w} ${v} .\n1\t${w}\t${w}\tNOUN\t_\t_\t2\t${rel}\t_\t_\n2\t${v}\t${v}\tVERB\t_\tMood=Ind\t0\troot\t_\t_\n3\t.\t.\tPUNCT\t_\t_\t2\tpunct\t_\t_\n`; });
  fs.writeFileSync(path.join(tb, "mu_made-ud-train.conllu"), sents.join("\n") + "\n");
  const run = (out, ...more) => { const p = spawnSync(process.execPath, [path.join(ROOT, "reader/scripts/train-ud-language.mjs"), "--code=mup", "--dir=UD_Made-Up", "--ud=ud", `--out=${out}`, ...more], { cwd: dir, encoding: "utf8" }); assert.equal(p.status, 0, p.stderr); return Object.fromEntries(fs.readdirSync(path.join(dir, out)).sort().map((f) => [f, fs.readFileSync(path.join(dir, out, f)).toString("base64")])); };
  const a = run("a", "--subtypes=1"), b = run("b", "--subtypes=1"), c = run("c"); assert.equal(Object.keys(a).length, 4); assert.deepEqual(a, b); assert.notDeepEqual(a, c);
  fs.rmSync(dir, { recursive: true });
});
test("held-count gives one line of counts for a folder's reading of trees, the trees' own words handed in, and refuses a folder that holds no reading files for the language", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "held-count-test-")), tb = path.join(dir, "ud/UD_Made-Up"); fs.mkdirSync(tb, { recursive: true });
  const words = ["ba", "ke", "lo", "mi", "nu"], sents = Array.from({ length: 30 }, (_, i) => { const w = words[i % 5], v = words[(i * 3 + 1) % 5] + "ta"; return `# sent_id = m${i}\n# text = ${w} ${v} .\n1\t${w}\t${w}\tNOUN\t_\t_\t2\tnsubj\t_\t_\n2\t${v}\t${v}\tVERB\t_\tMood=Ind\t0\troot\t_\t_\n3\t.\t.\tPUNCT\t_\t_\t2\tpunct\t_\t_\n`; }), file = path.join(tb, "af_made-ud-train.conllu");
  fs.writeFileSync(file, sents.join("\n") + "\n");
  const t = spawnSync(process.execPath, [path.join(ROOT, "reader/scripts/train-ud-language.mjs"), "--code=afr", "--dir=UD_Made-Up", "--ud=ud", "--out=made"], { cwd: dir, encoding: "utf8" }); assert.equal(t.status, 0, t.stderr);
  const count = (folder) => spawnSync(process.execPath, [path.join(ROOT, "scripts/held-count.mjs"), "afr", folder, file], { cwd: dir, encoding: "utf8" }), a = count(path.join(dir, "made")); assert.equal(a.status, 0, a.stderr);
  const c = JSON.parse(a.stdout.trim().split("\n").at(-1)); assert.equal(c.sentences, 30); assert.equal(c.words, 90); assert.equal(c.tied, 60); assert.ok(c.klass <= c.words && c.named <= c.hung && c.hung <= c.tied);
  assert.deepEqual(JSON.parse(count(path.join(dir, "made")).stdout.trim().split("\n").at(-1)), c);   // the same twice
  fs.mkdirSync(path.join(dir, "none")); const none = count(path.join(dir, "none")); assert.equal(none.status, 3); assert.match(none.stderr, /refused/);   // regex-ok: our own message
  fs.rmSync(dir, { recursive: true });
});
test("the filed trainer commit stays with the very codec it was found for, and is unverified for any other bytes", () => {
  const r = recipeFor("wol"); assert.match(r["trainer commit"], /^e53184a/);   // regex-ok: a commit this repository records
  assert.equal(trainerOf("wol", r.sha256), r["trainer commit"]); assert.equal(trainerOf("wol", "0".repeat(64)), "unverified"); assert.equal(RECIPE_COLUMNS.at(-1), "trainer commit");
});
