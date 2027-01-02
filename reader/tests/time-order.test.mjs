// Which came first, marked in the reading (reader/organs/time-order.js): one relation between nodes, whatever the language. Meanings are made by hand in the shapes the reader gave for real sentences; the table is the real one.
import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs"; import { timeOrder, waysIn, withTimeOrder } from "../organs/time-order.js";
const T = JSON.parse(fs.readFileSync(new URL("../../tables/time-order.json", import.meta.url), "utf8")).languages, feats = (o) => Object.entries(o).map(([name, value]) => ({ name, value }));
const W = (key, lemma, upos, f = {}) => ({ key, lemma, upos, feats: feats(f), markers: [] }), M = (attachedTo, lemma, rel, upos) => ({ key: `${attachedTo}~${lemma}`, attachedTo, lemma, rel, upos, feats: [] }), A = (from, to, rel) => ({ from, to, rel });
const clause = (rest) => ({ nodes: [W("v", "sleep", "VERB"), W("a", "dan", "PROPN"), ...(rest.nodes ?? [])], markers: rest.markers ?? [], arcs: [A(null, "v", "root"), A("v", "a", "nsubj"), ...(rest.arcs ?? [])] });
const tie = (w, upos = "PROPN") => clause({ nodes: [W("b", "eve", upos)], markers: [M("b", w, "case", "ADP")], arcs: [A("v", "b", "obl")] }), end = (w) => clause({ nodes: [W("e", w, "ADV")], arcs: [A("v", "e", "advmod")] });
/** "antes que Eva": the word of order an adverb of the doing, the other one hung on it */
const byAdverb = (w, mark) => clause({ nodes: [W("t", w, "ADV"), W("b", "eva", "PROPN")], markers: [M("b", mark, "mark", "SCONJ")], arcs: [A("v", "t", "advmod"), A("t", "b", "obl")] });
const marks = (l, m) => timeOrder(m, waysIn(l));

test("before and after tie the one who did it to another, in every language by one mark", () => {
  for (const [l, w, way] of [["eng", "before", "earlier"], ["eng", "after", "later"], ["deu", "vor", "earlier"], ["deu", "nach", "later"], ["fra", "avant", "earlier"], ["rus", "после", "later"]]) assert.deepEqual(marks(l, tie(w)), [{ doing: "v", at: "b", way, than: "b", words: [] }], `${l} ${w}`);
  assert.deepEqual(marks("spa", byAdverb("antes", "que")), [{ doing: "v", at: "t", way: "earlier", than: "b", words: ["t"] }], "the adverb says only the order; the case word is no word of its own");
});
test("first and last are said of one against all the others", () => {
  for (const [l, w, way] of [["eng", "first", "first"], ["eng", "last", "last"], ["deu", "zuerst", "first"], ["spa", "primero", "first"]]) assert.deepEqual(marks(l, end(w)), [{ doing: "v", at: "e", way, than: null, words: ["e"] }], `${l} ${w}`);
});
test("what is no word of order between two is not marked", () => {
  assert.deepEqual(marks("eng", tie("beside")), [], "a word of place"); assert.deepEqual(marks("eng", tie("before", "NOUN")), [], "before noon: a time in place of a doer is not read"); assert.deepEqual(marks("eng", clause({})), []);
  assert.deepEqual(marks("eng", tie("vor")), [], "another language's word"); assert.equal(waysIn("zz-no-such-language"), null); assert.deepEqual(marks("zz-no-such-language", tie("before")), []); assert.equal(waysIn(null), null);
});
test("words that go both ways are marked as not telling which", () => assert.deepEqual(timeOrder({ ...tie("before"), markers: [M("b", "before", "case", "ADP"), M("b", "after", "case", "ADP")] }, waysIn("eng")), [{ doing: "v", at: "b", way: null, than: "b", words: [] }]));
test("a word that only makes it a question is no part of what is asked", () => {
  const q = clause({ nodes: [W("b", "eve", "PROPN"), W("e", "est-ce que", "PART", { PartType: "Int" }), W("c", "ce", "PART")], markers: [M("b", "avant", "case", "ADP")], arcs: [A("v", "b", "obl"), A("v", "e", "discourse"), A("e", "c", "fixed")] });
  assert.deepEqual(marks("fra", q), [{ doing: "v", at: "b", way: "earlier", than: "b", words: [] }]);
});
test("a record carries its marks, and its other reading its own; a record with no word of order is the very same record", () => {
  const plain = { language: "eng", meaning: clause({}) }, told = { language: "deu", meaning: tie("vor"), second: { text: "x", meaning: tie("nach") } }, [a, b] = withTimeOrder([plain, told], "eng");
  assert.equal(a, plain); assert.equal(b.time_order[0].way, "earlier"); assert.equal(b.second.time_order[0].way, "later"); assert.equal(b.second.text, "x"); assert.equal(told.time_order, undefined, "nothing handed in is changed");
  const { time_order, second, ...rest } = b, { second: was, ...before } = told; assert.deepEqual(rest, before); assert.deepEqual(withTimeOrder(null), []);
});
test("the table: read off the dictionary, one stray meaning does not make a word one of order, and none goes both ways", () => {
  for (const [l, w, v] of [["deu", "vor", "earlier"], ["deu", "nach", "later"], ["spa", "después de", "later"], ["fra", "avant", "earlier"], ["por", "antes", "earlier"], ["nld", "na", "later"], ["rus", "после", "later"]]) assert.ok(T[l][w]?.includes(v), `${l} ${w}`);
  assert.equal(T.deu["für"], undefined); for (const t of Object.values(T)) for (const v of Object.values(t)) assert.ok(!(v.includes("earlier") && v.includes("later")) && !(v.includes("first") && v.includes("last")));
});
test("a word whose lemma tells nothing is asked after as it was written; a lemma that tells is gone by", () => {
  const r = (lemma, form) => withTimeOrder([{ language: "nld", meaning: clause({ nodes: [W("e", lemma, "ADJ")], arcs: [A("v", "e", "xcomp")] }), surface: { keyOfId: { 1: "v", 2: "e" }, lines: ["1\tsliep\tslapen", `2\t${form}\t${lemma}`] } }])[0].time_order?.map((x) => x.way);
  assert.deepEqual(r("één", "eerste"), ["first"]); assert.deepEqual(r("laat", "laatste"), ["last"]); assert.equal(r("laat", "later dan"), undefined); assert.equal(r("één", "een"), undefined);
});
test("the table: a form of a word goes the way of that word", () => { for (const [l, w, v] of [["nld", "laatste", "last"], ["fra", "première", "first"], ["spa", "última", "last"], ["rus", "первым", "first"], ["deu", "erster", "first"]]) assert.ok(T[l][w]?.includes(v), `${l} ${w}`); });

test("the word of order an adverb, and the other one hung on the doing beside it (\"depois de Oscar\" as the reader gave it): tied all the same; with two such names, or a tie that says an order itself, nothing is added", () => {
  const beside = (w, more = []) => clause({ nodes: [W("t", w, "ADV"), W("b", "oscar", "PROPN"), ...more.map(([k]) => W(k, k, "PROPN"))], markers: [M("b", "de", "case", "ADP"), ...more.map(([k, tie]) => M(k, tie, "case", "ADP"))], arcs: [A("v", "t", "advmod"), A("v", "b", "obl"), ...more.map(([k]) => A("v", k, "obl"))] });
  assert.deepEqual(marks("por", beside("depois")), [{ doing: "v", at: "t", way: "later", than: "b", words: ["t"] }]);
  assert.deepEqual(marks("por", beside("antes")), [{ doing: "v", at: "t", way: "earlier", than: "b", words: ["t"] }]);
  assert.deepEqual(marks("por", beside("depois", [["ana", "de"]])), [], "two names beside it: which one is not told");
  assert.deepEqual(marks("por", beside("ontem")), [], "an adverb that says no order");
});

test("a determiner hung on the doing as a fixed part belongs to the word of order beside it (\"het eerst\"), and is named among the words that say only the order", () => {
  const m = clause({ nodes: [W("e", "eerst", "ADJ"), W("h", "het", "DET")], arcs: [A("v", "h", "fixed"), A("v", "e", "xcomp")] });
  assert.deepEqual(marks("nld", m), [{ doing: "v", at: "e", way: "first", than: null, words: ["e", "h"] }]);
  assert.deepEqual(marks("nld", clause({ nodes: [W("e", "eerst", "ADJ"), W("h", "snel", "ADV")], arcs: [A("v", "h", "advmod"), A("v", "e", "xcomp")] }))[0].words, ["e"], "another word beside it is not the order's");
});

