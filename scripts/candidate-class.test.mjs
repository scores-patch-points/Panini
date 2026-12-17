import test from "node:test";
import assert from "node:assert/strict";
import { classOfMention, classClues } from "./candidate-class.mjs";

// the prior stands as a lookup handed in: lemma -> class or undefined (the shipped one is WordNet's first sense; nothing here reads a file)
const prior = (w) => ({ board: "person", fund: "thing", support: "abstract", day: "time", paris: "place" })[w];
const m = (o) => ({ written: true, upos: "NOUN", word: "x", number: "Sing", ...o });

test("a candidate's class is the prior's for a noun, name for a proper noun, pron for a pronoun, carried for an unwritten subject, unknown otherwise", () => {
  assert.equal(classOfMention(m({ word: "board" }), prior), "person");
  assert.equal(classOfMention(m({ word: "support" }), prior), "abstract");
  assert.equal(classOfMention(m({ word: "zzz" }), prior), "unknown", "a noun the prior lacks");
  assert.equal(classOfMention(m({ upos: "PROPN", word: "NES" }), prior), "name");
  assert.equal(classOfMention(m({ upos: "PRON", word: "they" }), prior), "pron");
  assert.equal(classOfMention(m({ written: false }), prior), "carried");
  assert.equal(classOfMention(m({ upos: "VERB" }), prior), "unknown");
});

test("a third-person anaphor gets the class clues for a candidate; first and second person do not; no prior gives nothing at all", () => {
  const they = m({ upos: "PRON", word: "they", number: "Plur", person: "3", type: "Prs", role: "kartṛ" });
  const got = classClues(they, m({ word: "fund" }), prior);
  assert.deepEqual(got, ["C Prs Plur kartṛ<thing", "C Plur thing"]);
  assert.deepEqual(classClues({ ...they, person: "1" }, m({ word: "fund" }), prior), []);
  assert.deepEqual(classClues({ ...they, person: "2" }, m({ word: "fund" }), prior), []);
  assert.deepEqual(classClues(they, m({ word: "fund" }), null), [], "without the prior the clue set is exactly what it was");
});

test("a language with no prior reads every noun as unknown, never as English", () => {
  const none = () => undefined, they = m({ upos: "PRON", person: "3", number: "Plur", type: "Prs", role: "kartṛ" });
  assert.deepEqual(classClues(they, m({ word: "board" }), none), ["C Prs Plur kartṛ<unknown", "C Plur unknown"]);
});
