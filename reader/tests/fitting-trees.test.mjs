// fitting-trees.test.mjs: no table builder is handed a held-out sentence (scripts/fitting-trees.mjs, bank/HELD-OUT.tsv). The treebanks here are made up in a temporary folder; no real tree is read.
import { test } from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs"; import os from "node:os"; import path from "node:path";
import { fittingTrees, heldOut, licenceOf, permitted, WHOLE, TENTH } from "../../scripts/fitting-trees.mjs";
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "fitting-")), sent = (w) => `# text = ${w}\n1\t${w}\t${w}\tNOUN\t_\t_\t0\troot\t_\t_\n`;
const bank = (name, files, licence = "Attribution-ShareAlike 4.0 International") => { const d = path.join(tmp, name); fs.mkdirSync(d); for (const [f, words] of Object.entries(files)) fs.writeFileSync(path.join(d, f), words.map(sent).join("\n") + "\n"); fs.writeFileSync(path.join(d, "LICENSE.txt"), `Creative Commons ${licence}\n`); return d; };
const none = new Map();
test("a treebank with a train file: counted from train, weighed on dev, and its test file is never read", () => {
  const d = bank("UD_Made-Up", { "x-ud-train.conllu": ["tr0", "tr1"], "x-ud-dev.conllu": ["dv0"], "x-ud-test.conllu": ["HELD"] }), F = fittingTrees(d, { held: none });
  assert.ok(F.count.includes("tr1") && F.weigh.includes("dv0")); assert.ok(!F.count.includes("HELD") && !F.weigh.includes("HELD")); assert.deepEqual(F.parts, { count: "train", weigh: "dev" }); assert.equal(F.name, "UD_Made-Up");
});
test("a treebank with one file: every tenth sentence (index mod 10 = 9) is kept out of both", () => {
  const d = bank("UD_Made-Sole", { "y-ud-test.conllu": Array.from({ length: 20 }, (_, i) => `w${i}x`) }), F = fittingTrees(d, { held: none });
  for (let i = 0; i < 20; i++) assert.equal(F.count.includes(`w${i}x`), i % 10 !== 9, `sentence ${i}`); assert.equal(F.count, F.weigh);
});
test("a folder the manifest names: its held-out file asked for as a fitting file is refused", () => {
  const d = bank("UD_Made-Wrong", { "z-ud-train.conllu": ["a"], "z-ud-test.conllu": ["b"] });
  assert.throws(() => fittingTrees(d, { held: new Map([["UD_Made-Wrong", { file: "z-ud-train.conllu", rule: WHOLE }]]) }), /held out/);
  const sole = bank("UD_Made-Whole", { "q-ud-test.conllu": ["a", "b"] }); assert.throws(() => fittingTrees(sole, { held: new Map([["UD_Made-Whole", { file: "q-ud-test.conllu", rule: WHOLE }]]) }), /held out whole/);
});
test("several treebanks of one language are pooled, and the pool's licence names every member's", () => {
  const a = bank("UD_Made-A", { "a-ud-train.conllu": ["aa"] }), b = bank("UD_Made-B", { "b-ud-test.conllu": ["bb0", "bb1"] }, "Attribution 4.0 International"), F = fittingTrees(`${a},${b}`, { held: none });
  assert.ok(F.count.includes("aa") && F.count.includes("bb1")); assert.equal(F.licence, "CC BY-SA 4.0 + CC BY 4.0"); assert.ok(permitted(F.licence));
});
test("a licence that forbids commercial use is not permitted, and a pool with one such member is not", () => {
  const n = bank("UD_Made-NC", { "n-ud-train.conllu": ["n"] }, "Attribution-NonCommercial-ShareAlike 4.0 International"), a = bank("UD_Made-C", { "c-ud-train.conllu": ["c"] });
  assert.equal(licenceOf(n), "CC BY-NC-SA 4.0"); assert.ok(!permitted(licenceOf(n))); assert.ok(!permitted(fittingTrees(`${a},${n}`, { held: none }).licence)); assert.ok(!permitted("unknown")); assert.ok(permitted("CC BY 4.0"));
});
test("the manifest on file: every row names a rule this reader knows, and no fitting file", () => {
  for (const [t, h] of heldOut()) { assert.ok([WHOLE, TENTH].includes(h.rule), t); assert.ok(h.file.endsWith(".conllu") && !h.file.endsWith("-ud-train.conllu"), t); assert.ok(h.sentences > 0, t); }
});
test("no table builder opens a treebank file itself", () => {
  for (const b of ["build-word-sorts", "build-predicate-witness", "build-short-sayings", "build-understood-subject"]) { const src = fs.readFileSync(new URL(`../../scripts/${b}.mjs`, import.meta.url), "utf8"); assert.ok(src.includes("fittingTrees("), b); assert.ok(!src.includes('.conllu'), `${b} names a treebank file`); }
});
