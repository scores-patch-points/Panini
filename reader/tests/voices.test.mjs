import test from "node:test"; import assert from "node:assert/strict";
import { talkOf, voicesIn } from "../adapters/text/talk.js"; import { voicesRead, voicesOf, weigher } from "../adapters/text/voices.js";
const bare = (...L) => L.map((l) => l.split(" ").map((form, i) => ({ id: i + 1, form, lemma: form, upos: "X", feats: "_", head: 0, deprel: "dep" }))), said = (S, o) => talkOf(S, o).map((row, s) => row.map((v, k) => (v ? S[s][k].form : null)).filter(Boolean).join(" "));
test("talk is read by its marks in any dress", () => {
  assert.deepEqual(said(bare("“ Come , ” said Anna .")), ["Come ,"]); assert.deepEqual(said(bare("„ Komm “ , sagte Anna .")), ["Komm"]); assert.deepEqual(said(bare("« Viens » , dit Anna .")), ["Viens"]); assert.deepEqual(said(bare("‘ Come , ’ said Anna .")), ["Come ,"]);
});
test("a lone apostrophe opens nothing, and a possessive closes nothing", () => {
  assert.deepEqual(said(bare("the boys ’ hats fell .")), [""]); const S = bare("‘ The boys ’ hats , ’ said Anna ."); S[0][3].deprel = "case"; assert.deepEqual(said(S), ["The boys ’ hats ,"]);
});
test("single marks round a title are no talk where the text talks in others", () => assert.deepEqual(said(bare("“ Come , ” said Anna .", "“ No . ”", "She read ‘ Atavism ’ .")), ["Come ,", "No .", ""]));
test("a quoted term does not cut the talk it stands in", () => assert.deepEqual(said(bare("“ The words ‘ Charing Cross ’ fit , ” said Anna .")), ["The words ‘ Charing Cross ’ fit ,"]));
test("other marks inside single-marked talk are part of it", () => assert.deepEqual(said(bare("‘ He said “ no ” to me , ’ said Anna .", "‘ Oh , ’ said Per .", "‘ Yes . ’")), ["He said “ no ” to me ,", "Oh ,", "Yes ."]));
test("the same mark opening a new paragraph carries the same voice on; an unclosed one ends with its paragraph otherwise", () => {
  const T = talkOf(bare("“ One .", "“ Two . ”"), { paragraphs: [0, 1] }); assert.equal(voicesIn(T).length, 1); assert.deepEqual(said(bare("“ One .", "Anna left ."), { paragraphs: [0, 1] }), ["One .", ""]);
});
test("dash talk: telling between dashes is not talk", () => assert.deepEqual(said(bare("— Ven — dijo Ana — ahora .")), ["Ven ahora ."]));
const row = (id, form, upos, feats, head, deprel) => ({ id, form, lemma: form.toLowerCase(), upos, feats, head, deprel }), P = (p) => `Number=Sing|Person=${p}|PronType=Prs`;
// zorv and blick are nobody's words: the reading goes by class and place
const S = [[row(1, "Zorv", "PROPN", "Number=Sing", 2, "nsubj"), row(2, "met", "VERB", "_", 0, "root"), row(3, "Blick", "PROPN", "Number=Sing", 2, "obj"), row(4, ".", "PUNCT", "_", 2, "punct")],
  [row(1, "“", "PUNCT", "_", 3, "punct"), row(2, "I", "PRON", P(1), 3, "nsubj"), row(3, "see", "VERB", "_", 6, "ccomp"), row(4, "you", "PRON", P(2), 3, "obj"), row(5, "”", "PUNCT", "_", 3, "punct"), row(6, "said", "VERB", "_", 0, "root"), row(7, "Blick", "PROPN", "Number=Sing", 6, "nsubj")],
  [row(1, "“", "PUNCT", "_", 3, "punct"), row(2, "I", "PRON", P(1), 3, "nsubj"), row(3, "wait", "VERB", "_", 5, "ccomp"), row(4, "”", "PUNCT", "_", 3, "punct"), row(5, "said", "VERB", "_", 0, "root"), row(6, "Zorv", "PROPN", "Number=Sing", 5, "nsubj")]];
const lessons = { beings: [[3, ["same noun"]]], voices: [[4, ["after nth=<1"]]] }, name = (R, s, k) => R.beings.find((b) => b.id === R.words.find((w) => w.s === s && w.k === k).to)?.name;
test("I is the holder of the voice, you the other voice, and one name keeps one record", () => {
  const R = voicesRead(S, { lessons }); assert.equal(R.beings.filter((b) => b.name === "blick").length, 1); assert.equal(name(R, 1, 1), "blick"); assert.equal(name(R, 2, 1), "zorv");
  assert.equal(new Set(R.namings.filter((x) => S[x.s][x.k].form === "Zorv").map((x) => x.being)).size, 1); assert.deepEqual(R.voices.map((v) => R.beings.find((b) => b.id === v.holder)?.name), ["blick", "zorv"]); assert.ok(R.words.every((w) => w.possible.every((p) => p.belief > 0)));
});
test("the holder comes from the lessons, not from the code: turned round, it is someone else", () => assert.notEqual(name(voicesRead(S, { lessons: { ...lessons, voices: [[-4, ["after nth=<1"]], [4, ["before nth=1"]]] } }), 1, 1), "blick"));
test("a rule counts only when all its marks are there", () => { const w = weigher([[2, ["a", "b"]], [1, ["a"]]]); assert.equal(w(["a"]), 1); assert.equal(w(["a", "b"]), 3); assert.equal(w(["b"]), 0); });
test("no lessons is a typed gap", async () => assert.equal((await voicesOf({ eot: [] }, "", null)).gap, "word_voices_no_lessons"));
