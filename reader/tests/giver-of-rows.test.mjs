import test from "node:test"; import assert from "node:assert/strict";
delete process.env.PANINI_SAYING;
const { giverOfRows, giverOptionsFor } = await import("../organs/givers.js");
const row = (id, form, lemma, upos, head, deprel, feats = "_") => ({ id, form, lemma, upos, feats, head, deprel });
// "Maria said the shop is closed."
const reported = [row(1, "Maria", "Maria", "PROPN", 2, "nsubj"), row(2, "said", "say", "VERB", 0, "root"), row(3, "the", "the", "DET", 4, "det"), row(4, "shop", "shop", "NOUN", 6, "nsubj"), row(5, "is", "be", "AUX", 6, "cop"), row(6, "closed", "closed", "ADJ", 2, "ccomp"), row(7, ".", ".", "PUNCT", 2, "punct")];
// "The shop is closed."
const plain = [row(1, "The", "the", "DET", 2, "det"), row(2, "shop", "shop", "NOUN", 4, "nsubj"), row(3, "is", "be", "AUX", 4, "cop"), row(4, "closed", "closed", "ADJ", 0, "root"), row(5, ".", ".", "PUNCT", 4, "punct")];

test("a reported line gives its named giver, and says which lists the language had", () => {
  const g = giverOfRows(reported, "eng"); assert.equal(g.who, "Maria"); assert.ok(g.rung >= 3); assert.deepEqual(g.lists, { attributors: true, firstPerson: true, saying: !!giverOptionsFor("eng").saying });   // the verbs of saying are not shipped (givers.js sayingVerbs): the label says whether this machine has them
});
test("a plain line is the text's own", () => { const g = giverOfRows(plain, "eng"); assert.equal(g.rung, 0); assert.equal(g.who, "the text"); });
test("a language with no lists says so (a typed gap), and the English-only verb list is not applied to it", () => {
  const o = giverOptionsFor("zzz"); assert.equal(o.saying, null); const g = giverOfRows(reported, "zzz"); assert.deepEqual(g.lists, { attributors: false, firstPerson: false, saying: false });
});

test("a written doer outranks a first person guessed on the verb; a plural and an unsaid doer keep it", async () => {
  const { ladderOf } = await import("../organs/givers.js"), row = (id, form, upos, feats, head, deprel) => ({ id, form, lemma: form, upos, feats, head, deprel });
  const top = (rows) => ladderOf(rows).at(-1);
  assert.equal(top([row(1, "Sally", "PROPN", "_", 2, "nsubj"), row(2, "left", "VERB", "Number=Sing|Person=1", 0, "root")]).rung, 0);
  assert.equal(top([row(1, "Salí", "VERB", "Number=Sing|Person=1", 0, "root")]).person, "1");
  assert.equal(top([row(1, "españoles", "NOUN", "Number=Plur", 2, "nsubj"), row(2, "comemos", "VERB", "Number=Plur|Person=1", 0, "root")]).person, "1");
  assert.equal(top([row(1, "I", "PRON", "Person=1", 2, "nsubj"), row(2, "left", "VERB", "Number=Sing|Person=1", 0, "root")]).person, "1");
});
