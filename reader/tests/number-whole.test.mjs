// A NUMBER WHOLE ACROSS ITS SPACE (ud-tokenize.js, 2027-01-01). The fault: the cut parted at every space, so "2 428 km" became the number 2 and a noun 428, in languages whose trees write "10 000" as one word.
import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs";
import { loadTokenizer, tokenizeWith, numberPartsOf, numbersStayWhole, trainTokenizer } from "../adapters/text/ud-tokenize.js";
const S = (...forms) => ({ tokens: forms.map((form) => ({ form })) }), cut = (t, numberParts) => tokenizeWith(loadTokenizer({ schema: "UDTokenizer@1" }, { pieces: null, numberParts }), t).map((x) => x.form), W = { whole: 9, apart: 0 }, A = { whole: 0, apart: 9 };
test("the count: one word, or parts that stand side by side", () => {
  assert.deepEqual(numberPartsOf([S("Ils", "sont", "10 000", "."), S("11 313,2", "euros"), S("1\u202f500\u00a0000")]), { whole: 3, apart: 0 });
  assert.deepEqual(numberPartsOf([S("Die", "33", "000", "Büros"), S("78", "500,5")]), { whole: 0, apart: 2 });
  assert.deepEqual(numberPartsOf([S("1985", "000"), S("12", "34"), S("en", "1999", "300")]), { whole: 0, apart: 0 }); });
test("five or more, and nine in ten: few or divided trees decide nothing", () => { assert.ok(numbersStayWhole({ whole: 154, apart: 0 })); for (const c of [null, { whole: 4, apart: 0 }, { whole: 11, apart: 6 }, { whole: 0, apart: 38 }]) assert.ok(!numbersStayWhole(c)); });
test("kept whole where the trees do, with every kind of space and a part after a comma", () => {
  assert.deepEqual(cut("Il mesure 2 428 km, soit 1\u202f500\u00a0000 pas.", W), ["Il", "mesure", "2 428", "km", ",", "soit", "1\u202f500\u00a0000", "pas", "."]);
  assert.deepEqual(cut("(10 000) 11 313,2 e", W), ["(", "10 000", ")", "11 313,2", "e"]);
  const t = "Yli 95 000 ihmistä", x = tokenizeWith(loadTokenizer({ numberParts: W }, { pieces: null }), t)[1]; assert.equal(t.slice(x.start, x.end), "95 000", "its place in the text is its own"); });
test("what stays as it was", () => {
  const t = "Die 33 000 Büros"; assert.deepEqual(cut(t, A), t.split(" ")); assert.deepEqual(cut(t, null), t.split(" "), "a language nothing was counted for");
  for (const s of ["en 1999 300 hommes", "12 34", "3 1000", "2,5 300", "de 10 à 300", "12  345", "12\n345"]) assert.deepEqual(cut(s, W), s.match(/\S+/g), s); });
test("the table that is held, and a prior that counts its own", () => {
  const L = JSON.parse(fs.readFileSync(new URL("../../tables/number-parts.json", import.meta.url), "utf8")).languages;
  assert.deepEqual(Object.keys(L).filter((k) => numbersStayWhole(L[k])), ["fin", "fra", "lav"]); for (const e of Object.values(L)) assert.match(e.licence, /^CC BY(-SA)? \d/);
  assert.deepEqual(trainTokenizer([S("10 000", "x")]).numberParts, { whole: 1, apart: 0 }); });
