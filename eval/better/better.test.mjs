// eval/better/better.test.mjs: the parts of the loop that need no reader: the dealing, the table cell, the resampling, the menu. Run: node --test eval/better/better.test.mjs
// The loop whole is tried by its own selftests (scripts/better.mjs --selftest=plants | restore), which need the treebanks, the priors and the dictionary handed in.
import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import { fileURLToPath } from "node:url";
import { deal, rng, seedOf, setEntry, entryOf, languagesOf, gain, shownWorse, readsApart, readMoves, differing } from "./lib.mjs";
const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, "../..");
const leaves = (v) => (v === null || typeof v !== "object" ? [JSON.stringify(v)] : Object.values(v).flatMap(leaves)).sort();
test("a dealt entry keeps its shape, its numbers and its strings, and loses which number belongs where", () => {
  const e = { prior: { A: 0.1, B: 0.2, C: 0.7 }, sorts: { x: { A: 1, B: 2, C: 3 }, y: { A: 4, B: 5, C: 6 } }, weights: [1, 2, 3, 4], from: "trees", giver: null }, d = deal(e, rng(seedOf(7, "t")));
  assert.deepEqual(Object.keys(d), Object.keys(e)); assert.deepEqual(Object.keys(d.sorts.x), ["A", "B", "C"]); assert.equal(d.from, "trees"); assert.equal(d.giver, null); assert.equal(d.weights.length, 4);
  assert.deepEqual(leaves(d), leaves(e)); assert.notEqual(JSON.stringify(d), JSON.stringify(e));
  assert.equal(JSON.stringify(deal(e, rng(seedOf(7, "t")))), JSON.stringify(d), "one seed, the same deal");
});
test("an entry taken out leaves every other byte, and put back gives the table's own bytes", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "better-")), t = { table: "t.json", where: "languages" }, raw = JSON.stringify({ schema: "T@1", languages: { aaa: { n: [1, 2] }, bbb: { n: [3, 4] }, ccc: { n: [5, 6] } } }) + "\n";
  fs.writeFileSync(path.join(dir, "t.json"), raw); const b = entryOf(dir, t, "bbb"); setEntry(dir, t, "bbb", null);
  assert.equal(fs.readFileSync(path.join(dir, "t.json"), "utf8"), JSON.stringify({ schema: "T@1", languages: { aaa: { n: [1, 2] }, ccc: { n: [5, 6] } } }) + "\n"); assert.deepEqual(languagesOf(dir, t), ["aaa", "ccc"]); assert.equal(entryOf(dir, t, "bbb"), null);
  setEntry(dir, t, "bbb", b); assert.equal(fs.readFileSync(path.join(dir, "t.json"), "utf8"), raw); fs.rmSync(dir, { recursive: true });
});
test("a table that is one file for one language is taken out whole", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "better-")), t = { table: "one.json", where: "file" }; fs.writeFileSync(path.join(dir, "one.json"), JSON.stringify({ language: "aaa", v: [1] }) + "\n");
  assert.deepEqual(languagesOf(dir, t), ["aaa"]); assert.equal(entryOf(dir, t, "bbb"), null); setEntry(dir, t, "aaa", null); assert.equal(fs.existsSync(path.join(dir, "one.json")), false); assert.deepEqual(languagesOf(dir, t), []); fs.rmSync(dir, { recursive: true });
});
test("two checkouts are compared without what a test run leaves behind", () => {
  const a = fs.mkdtempSync(path.join(os.tmpdir(), "better-")), b = fs.mkdtempSync(path.join(os.tmpdir(), "better-")); for (const d of [a, b]) { fs.mkdirSync(path.join(d, "tables")); fs.writeFileSync(path.join(d, "tables/t.json"), "{}\n"); }
  fs.mkdirSync(path.join(a, "scripts/__pycache__"), { recursive: true }); fs.writeFileSync(path.join(a, "scripts/__pycache__/x.pyc"), "x"); assert.deepEqual(differing(a, b), []);
  fs.writeFileSync(path.join(b, "tables/t.json"), "{ }\n"); assert.deepEqual(differing(a, b), ["tables/t.json"]); fs.rmSync(a, { recursive: true }); fs.rmSync(b, { recursive: true });
});
test("a gain is shown only when its lower bound is above zero, and the bar rises with the tries", () => {
  const none = new Array(300).fill(0), few = none.map((_, i) => (i < 3 ? 1 : 0)), many = none.map((_, i) => (i < 30 ? 1 : 0)), mixed = none.map((_, i) => (i < 12 ? 1 : i < 20 ? -1 : 0));
  assert.equal(gain(none, 0.01, 1).lower, 0); assert.equal(gain(few, 0.01, 1).lower, 0, "three sentences better are not a shown gain"); assert.ok(gain(many, 0.01, 1).lower > 0); assert.ok(gain(many, 0.0001, 1).lower > 0);
  assert.ok(!(gain(mixed, 0.01, 1).lower > 0), "twelve better and eight worse: not shown"); assert.equal(gain(many, 0.01, 1).draws, 1000); assert.equal(gain(many, 0.0001, 1).draws, 100000);
  assert.deepEqual(gain(many, 0.01, 5), gain(many, 0.01, 5), "one seed, the same bound");
});
test("shown worse: the whole interval below zero", () => { const d = new Array(300).fill(0); assert.equal(shownWorse(d, 1), false); assert.equal(shownWorse(d.map((_, i) => (i < 30 ? -1 : 0)), 1), true); assert.equal(shownWorse(d.map((_, i) => (i < 2 ? -1 : 0)), 1), false); });
test("a language is read again under other priors only where a file of its own, or of no one language, differs", () => {
  const stems = new Set(["aaa", "bbb"]); assert.equal(readsApart(["ud-parser-aaa-x.json.gz"], "aaa", stems), true); assert.equal(readsApart(["ud-parser-aaa-x.json.gz"], "bbb", stems), false); assert.equal(readsApart(["shared.json"], "bbb", stems), true); assert.equal(readsApart([], "aaa", stems), false);
});
test("the menu names tables and builders that are here, and no language", () => {
  const M = readMoves(path.join(HERE, "MOVES.tsv")); assert.ok(M.length >= 2);
  for (const t of M) { assert.ok(fs.existsSync(path.join(ROOT, t.table)) || t.breaks, `${t.table} is here`); assert.ok(["languages", "file"].includes(t.where)); assert.ok(t.target === "rule" || t.feeds.includes(t.target));
    for (const f of (t.fill ?? "").split(" ").filter((x) => x.startsWith("scripts/"))) assert.ok(fs.existsSync(path.join(ROOT, f)), `${f} is here`); if (t.target === "rule") assert.ok(t.breaks, "a table judged on the rule count says which rule"); }
});
test("no language is compared in the loop's code", () => { // the loop's own rule check: no string the code compares with is a language code any table of the menu holds
  const codes = new Set(readMoves(path.join(HERE, "MOVES.tsv")).flatMap((t) => languagesOf(ROOT, t))); assert.ok(codes.size > 50);
  for (const f of ["scripts/better.mjs", "eval/better/judge.mjs", "eval/better/lib.mjs", "eval/better/score.mjs"]) { const src = fs.readFileSync(path.join(ROOT, f), "utf8"); for (const q of ['"', "'", "`"]) for (const op of ["=== ", "!== ", "== ", "!= "]) { let at = 0; for (;;) { const i = src.indexOf(op + q, at); if (i < 0) break; const lit = src.slice(i + op.length + 1, src.indexOf(q, i + op.length + 1)); assert.ok(!codes.has(lit), `${f}: compared with the language code "${lit}"`); at = i + 1; } } }
});
