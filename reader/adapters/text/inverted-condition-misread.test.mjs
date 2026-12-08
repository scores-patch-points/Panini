// The shapes the real English parser gave these sentences (grammar-ud:en, 2026-12-07), cut to the rows that decide.
import { test } from "node:test";
import assert from "node:assert/strict";
import { invertedCondition, helperReadAsMain } from "./inverted-condition.js";

const PAST = "Mood=Ind|Tense=Past|VerbForm=Fin", WOULD = "VerbForm=Fin";
// [form, lemma, upos, head, deprel, feats]
const rows = (spec) => spec.map(([form, lemma, upos, head, deprel, feats = "_"], i) => ({ id: i + 1, form, lemma, upos, head, deprel, feats }));

const KING = rows([["Had", "have", "VERB", 0, "root", PAST], ["king", "king", "NOUN", 1, "obj"], ["come", "come", "VERB", 1, "xcomp", "VerbForm=Inf"], ["city", "city", "NOUN", 5, "nsubj"], ["fallen", "fall", "VERB", 1, "parataxis"], ["would", "would", "AUX", 5, "aux", WOULD]]);
const FACTORY = rows([["Were", "be", "AUX", 2, "cop", PAST], ["factory", "factory", "NOUN", 0, "root"], ["hundreds", "hundred", "NOUN", 4, "nsubj"], ["lose", "lose", "VERB", 2, "conj"], ["would", "would", "AUX", 4, "aux", WOULD]]);
const RESIGN = rows([["Were", "be", "AUX", 3, "cop", PAST], ["she", "she", "PRON", 3, "nsubj"], ["resign", "resign", "VERB", 0, "root"], ["board", "board", "NOUN", 5, "nsubj"], ["collapse", "collapse", "VERB", 3, "conj"], ["would", "would", "AUX", 5, "aux", WOULD]]);
const BUT = rows([["But", "but", "CCONJ", 2, "cc"], ["had", "have", "VERB", 0, "root", PAST], ["bridge", "bridge", "NOUN", 2, "obj"], ["nobody", "nobody", "PRON", 5, "nsubj"], ["died", "die", "VERB", 2, "parataxis"], ["would", "would", "AUX", 5, "aux", WOULD]]);

test("a condition the parser read as someone having something is not stated", () => {
  assert.equal(helperReadAsMain(1, KING), true);
  assert.equal(invertedCondition(1, KING), true);
  assert.equal(invertedCondition(2, BUT), true, "after a 'but'");
});
test("'were' hung on the subject, or before it beside a coordinated clause", () => {
  assert.equal(invertedCondition(2, FACTORY), true);
  assert.equal(invertedCondition(3, RESIGN), true);
});

const HUNG = rows([["Were", "be", "AUX", 2, "cop", PAST], ["king", "king", "NOUN", 3, "nsubj"], ["come", "come", "VERB", 0, "root"], ["city", "city", "NOUN", 5, "nsubj"], ["fall", "fall", "VERB", 3, "conj"], ["would", "would", "AUX", 5, "aux", WOULD]]);
test("'were' hung on the subject itself", () => {
  assert.equal(invertedCondition(3, HUNG), true);
});

const stated = [
  ["a diary line drops both subjects", 1, rows([["Had", "have", "VERB", 0, "root", PAST], ["teeth", "tooth", "NOUN", 1, "obj"], ["cleaned", "clean", "VERB", 1, "xcomp"], ["recommend", "recommend", "VERB", 1, "parataxis"], ["would", "would", "AUX", 4, "aux", WOULD]])],
  ["the same with the modal clause as root", 1, rows([["Had", "have", "VERB", 3, "parataxis", PAST], ["lunch", "lunch", "NOUN", 1, "obj"], ["do", "do", "VERB", 0, "root"], ["would", "would", "AUX", 3, "aux", WOULD]])],
  ["a subject of its own", 2, rows([["He", "he", "PRON", 2, "nsubj"], ["had", "have", "VERB", 0, "root", PAST], ["car", "car", "NOUN", 2, "obj"], ["insurer", "insurer", "NOUN", 5, "nsubj"], ["pay", "pay", "VERB", 2, "conj"], ["would", "would", "AUX", 5, "aux", WOULD]])],
  ["another verb", 1, rows([["Got", "get", "VERB", 0, "root", PAST], ["car", "car", "NOUN", 1, "obj"], ["she", "she", "PRON", 4, "nsubj"], ["like", "like", "VERB", 1, "parataxis"], ["would", "would", "AUX", 4, "aux", WOULD]])],
  ["a question", 3, rows([["Were", "be", "AUX", 3, "cop", PAST], ["doors", "door", "NOUN", 3, "nsubj"], ["open", "open", "ADJ", 0, "root"], ["?", "?", "PUNCT", 3, "punct"]])],
];
test("what must stay stated", () => {
  for (const [why, id, r] of stated) assert.equal(invertedCondition(id, r), false, why);
});
