// A second reading is kept beside the first, never in its place: a word the reader's list does not know is offered
// the dictionary's form-of, or a word one edit away (a tie refused), and every change says which token it is for.
import test from "node:test"; import assert from "node:assert/strict";
import { secondReading } from "../organs/second-reading.js";
import { givenBy } from "../organs/givers.js";

const knownOf = (words) => (w) => words.includes(w);

test("a second reading is for someone: no for-whom is refused", async () => {
  await assert.rejects(() => secondReading(["imo"], { known: () => true, forWhom: "" }), /for-whom/);
});

test("slang: the dictionary's form of is followed, up to two hops, and the typed form is kept in the first reading", async () => {
  const gloss = { imo: "IMO", IMO: "in my opinion" };
  const s = await secondReading(["imo", "fine"], { known: knownOf(["fine"]), formOf: async (w) => gloss[w] ?? null, forWhom: "the owner" });
  assert.deepEqual(s.changes, [{ from: "imo", to: "in my opinion", at: 0, why: "the dictionary says “IMO” is a form of “in my opinion”" }]);
  assert.deepEqual(s.forms, ["in my opinion", "fine"]);
  assert.equal(s.guess, true); assert.equal(s.forWhom, "the owner");
});

test("a typo: one edit from exactly one known word is nominated; two is a tie, and a tie is refused", async () => {
  const one = await secondReading(["acording", "to", "him"], { known: knownOf(["to", "him"]), near: new Set(["according", "recording"]), forWhom: "the owner" });
  assert.equal(one.changes.length, 1); assert.equal(one.changes[0].to, "according");
  const tie = await secondReading(["hous"], { known: () => false, near: new Set(["house", "hour"]), forWhom: "the owner" });
  assert.equal(tie, null);
});

test("nothing is offered for a word shorter than four letters, or when the dictionary marks its gloss as markup", async () => {
  assert.equal(await secondReading(["teh"], { known: () => false, near: new Set(["the"]), forWhom: "the owner" }), null);
  assert.equal(await secondReading(["xyz"], { known: () => false, formOf: async () => "[[see xyz]]", forWhom: "the owner" }), null);
});

test("the giver ladder carries the second reading beside the first, as a guess for the same for-whom", () => {
  const lines = ["1\tAna\tAna\tPROPN\t_\t_\t2\tnsubj\t_\t_", "2\twore\twear\tVERB\t_\t_\t0\troot\t_\t_", "3\tcoat\tcoat\tNOUN\t_\t_\t4\tnsubj\t_\t_", "4\tshone\tshine\tVERB\t_\t_\t2\tparataxis\t_\t_"];
  const second = ["1\tAna\tAna\tPROPN\t_\t_\t2\tnsubj\t_\t_", "2\tsaid\tsay\tVERB\t_\t_\t0\troot\t_\t_", "3\tcoat\tcoat\tNOUN\t_\t_\t4\tnsubj\t_\t_", "4\tshone\tshine\tVERB\t_\t_\t2\tparataxis\t_\t_"];
  const [out] = givenBy([{ sentId: 0, surface: { lines }, second: { forWhom: "the owner", lines: second } }], "eng");
  assert.equal(out.second.guess, true); assert.equal(out.second.forWhom, "the owner");
  assert.notDeepEqual(out.second.ladder, out.ladder);
});

test("a word that stands as a name is no slip of the hand for the word it is near; one that does not still is", async () => {
  const near = new Set(["fide", "micro"]), known = () => false;
  for (const w of ["Fido", "Micio"]) { assert.equal(await secondReading([w], { known, near, forWhom: "the owner", named: () => true }), null); assert.equal((await secondReading([w], { known, near, forWhom: "the owner", named: () => false })).changes.length, 1); }
});

test("a word the first reading classed a name is offered no other word, though the dictionary lists it as a form of one; the same word not classed a name still is", async () => {
  const { secondReading } = await import("../organs/second-reading.js"), known = (w) => ["painted", "the", "fence"].includes(w), formOf = async (w) => (w === "otto" ? "attar" : null), tokens = ["Otto", "painted", "the", "fence"];
  assert.equal(await secondReading(tokens, { known, formOf, forWhom: "a test", name: (i) => i === 0 }), null);
  const r = await secondReading(tokens, { known, formOf, forWhom: "a test", name: () => false }); assert.deepEqual([r.forms[0], r.changes[0].from], ["attar", "Otto"]);
});


test("where every word is weighed by its place, one classed a name may still be a word the dictionary lists it under, and nothing else it is near", async () => {
  const go = (best) => secondReading(["teh"], { known: () => false, every: true, named: () => true, name: () => true, forWhom: "a test", weigh: () => [best, { form: null, belief: 1 - best.belief }] });
  assert.deepEqual((await go({ form: "the", belief: .99, listed: true })).forms, ["the"]);      // "Who wrote teh Odyssey?"
  assert.equal(await go({ form: "micro", belief: .99 }), null);                                 // "Micio"
  assert.deepEqual((await go({ form: "where", belief: .997, opens: true })).forms, ["where"]); assert.equal(await go({ form: "did", belief: .6, opens: true }), null);
  assert.equal((await go({ form: "when", belief: .14, listed: true })).changes.length, 0);      // "Wen is my friend."
});
test("of a word never met everything it was weighed as is kept, however little believed; of a word she knows only what is worth it", async () => {
  const go = (met) => secondReading(["sho"], { known: () => met, every: true, forWhom: "a test", weigh: () => [{ form: null, belief: .986 }, { form: "so", belief: .014, listed: true }] });
  assert.deepEqual((await go(false)).kept.map((k) => [k.from, k.tried[1].form]), [["sho", "so"]]); assert.equal(await go(true), null);
});
