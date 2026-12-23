import test from "node:test"; import assert from "node:assert/strict"; import { readFileSync } from "node:fs";
import { linkWords, wordLinksOf, linkTable } from "../adapters/text/word-links.js";
const row = (id, form, lemma, upos, feats, head, deprel) => ({ id, form, lemma, upos, feats, head, deprel });
const CLARA = [[row(1, "Clara", "Clara", "PROPN", "Number=Sing", 2, "nsubj"), row(2, "laughed", "laugh", "VERB", "Tense=Past", 0, "root")], [row(1, "She", "she", "PRON", "Case=Nom|Gender=Fem|Number=Sing|Person=3|PronType=Prs", 2, "nsubj"), row(2, "left", "leave", "VERB", "Tense=Past", 0, "root")]];

test("every candidate is passed up with its belief, and the beliefs with 'nothing' make one", () => {
  const [l] = linkWords(CLARA); assert.equal(l.possible.length, 1); assert.ok(Math.abs(l.possible.reduce((a, x) => a + x.belief, l.nothing) - 1) < 1e-9);
  assert.deepEqual(l.to, { s: 0, k: 0 });
});
test("a word with nothing before it points at nothing", () => { const [l] = linkWords([CLARA[1]]); assert.equal(l.to, null); assert.equal(l.nothing, 1); });
test("no candidate stands after the word that points", () => { for (const l of linkWords([...CLARA, ...CLARA])) for (const p of l.possible) assert.ok(p.to.s < l.s || (p.to.s === l.s && p.to.k < l.k)); });
test("the same words in another alphabet, same grammar, same answer: nothing is read off the letters", () => {
  const other = CLARA.map((R) => R.map((r) => ({ ...r, form: [...r.form].reverse().join("") + "ж", lemma: [...r.lemma].reverse().join("") + "ж" })));
  assert.deepEqual(linkWords(other).map((l) => l.to), linkWords(CLARA).map((l) => l.to));
});
test("on an entry: places in the text and the cast's being", () => {
  const text = "Clara laughed. She left.", lines = (R) => R.map((r) => [r.id, r.form, r.lemma, r.upos, "_", r.feats, r.head, r.deprel, "_", "_"].join("\t"));
  const entry = { cast: [{ ref: "clara", mentionSpans: [[0, 5]] }], eot: [{ order: 0, offset: 0, surface: { text: "Clara laughed.", lines: lines(CLARA[0]) } }, { order: 1, offset: 15, surface: { text: "She left.", lines: lines(CLARA[1]) } }] };
  const { links: [l] } = wordLinksOf(entry, text); assert.deepEqual([l.word, l.at, l.to, l.ref, l.guess], ["She", [15, 18], [0, 5], "clara", true]); assert.equal(l.possible[0].ref, "clara");
});
test("off is a typed gap, never silence", () => { process.env.PANINI_WORD_LINKS = "off"; try { assert.equal(linkTable(), null); assert.equal(wordLinksOf({ eot: [] }, "").gap, "word_links_off"); } finally { delete process.env.PANINI_WORD_LINKS; } });
test("the table says what it learned from, and only from texts whose licence allows release", () => {
  const t = JSON.parse(readFileSync(new URL("../../tables/word-links.json", import.meta.url), "utf8")); assert.ok(t.learnedFrom.sets.length); for (const s of ["cs_pdt", "cs_pcedt", "de_potsdamcc", "fr_ancor", "tr_itcc", "hi_hdtb"]) assert.ok(!t.learnedFrom.sets.includes(s));
});
