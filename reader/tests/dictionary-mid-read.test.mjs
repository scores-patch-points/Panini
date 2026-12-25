// The dictionary answers for the WHOLE read, or there is no read: a door that answers the check before the read and then falls silent refuses the read (it used to leave one gap on a read that went on).
import test from "node:test"; import assert from "node:assert/strict";
process.env.KHORA_NO_PHAROS_GATE = "1"; delete process.env.KHORA_ALLOW_DEGRADED;
const { readDocument } = await import("../reading.js"), { makeHyperlexicon } = await import("../organs/lexicon.js");
// the check before the read asks the first 200 words of the first 4,000 characters: the opening is longer than that, so the closing sentences hold words the check never asked
const OPENING = "Mr. Hale went to the harbour. He saw a boat there. The boat left at noon, and he watched it go. ".repeat(45), CLOSING = "A walrus surfaced beside the jetty. Seven gulls quarrelled over a herring.", TEXT = OPENING + CLOSING;
const answer = ({ asks }) => ({ head: "test", answers: asks.map((a) => (a.op === "names" ? { surfaces: Object.fromEntries(a.surfaces.map((s) => [s, { written: [{ node: "n", kind: "lemma", of: [], pos: ["noun"] }] }])) } : { words: {} })) });
// answers `first` asks, then is silent; `calls` counts every ask
const falling = (first) => { const door = { calls: 0 }; door.lexicon = makeHyperlexicon({ ask: async (b) => (door.calls++ < first ? answer(b) : null) }); return door; };

test("the text is long enough that the check before the read does not ask its last words", () => assert.ok(OPENING.length > 4000));
test("a dictionary that answers throughout: the read stands, with no dictionary gap", async () => {
  const d = falling(Infinity), w = await readDocument(TEXT, { language: "en", minCharacters: 0, lexicon: d.lexicon });
  assert.ok(d.calls > 1, "the read asks the dictionary again after the check"); assert.equal((w.gaps ?? []).some((g) => String(g.gap).includes("hyperlexicon")), false);
});
test("a dictionary that stops answering after the check: the read is refused", async () => {
  const d = falling(1);
  await assert.rejects(readDocument(TEXT, { language: "en", minCharacters: 0, lexicon: d.lexicon }), /read refused: the dictionary stopped answering for eng during the read \(hyperlexicon_unanswered/);
  assert.ok(d.calls > 1, "it was asked again, and did not answer");
});
test("read degraded on purpose, the same read goes on and names the gap", async () => {
  const d = falling(1), w = await readDocument(TEXT, { language: "en", minCharacters: 0, lexicon: d.lexicon, allowDegraded: true });
  assert.ok((w.gaps ?? []).some((g) => g.gap === "hyperlexicon_unanswered"));
});
