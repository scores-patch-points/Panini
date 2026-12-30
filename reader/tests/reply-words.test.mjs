// reply-words.test.mjs: what a saying is by its own words, and the word a language has for a move of talk, off the table built from the dictionary's definitions.
import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs"; import { wordFor } from "../organs/reply-words.mjs";
test("thanks, a greeting and a leaving are heard where the saying opens with them, the longest run first and as it was said", () => {
  assert.equal(wordFor("spa", "¡Gracias!").hears.is, "thanks"); assert.deepEqual([wordFor("spa", "Buenos días, Ana.").hears.is, wordFor("spa", "Buenos días, Ana.").hears.words], ["greeting", "Buenos días"]); assert.equal(wordFor("eng", "Thank you.").hears.is, "thanks"); assert.equal(wordFor("eng", "Goodbye.").hears.is, "leaving");
});
test("FALSIFIER: a word that only stands later, a plain claim, and a name off the object's own prototype are not heard; a language with no table is a gap", () => {
  assert.equal(wordFor("eng", "Ana said thank you.").hears, null); assert.equal(wordFor("eng", "Rex is a dog.").hears, null); assert.equal(wordFor("eng", "constructor").hears, null); assert.equal(wordFor("eng", "").hears, null);
  assert.equal(wordFor("zz-none", "x").gap, "no_reply_words"); assert.equal(wordFor("toString", "x").gap, "no_reply_words");
});
test("every word she may say carries the definition it was taken by; none is without one", () => {
  const L = JSON.parse(fs.readFileSync(new URL("../../tables/reply-words.json", import.meta.url), "utf8")).languages; let n = 0;
  for (const [code, x] of Object.entries(L)) for (const [move, s] of Object.entries(x.says ?? {})) { n++; assert.ok(s.word && s.gloss, `${code} ${move}`); }
  assert.ok(n > 0);
});
