// An English condition with no "if" ("had Marco broken it, …") is not told as having happened. Rows as the English reader parses these sentences.
import { test } from "node:test";
import assert from "node:assert/strict";
import { invertedCondition } from "./inverted-condition.js";

const r = (id, form, upos, head, deprel, feats = "_") => ({ id, form, lemma: form.toLowerCase(), upos, head, deprel, feats });
const FIN = "Mood=Ind|VerbForm=Fin";

test("inverted auxiliary beside a modal clause: the condition", () => {
  const rows = [r(1, "Had", "AUX", 3, "aux", FIN), r(2, "Marco", "PROPN", 3, "nsubj"), r(3, "broken", "VERB", 0, "root"), r(7, "Anna", "PROPN", 10, "nsubj"), r(8, "would", "AUX", 10, "aux", "VerbForm=Fin"), r(10, "left", "VERB", 3, "parataxis"), r(11, ".", "PUNCT", 3, "punct")];
  assert.equal(invertedCondition(3, rows), true);
  assert.equal(invertedCondition(10, rows), false);
});

test("the same order in a question is not a condition", () => {
  const rows = [r(1, "Had", "AUX", 3, "aux", FIN), r(2, "he", "PRON", 3, "nsubj"), r(3, "left", "VERB", 0, "root"), r(4, "?", "PUNCT", 3, "punct")];
  assert.equal(invertedCondition(3, rows), false);
});

test("inversion with no modal clause beside it is left as stated", () => {
  const rows = [r(1, "Never", "ADV", 4, "advmod"), r(2, "had", "AUX", 4, "aux", FIN), r(3, "he", "PRON", 4, "nsubj"), r(4, "seen", "VERB", 0, "root"), r(5, ".", "PUNCT", 4, "punct")];
  assert.equal(invertedCondition(4, rows), false);
});

test("a plain statement before a modal clause is not a condition", () => {
  const rows = [r(1, "Marco", "PROPN", 3, "nsubj"), r(2, "had", "AUX", 3, "aux", FIN), r(3, "left", "VERB", 0, "root"), r(4, "Anna", "PROPN", 6, "nsubj"), r(5, "would", "AUX", 6, "aux", "VerbForm=Fin"), r(6, "stay", "VERB", 3, "parataxis")];
  assert.equal(invertedCondition(3, rows), false);
});
