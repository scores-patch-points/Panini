// relation-and-class.test.mjs: a word whose relation and class cannot both be right is read by the one with the evidence (adapters/text/relation-and-class.js). Made-up words: nothing leans on a language.
import test from "node:test"; import assert from "node:assert/strict"; import { settledClasses, countSubjectForms } from "../adapters/text/relation-and-class.js";
const r = (id, form, upos, head, deprel, feats = "_") => ({ id, form, lemma: form, upos, feats, head, deprel }), lexicon = { form: { "er|SCONJ": "er\t_", "er|AUX": "ver\tVerbForm=Fin", "blo|ADJ": "blo\tDegree=Pos", "gru|VERB": "gru\tVerbForm=Fin", "gru|ADJ": "gru\tDegree=Pos" } }, subjects = { forms: { "-el": [11, 0] }, beside: "expl:subj", cops: { er: [9, 0] } }, go = (rows, s = subjects) => settledClasses(rows, { lexicon, subjects: s });
test("a word hung as the copula is the helper the trees met, not a joining word", () => {
  const x = go([r(1, "fug", "NOUN", 3, "nsubj"), r(2, "er", "SCONJ", 3, "cop"), r(3, "gul", "ADJ", 0, "root")])[1]; assert.deepEqual([x.upos, x.lemma, x.feats], ["AUX", "ver", "VerbForm=Fin"]);
  assert.equal(go([r(1, "er", "SCONJ", 2, "mark"), r(2, "gul", "ADJ", 0, "root")])[0].upos, "SCONJ", "where it joins, it joins"); assert.equal(go([r(1, "om", "SCONJ", 2, "cop"), r(2, "gul", "ADJ", 0, "root")])[0].upos, "SCONJ", "never met as a helper: left");
});
test("a word met only as describing, with a copula and nothing it is done to, describes", () => {
  const rows = (w, h = "er", feats = "VerbForm=Fin") => [r(1, "fug", "NOUN", 3, "nsubj:pass"), r(2, h, "AUX", 3, "aux:pass"), r(3, w, "VERB", 0, "root", feats)], x = go(rows("blo")); assert.deepEqual(x.map((k) => [k.upos, k.deprel]), [["NOUN", "nsubj"], ["AUX", "cop"], ["ADJ", "root"]]);
  assert.equal(go(rows("gru"))[2].upos, "VERB", "met as a verb: left"); assert.equal(go(rows("blo", "verd"))[2].upos, "VERB", "the helper is no copula: left"); assert.equal(go(rows("blo", "er", "VerbForm=Part"))[2].upos, "VERB", "a participle is a doing"); assert.equal(go(rows("blo"), null)[2].upos, "VERB", "no table: left");
});
test("a name before what is said, in a clause with a copula and no subject, is its subject", () => {
  const Q = [r(1, "er", "AUX", 3, "cop"), r(2, "Otto", "X", 3, "amod"), r(3, "blo", "ADJ", 0, "root")]; assert.equal(go(Q)[1].deprel, "nsubj");
  assert.equal(go([r(1, "fug", "NOUN", 4, "nsubj"), r(2, "er", "AUX", 4, "cop"), r(3, "Otto", "X", 4, "amod"), r(4, "blo", "ADJ", 0, "root")])[2].deprel, "amod", "it has a subject: left");
});
test("a pronoun that is always the subject is no object", () => {
  const Q = (w, ...more) => [...more, r(2, "dor", "VERB", 0, "root", "VerbForm=Fin"), r(3, w, "PRON", 2, "obj")]; assert.equal(go(Q("-el", r(1, "Mina", "PROPN", 2, "nsubj"))).at(-1).deprel, "expl:subj"); assert.equal(go(Q("-el")).at(-1).deprel, "nsubj"); assert.equal(go(Q("la")).at(-1).deprel, "obj", "one the trees do not have so: left");
  const many = (w, d, n) => Array.from({ length: n }, () => [r(1, "Mina", "PROPN", 2, "nsubj"), r(2, "dor", "VERB", 0, "root"), r(3, w, "PRON", 2, d)]), T = countSubjectForms([...many("-el", "expl:subj", 6), ...many("vu", "nsubj", 20), ...many("vu", "obj", 1), ...many("tu", "nsubj", 4)]); assert.deepEqual(Object.keys(T.forms), ["-el"], "met once as object, or too seldom: not kept");
});
