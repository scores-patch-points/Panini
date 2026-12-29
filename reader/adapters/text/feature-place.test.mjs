// A form the treebank met only one way: weighed against the place where the table files its count, left alone where it does not.
import test from "node:test";
import assert from "node:assert/strict";
import { applyPlace } from "./feature-place.js";

const VERBAL = ["VerbForm", "Mood", "Tense", "Voice", "Aspect"], FIN = "Fin|Ind|Past||", PASS = "Part||Past|Pass|";
const base = {
  verbal: VERBAL, form: {}, uposAt: {}, word: {}, seen: { "zorped|VERB": 1 }, end3: {}, end2: {},
  end: { "|VERB": { [FIN]: 200, [PASS]: 100 }, "d|VERB": { [FIN]: 120, [PASS]: 60 }, "ed|VERB": { [FIN]: 100, [PASS]: 55 } },
  place: { "VERB|root~nsubj,obj": { [FIN]: 150 }, "VERB|root~aux:pass,nsubj:pass": { [PASS]: 90 } },
};
const rows = (deprels) => [
  { id: 1, form: "zorped", upos: "VERB", feats: "Tense=Past|VerbForm=Part|Voice=Pass", head: 0, deprel: "root" },
  ...deprels.map((deprel, i) => ({ id: i + 2, form: "x", upos: "NOUN", feats: "_", head: 1, deprel })),
];
const featsOf = (table, deprels) => applyPlace(table, rows(deprels))[0].feats;

test("one sighting does not outvote a place that never takes it", () => {
  const counted = { ...base, wordN: { "zorped|VERB": { [PASS]: 1 } } };
  assert.equal(featsOf(counted, ["nsubj", "obj"]), "Mood=Ind|Tense=Past|VerbForm=Fin");
});
test("in a passive place the one sighting stands", () => {
  const counted = { ...base, wordN: { "zorped|VERB": { [PASS]: 1 } } };
  assert.equal(featsOf(counted, ["nsubj:pass", "aux:pass"]), "Tense=Past|VerbForm=Part|Voice=Pass");
});
test("a table that files no count for the form reads as before", () => {
  assert.equal(featsOf({ ...base, wordN: {} }, ["nsubj", "obj"]), "Tense=Past|VerbForm=Part|Voice=Pass");
});
test("a form met more than one way, never finite, still takes the finite reading where a subject and an object stand", () => {
  const PART = "Part||Past||";
  const counted = { ...base, word: { "zorped|VERB": [PART, PASS] }, wordN: { "zorped|VERB": { [PART]: 1, [PASS]: 1 } } };
  assert.equal(featsOf(counted, ["nsubj", "obj"]), "Mood=Ind|Tense=Past|VerbForm=Fin");
  assert.equal(featsOf(counted, ["nsubj:pass", "aux:pass"]), "Tense=Past|VerbForm=Part|Voice=Pass");
  // with no counts filed, the form's own readings are all there is to go by
  assert.notEqual(featsOf({ ...counted, wordN: {} }, ["nsubj", "obj"]), "Mood=Ind|Tense=Past|VerbForm=Fin");
});
