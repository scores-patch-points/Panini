// What stands in the kāraka a question left empty. Written before slot-of.js. Rows are UD; the kāraka comes from karakaRows, injected here as ready-made labels so the test is about slot-of alone.
import test from "node:test";
import assert from "node:assert/strict";
import { occupants, agree } from "../adapters/text/slot-of.js";
const rows = (spec) => spec.trim().split("\n").map((l) => { const [id, form, lemma, upos, head, deprel, karaka] = l.trim().split(/\s+/); return { id: Number(id), form, lemma, upos, head: Number(head), deprel, feats: "_", karaka: karaka === "-" ? null : karaka }; });
const ask = { pred: "die", subject: "Alexander Fleming", karaka: "kāla" };
const full = rows(`
  1 Fleming Fleming PROPN 2 nsubj kartṛ
  2 died die VERB 0 root -
  3 in in ADP 4 case -
  4 London London PROPN 2 obl adhikaraṇa
  5 on on ADP 6 case -
  6 11 11 NUM 2 obl kāla
  7 March March PROPN 6 nmod:unmarked -
  8 1955 1955 NUM 6 nmod:unmarked -
  9 . . PUNCT 2 punct -`);
test("takes the whole occupant of the asked kāraka, without its preposition", () => assert.deepEqual(occupants(full, ask), ["11 March 1955"]));
test("a different kāraka out of the same sentence", () => assert.deepEqual(occupants(full, { ...ask, karaka: "adhikaraṇa" }), ["London"]));
test("somebody else dying is not evidence", () => assert.deepEqual(occupants(full.map((r) => (r.id === 1 ? { ...r, form: "Sarah", lemma: "Sarah" } : r)), ask), []));
test("another verb is not evidence", () => assert.deepEqual(occupants(full.map((r) => (r.id === 2 ? { ...r, lemma: "marry" } : r)), ask), []));
test("a pronoun subject is not evidence", () => assert.deepEqual(occupants(full.map((r) => (r.id === 1 ? { ...r, form: "He", lemma: "he", upos: "PRON" } : r)), ask), []));
test("a denied clause is not evidence", () => assert.deepEqual(occupants([...full, { id: 10, form: "not", lemma: "not", upos: "PART", head: 2, deprel: "advmod", feats: "Polarity=Neg" }], ask), []));
test("the name misread as the verb above the real one still counts as the subject", () => assert.deepEqual(occupants(rows(`
  1 Fleming flem VERB 0 root -
  2 died die VERB 1 xcomp -
  3 in in ADP 4 case -
  4 1955 1955 NUM 2 obl kāla`), ask), ["1955"]));
test("a less specific filler agrees with a more specific one", () => {
  const got = agree([{ said: "1955", page: "a" }, { said: "11 March 1955", page: "b" }, { said: "March 11 , 1955", page: "c" }]);
  assert.equal(got.best.said, "11 March 1955"); assert.equal(got.best.pages, 3); assert.deepEqual(got.rivals, []);
});
test("an incompatible filler is a rival, and is kept", () => {
  const got = agree([{ said: "11 March 1955", page: "a" }, { said: "11 March 1955", page: "b" }, { said: "12 March 1955", page: "c" }, { said: "1955", page: "d" }]);
  assert.equal(got.best.said, "11 March 1955"); assert.equal(got.best.pages, 3); assert.deepEqual(got.rivals.map((r) => r.said), ["12 March 1955"]);
});
test("nothing read is nothing, not a guess", () => assert.deepEqual(agree([]), { best: null, rivals: [] }));
test("a comma at the edge of the phrase is not part of it", () => assert.deepEqual(occupants([...full, { id: 10, form: ",", lemma: ",", upos: "PUNCT", head: 6, deprel: "punct", feats: "_", karaka: null }], ask), ["11 March 1955"]));
test("a word that only points at the slot does not fill it: 'the island where Fleming died'", () => {
  for (const feats of ["PronType=Rel", "PronType=Int", "PronType=Dem"]) assert.deepEqual(occupants([
    { id: 1, form: "where", lemma: "where", upos: "ADV", head: 3, deprel: "advmod", feats, karaka: "adhikaraṇa" },
    { id: 2, form: "Fleming", lemma: "Fleming", upos: "PROPN", head: 3, deprel: "nsubj", feats: "_", karaka: null },
    { id: 3, form: "died", lemma: "die", upos: "VERB", head: 0, deprel: "root", feats: "_", karaka: null },
  ], { ...ask, karaka: "adhikaraṇa" }), [], feats);
});
const where = { ...ask, karaka: "adhikaraṇa" };
test("a phrase stops at a bracket: a caption's credit line is not part of the place", () => assert.deepEqual(occupants(rows(`
  1 Fleming Fleming PROPN 2 nsubj -
  2 died die VERB 0 root -
  3 on on ADP 12 case -
  4 St St PROPN 12 nsubj:pass -
  5 Helena Helena PROPN 4 flat -
  6 ] ] PUNCT 4 punct -
  7 , , PUNCT 8 punct -
  8 attributed attribute VERB 4 acl -
  9 ( ( PUNCT 12 punct -
  10 after after ADP 12 case -
  11 a a DET 12 det -
  12 drawing drawing VERB 2 obl adhikaraṇa
  13 by by ADP 14 case -
  14 Marchand Marchand PROPN 12 obl:agent -
  15 ) ) PUNCT 12 punct -`), where), ["St Helena"]));
test("a preposition inside the phrase stays; the one that attaches the phrase to the verb goes", () => assert.deepEqual(occupants(rows(`
  1 Fleming Fleming PROPN 2 nsubj -
  2 died die VERB 0 root -
  3 on on ADP 5 case -
  4 the the DET 5 det -
  5 island island NOUN 2 obl adhikaraṇa
  6 of of ADP 8 case -
  7 Saint Saint PROPN 8 compound -
  8 Helena Helena PROPN 5 nmod -`), where), ["the island of Saint Helena"]));
test("one date in another order, with a suffix and a weekday, is not a rival", () => {
  const got = agree([{ said: "April 19 , 1882", page: "a" }, { said: "April 19 , 1882", page: "b" }, { said: "the afternoon Wednesday 19th April 1882", page: "c" }, { said: "1882", page: "d" }]);
  assert.equal(got.best.said, "April 19 , 1882"); assert.equal(got.best.pages, 4); assert.deepEqual(got.rivals, []);
});
test("a different day in the same month is still a rival", () => {
  const got = agree([{ said: "April 19 , 1882", page: "a" }, { said: "April 19 , 1882", page: "b" }, { said: "20th April 1882", page: "c" }]);
  assert.deepEqual(got.rivals.map((r) => r.said), ["20th April 1882"]);
});
