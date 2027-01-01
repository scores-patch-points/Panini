// defined-asks.test.mjs: an asking word is marked with what it asks after, as the dictionary defines it, in any language (adapters/text/negators.mjs definedAsks; reading.js asksAfter). The words are made up: no language's own is needed.
import test from "node:test"; import assert from "node:assert/strict"; import { definedAsks } from "../adapters/text/negators.mjs"; import { PACKS } from "../adapters/text/grammar-packs.js"; import { rowsOfFor } from "../reading.js";
const pron = (...g) => ({ pos: "pron", senses: g.map((x) => (typeof x === "string" ? { gloss: x } : x)) }), HELD = {
  aa: [pron("what? (which thing)")], bb: [pron("interrogative personal pronoun: who, whom")], cc: [pron("which one, what, which")], dd: [pron("which; that; who", "what")], ee: [pron({ of: "bb" })], ff: [pron({ of: "bb" }, "what, how?")], gg: [{ pos: "noun", senses: [{ gloss: "what" }] }], hh: [{ pos: "det", senses: [{ gloss: "what; what kind of" }] }], ii: [pron("we"), pron("what?")] };
const asked = definedAsks({ lexicon: { get: (w) => HELD[w] ?? null }, asks: PACKS.en.asks }), of = (form, lemma = form) => asked({ form, lemma });
test("the first English asking word its meaning opens with says what it asks after", () => { assert.deepEqual(["aa", "bb", "hh", "ii"].map((w) => of(w)), ["Nhum", "Hum", "Nhum", "Nhum"]); });
test("'which' settles nothing, and the next meaning is looked at", () => { assert.equal(of("cc"), null); assert.equal(of("dd"), "Nhum"); });
test("a form of another word is that one, unless it has a meaning of its own", () => { assert.equal(of("ee"), "Hum"); assert.equal(of("ff"), "Nhum"); assert.equal(of("zz", "aa"), "Nhum", "the base form, where the form is not held"); });
test("what is no pronoun, or is not held, says nothing", () => { assert.equal(of("gg"), null); assert.equal(of("zz"), null); });

const animacy = (R, text) => R.rowsOf(text).filter((r) => r.upos === "PRON").map((r) => String(r.feats).split("|").find((f) => f.startsWith("Animacy="))?.slice(8) ?? null);
const spa = await rowsOfFor("spa"), deu = await rowsOfFor("deu"), skip = spa.gap ?? deu.gap ?? (!spa.asked && "no dictionary on this machine") ?? false;
test("read whole, in Spanish and German", { skip: skip || false }, () => {
  assert.deepEqual(animacy(spa, "¿Qué es un lago?"), ["Nhum"]); assert.deepEqual(animacy(spa, "¿Quién es un médico?"), ["Hum"]); assert.deepEqual(animacy(spa, "¿Cuál es un lago?"), [null]);
  assert.deepEqual(animacy(deu, "Was ist ein See?"), ["Nhum"]); assert.deepEqual(animacy(deu, "Das ist alles, was ich weiß."), [null, null, null], "a relative one asks nothing");
});
test("a word that is asking or relative asks where it opens the sentence and stands by its head, and is marked so", { skip: deu.gap ?? false }, () => {
  const marks = (text) => deu.rowsOf(text).map((r) => String(r.feats).split("|").find((f) => f.startsWith("PronType=") && f.includes("Int"))).filter(Boolean);
  assert.deepEqual(marks("Was ist ein See?"), ["PronType=Int"]); assert.ok(!marks("Das ist alles, was ich weiß.").includes("PronType=Int"), "a relative clause is left as it was"); assert.ok(!marks("Wir hätten gerne was moderneres gehabt.").includes("PronType=Int"), "something, not what");
});
