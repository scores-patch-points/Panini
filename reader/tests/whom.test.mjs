// a pronoun is an alias on loan; what someone goes by is only what the text pointed at them with
import test from "node:test"; import assert from "node:assert/strict"; import { kindOf } from "../adapters/text/whom.js"; import { unmetPronouns, unmetAt, asSomeoneElse } from "../adapters/text/word-sorts.js";
const P = (feats, x = {}) => ({ upos: "PRON", feats, ...x });
test("kinds are read off the word, and I and you have none", () => { assert.equal(kindOf(P("Gender=Fem|Number=Sing|Person=3")), "Fem"); assert.equal(kindOf(P("Number=Plur|Person=3")), "they"); assert.equal(kindOf(P("Number=Sing|Person=1")), null); assert.equal(kindOf(P("Gender=Neut|Number=Sing|Person=3")), null); });
test("a pronoun the trees never met is someone else, of its own kind", () => {
  const model = { lexicon: { form: { "he|PRON": 1, "i|PRON": 1 } } }, dict = { xe: [{ kind: "lemma", pos: ["pron"] }], he: [{ kind: "lemma", pos: ["pron"] }], doe: [{ kind: "lemma", pos: ["noun"] }], ya: [{ kind: "form-of", pos: ["pron"] }] }, u = unmetPronouns(model, { get: (w) => dict[w] ?? null });
  assert.deepEqual(["xe", "Xe", "he", "doe", "ya"].map(u), [true, true, false, false, false]);
  const r = asSomeoneElse({ form: "xyr", upos: "NOUN", feats: "Number=Sing", deprel: "det" }); assert.equal(r.deprel, "nmod:poss"); assert.equal(kindOf(r), "unmet");
});
test("a noun with an article is no pronoun, and a determiner is left alone", () => { const u = () => true; assert.deepEqual([...unmetAt(["a", "tone"], ["DET", "NOUN"], u)], []); assert.deepEqual([...unmetAt(["told", "zir"], ["VERB", "NOUN"], u)], [0, 1]); assert.deepEqual([...unmetAt(["наш"], ["DET"], u)], []); });
