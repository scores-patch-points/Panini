// A WORD DENIED IN ITS OWN LETTERS (reader/adapters/text/word-denial.js; tables/word-denial.json, scripts/build-word-denial.mjs)
import test from "node:test"; import assert from "node:assert/strict"; import { readFileSync } from "node:fs";
import { deniedWords, prepareDenial, weighDenial, letters } from "../adapters/text/word-denial.js"; import { permitted } from "../../scripts/fitting-trees.mjs"; import { rowsOfWithPaniniRoles } from "../reading.js";
// a made-up language: "ne-" in front denies a verb or an adjective; positive verbs are marked so
const T = prepareDenial({ word: { "dorat|VERB": [0, 40, 0], "zemam|VERB": [0, 9, 0], "pilat|VERB": [0, 6, 0], "nedorat|VERB": [0, 0, 7], "nepilam|VERB": [0, 0, 5], "nedoram|VERB": [0, 0, 4], "nezelat|VERB": [0, 0, 6], "nesti|VERB": [0, 12, 0], "sora|ADJ": [20, 0, 0], "tila|ADJ": [9, 0, 0], "nesora|ADJ": [0, 0, 4], "netila|ADJ": [0, 0, 3] }, verbForm: { "VERB|Fin": [0, 50, 12], "VERB|Inf": [0, 35, 0] } });
const read = (form, upos, feats = "_") => deniedWords(T, [{ id: 1, form, upos, feats, head: 0, deprel: "root" }])[0].feats;
test("a form the trees never met is denied where its letters say so, whatever its capitals", () => {
  assert.equal(read("nezemat", "VERB", "Person=3|VerbForm=Fin"), "Person=3|Polarity=Neg|VerbForm=Fin"); assert.equal(read("Nezemat", "VERB", "Polarity=Pos|VerbForm=Fin"), "Polarity=Neg|VerbForm=Fin");
  assert.equal(read("nezora", "ADJ", "Case=Nom"), "Case=Nom|Polarity=Neg"); assert.equal(read("zemat", "VERB", "VerbForm=Fin"), "Polarity=Pos|VerbForm=Fin");
});
test("a form met often one way keeps its reading, though its first letters look like a denial", () => assert.equal(read("nesti", "VERB", "VerbForm=Fin"), "Polarity=Pos|VerbForm=Fin"));
test("only polarity is set, only in a class the table holds, and with no table the rows are the same", () => {
  assert.equal(read("nezora", "NOUN", "Case=Nom"), "Case=Nom"); assert.equal(weighDenial(T, "nezora", "NOUN"), null);
  const rows = [{ id: 1, form: "nedorat", upos: "VERB", feats: "Number=Sing", head: 0, deprel: "root" }]; assert.equal(deniedWords(null, rows), rows); assert.equal(prepareDenial(undefined), null); assert.equal(deniedWords(T, rows)[0].feats, "Number=Sing|Polarity=Neg");
});
test("the letters are the last one to four and the first one to three, each only of a longer word", () => {
  assert.deepEqual(letters("Abcde"), { word: "abcde", last: ["e", "de", "cde", "bcde"], first: ["a", "ab", "abc"] }); assert.deepEqual(letters("ab"), { word: "ab", last: ["b"], first: ["a"] });
});
const table = JSON.parse(readFileSync(new URL("../../tables/word-denial.json", import.meta.url), "utf8"));
test("the filed table is no dealt control, and each language names its trees, their fitting part and a licence that allows release", () => {
  assert.equal(table.schema, "WordDenial@1"); assert.equal(table.control, undefined); assert.ok(Object.keys(table.languages).length > 0);
  for (const [stem, e] of Object.entries(table.languages)) { assert.ok(permitted(e.licence), stem); assert.ok(e.from.startsWith("UD_") && e.from.includes(": fitting ("), stem); for (const c of Object.values(e.word)) assert.ok(c.length === 3 && c.every((n) => Number.isInteger(n) && n >= 0) && c.some((n) => n > 0), stem); }
});
// with the codecs on disk: sentences written for this test
for (const [stem, text, at] of [["pes", "من کتاب را نخواندم.", 3], ["pes", "او نیامد.", 1]]) {
  const p = await rowsOfWithPaniniRoles(stem).catch(() => null), held = p?.rowsOf && !p.gap;
  test(`${stem}: a verb that writes its denial into itself is read as denied`, { skip: held ? false : `no codec for ${stem} here` }, () => { const r = p.rowsOf(text)[at]; assert.ok(String(r.feats).includes("Polarity=Neg"), `${r.form} ${r.upos} ${r.feats}`); });
}
