// FIRSTPERSON-PREREG.md (tekne): a listed first-person word does not count where the parser marks it a possessive particle ("Lydia's eloping"); real first-person pronouns still do.
import test from "node:test"; import assert from "node:assert/strict";
import { ladderOf } from "../organs/givers.js";
const mine = new Set(["'s", "’s", "i", "my", "me", "we", "us", "mine"]);
const R = (...r) => r.map(([form, upos, head, deprel], i) => ({ id: i + 1, form, lemma: form.toLowerCase(), upos, feats: "_", head, deprel }));
const last = (rows) => ladderOf(rows, null, { mine }).at(-1);
test("a possessive particle is not the speaker's own word", () => {
  const t = last(R(["Lydia", "PROPN", 3, "nmod:poss"], ["’s", "PART", 1, "case"], ["eloping", "NOUN", 0, "root"], ["with", "ADP", 5, "case"], ["Wickham", "PROPN", 3, "nmod"]));
  assert.equal(t.rung, 0); assert.equal(t.person, undefined);
});
test("a first-person pronoun still holds the floor", () => {
  for (const w of ["I", "my", "me", "we", "us"]) { const t = last(R([w, "PRON", 2, "nsubj"], ["agree", "VERB", 0, "root"])); assert.equal(t.rung, 2, w); assert.equal(t.person, "1", w); }
});
test("let's: the contracted 'us' is still the speaker's when the parser marks it a pronoun", () => {
  const t = last(R(["Let", "VERB", 0, "root"], ["'s", "PRON", 1, "obj"], ["go", "VERB", 1, "xcomp"])); assert.equal(t.person, "1");
});
