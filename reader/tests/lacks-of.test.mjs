// A lack is a VOID nobody asked about: "I want tea". lacksOf(rows, lemmas) reads it off the parse, with the verbs handed in from the language's table. Most of these are sentences where there is none.
import test from "node:test"; import assert from "node:assert/strict";
import { lacksOf, showLack } from "../adapters/text/lacks-of.js";
const W = new Set(["want", "need", "volere"]);
const row = (id, form, lemma, upos, head, deprel, feats = "_") => ({ id, form, lemma, upos, head, deprel, feats });
const tea = (extra = [], over = {}) => [row(1, "I", "I", "PRON", 2, "nsubj", "Person=1"), { ...row(2, "want", "want", "VERB", 0, "root", "Tense=Pres"), ...over }, row(3, "tea", "tea", "NOUN", 2, "obj"), ...extra];
const n = (rows) => lacksOf(rows, W).length;
test("I want tea: one hole, mine, and the thing is tea", () => {
  const [l] = lacksOf(tea(), W);
  assert.equal(l.verb, "want"); assert.equal(l.who, "I"); assert.equal(l.what, "tea"); assert.equal(l.asked, false);
});
test("I want to move to Lisbon: the thing wanted is the whole inner clause", () => {
  const rows = [row(1, "I", "I", "PRON", 2, "nsubj"), row(2, "want", "want", "VERB", 0, "root"), row(3, "to", "to", "PART", 4, "mark"), row(4, "move", "move", "VERB", 2, "xcomp"), row(5, "to", "to", "ADP", 6, "case"), row(6, "Lisbon", "Lisbon", "PROPN", 4, "obl"), row(7, ".", ".", "PUNCT", 2, "punct")];
  assert.equal(lacksOf(rows, W)[0].what, "to move to Lisbon");
});
test("no subject, first person on the verb (voglio un caffè): the lack is the speaker's", () => {
  const rows = [row(1, "Voglio", "volere", "VERB", 0, "root", "Person=1|Tense=Pres"), row(2, "un", "uno", "DET", 3, "det"), row(3, "caffè", "caffè", "NOUN", 1, "obj")];
  const [l] = lacksOf(rows, W); assert.equal(l.who, null); assert.equal(l.person, "1"); assert.equal(l.what, "un caffè");
});
test("I have tea: nothing is missing", () => assert.equal(n(tea([], { lemma: "have", form: "have" })), 0));
test("I don't want tea: no hole", () => assert.equal(n(tea([row(4, "n't", "not", "PART", 2, "advmod", "Polarity=Neg")])), 0));
test("I wanted tea: it may have been filled since", () => assert.equal(n(tea([], { feats: "Tense=Past" })), 0));
test("past marked on the auxiliary: the same", () => assert.equal(n(tea([row(4, "did", "do", "AUX", 2, "aux", "Tense=Past")], { feats: "_" })), 0));
test("if I want tea: not asserted", () => assert.equal(n(tea([row(4, "if", "if", "SCONJ", 2, "mark")], {})), 0));
test("she said she wants tea: held by somebody's saying, not opened as hers to fill", () => {
  const rows = [row(1, "She", "she", "PRON", 2, "nsubj"), row(2, "said", "say", "VERB", 0, "root"), row(3, "she", "she", "PRON", 4, "nsubj"), row(4, "wants", "want", "VERB", 2, "ccomp"), row(5, "tea", "tea", "NOUN", 4, "obj")];
  assert.equal(n(rows), 0);
});
test("do you want tea?: that is a question, and questions have their own door", () => assert.equal(n(tea([row(4, "?", "?", "PUNCT", 2, "punct")])), 0));
test("I want: nothing is named, so there is no shape to hold open", () => assert.equal(n(tea().slice(0, 2)), 0));
test("I want tea and she needs a lawyer: two holes", () => {
  const rows = tea([row(4, "and", "and", "CCONJ", 6, "cc"), row(5, "she", "she", "PRON", 6, "nsubj"), row(6, "needs", "need", "VERB", 2, "conj"), row(7, "a", "a", "DET", 8, "det"), row(8, "lawyer", "lawyer", "NOUN", 6, "obj")]);
  const ls = lacksOf(rows, W); assert.deepEqual(ls.map((l) => [l.who, l.what]), [["I", "tea"], ["she", "a lawyer"]]);
});
test("with no verbs for the language there is nothing: a typed gap, never English by default", () => assert.equal(lacksOf(tea(), new Set()).length, 0));
test("it prints as a hole", () => { const s = showLack(lacksOf(tea(), W)[0]); assert.match(s, /▢/); assert.match(s, /tea/); assert.match(s, /not asked/); });
// some treebanks file a modal want as an auxiliary of what is wanted (Italian: voglio imparare). the lack is the same.
const polish = (auxFeats = "Person=1|Tense=Pres", extra = []) => [row(1, "Voglio", "volere", "AUX", 2, "aux", auxFeats), row(2, "imparare", "imparare", "VERB", 0, "root", "VerbForm=Inf"), row(3, "il", "il", "DET", 4, "det"), row(4, "polacco", "polacco", "NOUN", 2, "obj"), ...extra];
test("want as an auxiliary: voglio imparare il polacco", () => {
  const [l] = lacksOf(polish(), W); assert.equal(l.verb, "volere"); assert.equal(l.person, "1"); assert.equal(l.what, "imparare il polacco"); assert.equal(l.who, null);
});
test("want as an auxiliary, past: no hole", () => assert.equal(n(polish("Person=1|Tense=Imp")), 0));
test("want as an auxiliary, negated: no hole", () => assert.equal(n(polish(undefined, [row(5, "non", "non", "ADV", 2, "advmod", "Polarity=Neg")])), 0));
