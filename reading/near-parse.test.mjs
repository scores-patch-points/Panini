import test from "node:test"; import assert from "node:assert/strict";
import { newIndex, addSentence, priorOf, movesOf, DIALS } from "./near-parse.mjs";
const s = (xs) => xs.map(([form, upos, head, deprel]) => ({ form, upos, head, deprel }));
test("remembered words in the same place vote on how a new word hangs", () => {
  const ix = newIndex();
  for (let k = 0; k < DIALS.min + 2; k++) addSentence(ix, s([["The", "DET", 2, "det"], ["horse", "NOUN", 3, "nsubj"], ["ran", "VERB", 0, "root"]]));
  const p = priorOf(ix, ["A", "dog", "barked"], ["DET", "NOUN", "VERB"]);
  assert.deepEqual([p[0].rel, p[0].off], ["det", 1]); assert.deepEqual([p[1].rel, p[1].off], ["nsubj", 1]); assert.equal(p[2].rel, "root");
  assert.equal(p[1].share, 1); assert.ok(p[1].n >= DIALS.min);
});
test("a place met too few times gives no prior, and the parser's moves are coded the same way", () => {
  const ix = newIndex(); addSentence(ix, s([["Hi", "INTJ", 0, "root"]]));
  assert.equal(priorOf(ix, ["Hi"], ["INTJ"])[0], null);
  assert.deepEqual(movesOf(s([["The", "DET", 2, "det"], ["horse", "NOUN", 0, "root"]])), ["det|1", "root|0"]);
});
