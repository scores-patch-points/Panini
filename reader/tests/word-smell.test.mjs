import test from "node:test"; import assert from "node:assert/strict";
import { linkWords } from "../adapters/text/word-links.js"; import { smellOf, linkWordsSmelled, smellDoor } from "../adapters/text/word-smell.js";
const row = (id, form, upos, feats, head, deprel) => ({ id, form, lemma: form.toLowerCase(), upos, feats, head, deprel });
const S = [[row(1, "Smith", "NOUN", "Number=Sing", 2, "nsubj"), row(2, "found", "VERB", "_", 0, "root"), row(3, "theory", "NOUN", "Number=Sing", 2, "obj")], [row(1, "He", "PRON", "Gender=Masc|Number=Sing|Person=3|PronType=Prs", 2, "nsubj"), row(2, "slept", "VERB", "_", 0, "root")]];
// an embedder of the test's own: one direction for beings, one for things, one for the rest
const embed = async (T) => T.map((t) => [/smith|someone|who|person|he /i.test(t) ? 1 : 0, /theory|something|what|thing/i.test(t) ? 1 : 0, 0.5]);
const table = (w) => ({ mean: 0, sd: 1, weights: { all: [0, 0, 0, w] } });
test("smell moves belief towards the candidate that fits where the word stands, and turned round moves it away", async () => {
  const of = (L) => L[0].possible.find((p) => p.to.k === 0).belief, plain = of(linkWords(S)); assert.ok(of(await linkWordsSmelled(S, { embed, table: table(0.2) })) > plain); assert.ok(of(await linkWordsSmelled(S, { embed, table: table(-0.2) })) < plain);
});
test("weights of nothing change nothing", async () => assert.deepEqual(await linkWordsSmelled(S, { embed, table: table(0) }), linkWords(S)));
test("every fact is there for each candidate, and the slot is told against the others", async () => { const m = (await smellOf(S, { embed, table: table(1) })).get("1.0"); assert.equal(m.size, 2); assert.ok([...m.values()].every((x) => x.length === 4 && x.every(Number.isFinite))); assert.ok(Math.abs([...m.values()].reduce((a, x) => a + x[3], 0)) < 1e-9); });
test("no embedder is a typed gap, never a silent fallback", async () => assert.ok((await smellDoor({})).gap));
