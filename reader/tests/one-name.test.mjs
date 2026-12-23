// TWO WORDS SIDE BY SIDE ARE ONE NAME ONLY IF THE SENTENCE SAYS SO (2026-12-22): one dog was stored as Buck, "Buck whined" and "Buck trotted".
import test from "node:test"; import assert from "node:assert/strict";
import { oneNameFrom } from "../adapters/text/one-name.js"; import { createNominalIndex } from "../adapters/text/heard-nominals.js";
const row = (id, form, panini, head) => ({ id, form, panini, head });
const PARSE = { "Buck whined softly.": [row(1, "Buck", "kartṛ", 2), row(2, "whined", "kriyā", 0), row(3, "softly", "kriyāviśeṣaṇa", 2), row(4, ".", "virāma", 2)],
  "John Thornton slept.": [row(1, "John", "kartṛ", 3), row(2, "Thornton", "samāsa", 1), row(3, "slept", "kriyā", 0), row(4, ".", "virāma", 3)], "ウイスキー": [row(1, "ウイスキー", "kriyā", 0)], "unparsed pair here": [] };
const S = Object.keys(PARSE).map((text) => ({ text })), ask = oneNameFrom((t) => PARSE[t], S);
test("a doer and its act are two", () => assert.equal(ask("buck", "whined", new Set([0])), false));
test("two parts of a name are one", () => assert.equal(ask("john", "thornton", new Set([1])), true));
test("a word the parser read whole is one", () => assert.equal(ask("ウイ", "スキー", new Set([2])), true));
test("no parse, or no codec, is no answer", () => { assert.equal(ask("unparsed", "pair", new Set([3])), null); assert.equal(oneNameFrom(null, S), null); });
test("the index leaves out what the sentences call two, and keeps what they call one or cannot settle", () => {
  const idx = createNominalIndex({ posPrior: { forms: { buck: { PROPN: 9 }, whined: { PROPN: 9 }, john: { PROPN: 9 }, thornton: { PROPN: 9 } } }, framePrior: { frames: {} } }); const T = ["Buck whined", "Buck whined", "John Thornton", "John Thornton"]; T.forEach((text) => idx.add({ text }));
  const glued = (oneName) => idx.beings({ oneName }).filter((x) => x.basis === "compound").map((x) => x.surface).sort();
  assert.deepEqual(glued(null), ["buck whined", "john thornton"]); assert.deepEqual(glued(() => null), ["buck whined", "john thornton"]); assert.deepEqual(glued((a) => a === "john"), ["john thornton"]); });
