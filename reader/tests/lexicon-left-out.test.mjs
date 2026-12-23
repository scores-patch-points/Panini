// A read that left the hyperlexicon out never looks clean: read without it, or asked and not answered, is a named gap on the result.
import test from "node:test";
import assert from "node:assert/strict";

process.env.KHORA_NO_PHAROS_GATE = "1"; // the gap is on the entry itself; the log is not what is tested here
process.env.HL_DOOR = "http://127.0.0.1:1"; // a door that nothing answers
const { readDocument, readForDoor } = await import("../reading.js");
const { makeHyperlexicon } = await import("../organs/lexicon.js");

const TEXT = "Mr. Hale went to the harbour. He saw a boat there. The boat left at noon, and he watched it go.";
const read = (opts) => readDocument(TEXT, { language: "en", minCharacters: 0, allowDegraded: true, ...opts });
const names = (w) => (w.gaps ?? []).map((g) => g.gap).filter((g) => String(g).includes("hyperlexicon"));

test("lexicon: false files hyperlexicon_not_asked", async () => {
  assert.deepEqual(names(await read({ lexicon: false })), ["hyperlexicon_not_asked"]);
  assert.deepEqual(names(await readForDoor(TEXT, { language: "en", lexicon: false, allowDegraded: true })), ["hyperlexicon_not_asked"]);
});

test("a door that does not answer files hyperlexicon_unanswered", async () => {
  assert.deepEqual(names(await read({})), ["hyperlexicon_unanswered"]);
  assert.deepEqual(names(await readForDoor(TEXT, { language: "en", allowDegraded: true })), ["hyperlexicon_unanswered"]);
});

test("a hyperlexicon that answers files neither, even after one that did not", async () => {
  const ask = async ({ asks }) => ({ head: "test", answers: asks.map((a) => ({ surfaces: {} })) });
  assert.deepEqual(names(await read({ lexicon: makeHyperlexicon({ ask }) })), []);
  let up = false;
  const lexicon = makeHyperlexicon({ ask: async (b) => (up ? ask(b) : null) });
  assert.deepEqual(names(await read({ lexicon })), ["hyperlexicon_unanswered"]);
  up = true;
  assert.deepEqual(names(await read({ lexicon })), []);
});
