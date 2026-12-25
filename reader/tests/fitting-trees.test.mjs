// fitting-trees.test.mjs: no table builder is handed a held-out sentence (scripts/fitting-trees.mjs, bank/HELD-OUT.tsv). The treebanks here are made up in a temporary folder; no real tree is read.
import { test } from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs"; import os from "node:os"; import path from "node:path";
import crypto from "node:crypto";
import { fittingTrees, heldOut, licenceOf, permitted, nonCommercial, sentenceKey, vault, WHOLE, TENTH } from "../../scripts/fitting-trees.mjs";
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
test("a licence that forbids commercial use is not permitted, and a pool with one such member is refused at the door", () => {
  const n = bank("UD_Made-NC", { "n-ud-train.conllu": ["n"] }, "Attribution-NonCommercial-ShareAlike 4.0 International"), a = bank("UD_Made-C", { "c-ud-train.conllu": ["c"] });
  assert.equal(licenceOf(n), "CC BY-NC-SA 4.0"); assert.ok(!permitted(licenceOf(n))); assert.ok(nonCommercial(licenceOf(n))); assert.ok(!permitted("unknown")); assert.ok(permitted("CC BY 4.0")); assert.ok(!nonCommercial("CC BY 4.0"));
  assert.throws(() => fittingTrees(`${a},${n}`, { held: none }), /non-commercial trees are handed out only for a table labelled non-commercial/);
});
// THE THREE PLANTED FAULTS (the board's mark, 2026-12-25): each must be refused with an error, nothing handed out
const ided = (name, files, licence = "Attribution-ShareAlike 4.0 International") => { const d = path.join(tmp, name); fs.mkdirSync(d); for (const [f, list] of Object.entries(files)) fs.writeFileSync(path.join(d, f), list.map(([id, w]) => `# sent_id = ${id}\n# text = ${w}\n1\t${w}\t${w}\tNOUN\t_\t_\t0\troot\t_\t_\n`).join("\n") + "\n"); fs.writeFileSync(path.join(d, "LICENSE.txt"), `Creative Commons ${licence}\n`); return d; };
const hash = (t) => crypto.createHash("sha256").update(t).digest("hex"), twelve = Array.from({ length: 12 }, (_, i) => [`s${i}`, `w${i}x`]);
test("planted fault 1, a non-commercial licence: refused for an ordinary table, handed out only to a table that says it is non-commercial, and labelled so", () => {
  const n = ided("UD_Planted-NC", { "p-ud-train.conllu": twelve }, "Attribution-NonCommercial-ShareAlike 4.0 International");
  assert.throws(() => fittingTrees(n, { held: none }), /non-commercial/);
  const F = fittingTrees(n, { held: none, nonCommercial: true }); assert.equal(F.licence, "CC BY-NC-SA 4.0"); assert.equal(F.nonCommercial, true); assert.ok(F.count.includes("w3x"));
  const u = ided("UD_Planted-Unknown", { "u-ud-train.conllu": twelve }, "All rights reserved"); assert.throws(() => fittingTrees(u, { held: none }), /not handed out/); assert.throws(() => fittingTrees(u, { held: none, nonCommercial: true }), /not handed out/, "no caller's word opens an unknown licence");
  assert.equal(fittingTrees(ided("UD_Planted-Free", { "f-ud-train.conllu": twelve }), { held: none }).nonCommercial, false);
});
test("planted fault 2, a held-out file under another name: refused by its sentence ids, whatever it is called", () => {
  const held = new Map([["UD_Real-One", { file: "real-ud-test.conllu", rule: WHOLE, ids: hash(twelve.map((x) => x[0]).join("\n")) }]]);
  assert.throws(() => fittingTrees(ided("UD_Planted-Renamed", { "x-ud-train.conllu": twelve }), { held }), /holds the held-out sentences of UD_Real-One/);
  assert.throws(() => fittingTrees(ided("UD_Planted-AsDev", { "y-ud-train.conllu": [["a", "aa"]], "y-ud-dev.conllu": twelve }), { held }), /holds the held-out sentences of UD_Real-One/);
  assert.throws(() => fittingTrees(ided("UD_Planted-Sole", { "z-ud-test.conllu": twelve }), { held }), /holds the held-out sentences of UD_Real-One/);
  const tenth = new Map([["UD_Real-Tenth", { file: "t-ud-test.conllu", rule: TENTH, ids: hash(twelve.filter((_, i) => i % 10 === 9).map((x) => x[0]).join("\n")) }]]);
  assert.throws(() => fittingTrees(ided("UD_Planted-Tenth", { "t-ud-train.conllu": twelve }), { held: tenth }), /holds the held-out tenth of UD_Real-Tenth/);
  assert.ok(fittingTrees(ided("UD_Planted-Honest", { "h-ud-train.conllu": twelve.slice(0, 9) }), { held }).count.includes("w3x"), "other sentences are handed out");
});
test("planted fault 3, a vault sentence copied into a fitting file: refused wherever it stands, and the sentence is not named", () => {
  const vaulted = new Set([sentenceKey("s7", "w7x")]), d = ided("UD_Planted-Vault", { "v-ud-train.conllu": twelve });
  assert.throws(() => fittingTrees(d, { held: none, vaulted }), (e) => /holds 1 vault sentence/.test(e.message) && !e.message.includes("w7x"));
  assert.throws(() => fittingTrees(ided("UD_Planted-VaultDev", { "d-ud-train.conllu": [["a", "aa"]], "d-ud-dev.conllu": twelve }), { held: none, vaulted }), /vault sentence/);
  assert.ok(fittingTrees(d, { held: none, vaulted: new Set([sentenceKey("s7", "another text")]) }).count.includes("w7x"), "the same id with another text is another sentence");
  assert.ok(fittingTrees(ided("UD_Planted-VaultTenth", { "q-ud-test.conllu": twelve }), { held: none, vaulted: new Set([sentenceKey("s9", "w9x")]) }).count.includes("w3x"), "a vault sentence in the held-out tenth is never handed out, so nothing is refused");
  assert.ok(vault().size > 0, "the vault on file lists sentences"); for (const k of [...vault()].slice(0, 50)) assert.equal(k.length, 12);
});
test("fit and select: the scoreboard's parts of the same trees; count and weigh are as they were", () => {
  const F = fittingTrees(ided("UD_Parts-Dev", { "a-ud-train.conllu": twelve, "a-ud-dev.conllu": [["d0", "dv0"]], "a-ud-test.conllu": [["t0", "HELD"]] }), { held: none }); assert.equal(F.fit, F.count); assert.equal(F.select, F.weigh); assert.ok(!F.fit.includes("HELD") && !F.select.includes("HELD"));
  const G = fittingTrees(ided("UD_Parts-NoDev", { "b-ud-train.conllu": twelve }), { held: none }); for (let i = 0; i < 12; i++) { assert.equal(G.fit.includes(`w${i}x`), i % 10 < 8, `fit ${i}`); assert.equal(G.select.includes(`w${i}x`), i % 10 === 8, `select ${i}`); assert.ok(G.count.includes(`w${i}x`)); }
  const S = fittingTrees(ided("UD_Parts-Sole", { "c-ud-test.conllu": twelve }), { held: none }); for (let i = 0; i < 12; i++) { assert.equal(S.fit.includes(`w${i}x`), i % 10 < 8); assert.equal(S.select.includes(`w${i}x`), i % 10 === 8); assert.equal(S.count.includes(`w${i}x`), i % 10 !== 9); }
});
test("the manifest on file: every row names a rule this reader knows, and no fitting file", () => {
  for (const [t, h] of heldOut()) { assert.ok([WHOLE, TENTH].includes(h.rule), t); assert.ok(h.file.endsWith(".conllu") && !h.file.endsWith("-ud-train.conllu"), t); assert.ok(h.sentences > 0, t); }
});
test("no table builder opens a treebank file itself", () => {
  for (const b of ["build-word-sorts", "build-predicate-witness", "build-short-sayings", "build-understood-subject"]) { const src = fs.readFileSync(new URL(`../../scripts/${b}.mjs`, import.meta.url), "utf8"); assert.ok(src.includes("fittingTrees("), b); assert.ok(!src.includes('.conllu'), `${b} names a treebank file`); }
});
