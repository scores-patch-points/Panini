// points-back.test.mjs: what the reader's weighing must do whatever its table says. Whom it favours is the table's, measured elsewhere.
import test from "node:test"; import assert from "node:assert/strict"; import { readFileSync } from "node:fs"; import { pointsBack } from "./points-back.js";
const row = (id, form, lemma, upos, feats, head, deprel) => ({ id, form, lemma, upos, feats, head, deprel }), table = JSON.parse(readFileSync(new URL("../../../tables/points-back.json", import.meta.url), "utf8"));
const S = [[row(1, "aa", "aa", "NOUN", "Number=Sing", 2, "nsubj"), row(2, "bb", "bb", "VERB", "VerbForm=Fin", 0, "root"), row(3, "cc", "cc", "NOUN", "Number=Plur", 2, "obj")], [row(1, "dd", "dd", "PRON", "Number=Sing|Person=3|PronType=Prs", 2, "nsubj"), row(2, "ee", "ee", "VERB", "VerbForm=Fin", 0, "root")], [row(1, "aa", "aa", "NOUN", "Number=Sing", 2, "nsubj"), row(2, "ff", "ff", "VERB", "VerbForm=Fin", 0, "root")]];
test("one way for a noun, a pronoun and a word said again: each weighed on earlier ones and on nobody, all of it one", () => {
  const L = pointsBack(S); assert.deepEqual(L.map((x) => `${x.s}.${x.k}`), ["0.0", "0.2", "1.0", "2.0"]); assert.equal(L[0].nothing, 1, "the first has nobody before it");
  for (const x of L) { assert.ok(Math.abs(x.nothing + x.possible.reduce((a, c) => a + c.belief, 0) - 1) < 1e-9); assert.ok(x.possible.every((c) => c.s < x.s || (c.s === x.s && c.k < x.k)), "only earlier ones"); }
});
test("the same twice; a language it was never told of is weighed by what all share", () => { assert.deepEqual(pointsBack(S), pointsBack(S)); assert.deepEqual(pointsBack(S, { language: "never-heard-of" }), pointsBack(S, { language: null })); });
test("the table says what it may be used under, what it was learned from, and by what", () => { assert.equal(table.licence, "CC BY-SA 4.0"); assert.ok(table.learnedFrom.licences.length && Object.keys(table.learnedFrom.sets).length && table.learnedFrom.made); });
