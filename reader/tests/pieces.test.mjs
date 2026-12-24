// A word never met is taken apart, by pieces counted from pairs a dictionary gives; every guess is weighed against its being a word of its own, and nothing typed is written over.
import test from "node:test"; import assert from "node:assert/strict";
import { lay, learnPieces, openPieces } from "../organs/pieces.js"; import { SURE, secondReading } from "../organs/second-reading.js";
const vocab = new Map(Object.entries({ they: 90, this: 80, that: 85, then: 40, there: 50, with: 70, mouth: 5, north: 6, dog: 9, dogs: 4, cat: 8, cats: 3, them: 60, day: 30, zebra: 1 }));
const forms = [["dey", ["they"]], ["dis", ["this"]], ["dat", ["that"]], ["den", ["then"]], ["wid", ["with"]], ["dogs", ["dog"]], ["cats", ["cat"]], ["zebras", ["zebra"]], ["dere", ["there"]]];

test("two words are laid on each other, neighbouring differences as one piece", () => {
  assert.deepEqual(lay("dat", "that"), [["d", "th"], ["a", "a"], ["t", "t"]]); assert.deepEqual(lay("same", "same").map((x) => x[0]).join(""), "same");
});
test("a piece is learned from the pairs and an ending of the language is not one of them", () => {
  const L = learnPieces(forms, vocab), of = (a, b) => L.pieces.find((p) => p[0] === a && p[1] === b)?.[2] ?? 0;
  assert.equal(of("d", "th"), 6); assert.equal(of("s", ""), 0, "zebras differs from zebra as dogs does from dog"); assert.equal(L.endings, 1);
});
test("a form never seen is guessed from pieces seen in others, beside the rival that it is a word of its own; the beliefs add to one and are the same every time", () => {
  const go = () => openPieces(learnPieces(forms, vocab), vocab).weigh("dem"), r = go();
  assert.equal(r.find((x) => x.form)?.form, "them"); assert.ok(r.some((x) => x.form === null)); assert.ok(Math.abs(r.reduce((a, x) => a + x.belief, 0) - 1) < .001); assert.deepEqual(go(), r);
});
test("only the words handed in are weighed when a dictionary lists them, and a table that is not one is refused", () => {
  const P = openPieces(learnPieces(forms, vocab), vocab); assert.deepEqual(P.weigh("dem", { among: ["then"] }).map((x) => x.form).filter((f) => f && f !== "then"), []); assert.throws(() => openPieces({}, vocab), /refused/);
});
const o = (weigh, more = {}) => ({ known: () => false, weigh, forWhom: "the owner", ...more });
test("a guess believed enough is read and all that were weighed are kept; short of that the word is left as typed and they are still kept", async () => {
  const sure = await secondReading(["dey"], o(() => [{ form: "they", belief: SURE }, { form: null, belief: 1 - SURE }])); assert.deepEqual(sure.forms, ["they"]); assert.equal(sure.changes[0].tried.length, 2);
  const not = await secondReading(["dem"], o(() => [{ form: "them", belief: .6 }, { form: null, belief: .4 }])); assert.deepEqual(not.forms, ["dem"]); assert.deepEqual(not.changes, []); assert.equal(not.kept[0].from, "dem");
});
test("a word the weigher hands back nothing for is known as itself: no nearness and no form-of after that", async () => {
  assert.equal(await secondReading(["frog"], o(() => null, { near: new Set(["from"]), formOf: async () => "from" })), null);
  assert.deepEqual((await secondReading(["frog"], o(() => [{ form: "of", belief: .5, listed: true }, { form: null, belief: .5 }], { near: new Set(["from"]) }))).changes, []);
});
