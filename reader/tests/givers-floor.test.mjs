import test from "node:test"; import assert from "node:assert/strict";
import { ladderOf } from "../organs/givers.js";

const row = (id, form, lemma, upos, head, deprel, feats = "_") => ({ id, form, lemma, upos, feats, head, deprel });
const mine = new Set(["is", "will", "i"]), top = (rows, o) => ladderOf(rows, null, o).at(-1);

test("a listed form the reader reads as a verb is not the speaker", () => {
  const rows = [row(1, "it", "it", "PRON", 3, "nsubj"), row(2, "is", "be", "AUX", 3, "cop"), row(3, "broken", "broken", "ADJ", 0, "root")];
  assert.equal(top(rows, { mine }).rung, 0);
});

test("a loosely hung clause gives the floor only with a verb of saying; a true complement always does", () => {
  const rows = (rel) => [row(1, "Ana", "Ana", "PROPN", 2, "nsubj"), row(2, "wore", "wear", "VERB", 0, "root"), row(3, "coat", "coat", "NOUN", 4, "nsubj"), row(4, "shone", "shine", "VERB", 2, rel)];
  const saying = new Set(["say"]);
  assert.equal(top(rows("parataxis"), { saying }).rung, 0);
  assert.equal(top(rows("ccomp"), { saying }).who, "Ana");
  assert.equal(top(rows("parataxis"), {}).who, "Ana"); // no learned list handed in: a typed gap, and nothing is filtered
});
