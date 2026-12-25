// signals.test.mjs: the five tests on made-up rows, and the honesty measure on made-up numbers. Nothing here reads a treebank or a priors folder.
//   node --test eval/signals/signals.test.mjs
import test from "node:test"; import assert from "node:assert/strict";
import { SIGNALS, FIELDS, dictionaryAgainst, shapeOf, sameReading, bareOf, tiesOf, rivalsDisagree, personDisagrees } from "../../scripts/signals.mjs";
import { sums, ratioOf, lineOf, passes, honesty, rng, DEALS, BAR } from "../../scripts/signal-honesty.mjs";

const row = (id, form, upos, head, deprel, feats = "_", start = null) => ({ id, form, upos, head, deprel, feats, start });

test("five signals, and a 'can speak' beside each", () => { assert.equal(SIGNALS.length, 5); for (const s of SIGNALS) assert.ok(FIELDS.includes(s) && FIELDS.includes(`${s}Can`)); });

test("dictionary: accused when the class is less likely with the dictionary's sorts than without; silent with no table or no word held", () => {
  const T = { prior: { NOUN: 0.4, VERB: 0.2, ADJ: 0.1 }, sorts: { noun: { NOUN: 0.9, VERB: 0.01, ADJ: 0.001 }, verb: { NOUN: 0.02, VERB: 0.97, ADJ: 0.002 } } };
  const held = { talo: ["noun"], kura: ["noun", "verb"] }, sortsOf = (w) => held[w] ?? null;
  assert.deepEqual(dictionaryAgainst([row(1, "talo", "NOUN", 2, "nsubj"), row(2, "kura", "VERB", 0, "root")], sortsOf, T), { can: true, accused: false, against: 0 });
  assert.deepEqual(dictionaryAgainst([row(1, "talo", "ADJ", 2, "amod"), row(2, "kura", "VERB", 0, "root")], sortsOf, T), { can: true, accused: true, against: 1 });
  assert.equal(dictionaryAgainst([row(1, "mipo", "ADJ", 0, "root")], sortsOf, T).can, false, "a word the dictionary does not hold: silent");
  assert.equal(dictionaryAgainst([row(1, "talo", "ADJ", 0, "root")], sortsOf, null).can, false, "no table for the language: silent");
  assert.equal(dictionaryAgainst([row(1, "talo", "PUNCT", 0, "punct")], sortsOf, T).can, false, "a mark is not asked about");
});

test("same: the mark cut is the reader's own last row when the reader classes it as a mark, and letters are lowered", () => {
  const rows = [row(1, "Talo", "NOUN", 2, "nsubj", "_", 0), row(2, "kura", "VERB", 0, "root", "_", 5), row(3, "#", "PUNCT", 2, "punct", "_", 9)];
  assert.deepEqual(bareOf("Talo kura#", rows), { text: "talo kura", dropped: true });
  assert.deepEqual(bareOf("talo kura", rows.slice(0, 2)), { text: "talo kura", dropped: false }, "no mark, no capital: nothing changes");
  assert.deepEqual(bareOf("#", [row(1, "#", "PUNCT", 0, "root", "_", 0)]), { text: "#", dropped: false }, "a saying that is only a mark keeps it");
  assert.ok(sameReading(rows.slice(0, 2), [row(1, "talo", "NOUN", 2, "nsubj:x"), row(2, "kura", "VERB", 0, "root")]), "subtypes are left out");
  assert.ok(!sameReading(rows.slice(0, 2), [row(1, "talo", "NOUN", 0, "root"), row(2, "kura", "NOUN", 1, "nmod")]));
  assert.ok(!sameReading(rows.slice(0, 2), null));
  assert.equal(shapeOf(rows).length, 3);
});

test("trip: ties are compared without order and without marks", () => {
  const a = [row(1, "Talo", "NOUN", 2, "nsubj"), row(2, "kura", "VERB", 0, "root"), row(3, "#", "PUNCT", 2, "punct")], b = [row(1, "Kura", "VERB", 0, "root"), row(2, "talo", "NOUN", 1, "nsubj")];
  assert.equal(tiesOf(a), tiesOf(b));
  assert.notEqual(tiesOf(a), tiesOf([row(1, "Kura", "NOUN", 0, "root"), row(2, "talo", "NOUN", 1, "nmod")]));
});

test("rivals: accused when the parses differ on root or on a subject tie; another difference is not an accusation; one parse is silent", () => {
  const p1 = [row(1, "talo", "NOUN", 2, "nsubj"), row(2, "kura", "VERB", 0, "root"), row(3, "mipo", "NOUN", 2, "obj")], p2 = [p1[0], p1[1], row(3, "mipo", "NOUN", 2, "obl")], p3 = [row(1, "talo", "NOUN", 0, "root"), row(2, "kura", "VERB", 1, "acl"), p1[2]];
  assert.deepEqual(rivalsDisagree([p1, p2]), { can: true, accused: false });
  assert.deepEqual(rivalsDisagree([p1, p2, p3]), { can: true, accused: true });
  assert.deepEqual(rivalsDisagree([p1]), { can: false, accused: false });
});

test("person: a subject and its verb, or the verb's helper, both carrying a person; a subject with no person is not assumed third", () => {
  assert.deepEqual(personDisagrees([row(1, "mi", "PRON", 2, "nsubj", "Person=1"), row(2, "kura", "VERB", 0, "root", "Person=3|Tense=Past")]), { can: true, accused: true });
  assert.deepEqual(personDisagrees([row(1, "mi", "PRON", 2, "nsubj", "Person=1"), row(2, "kura", "VERB", 0, "root", "Person=1")]), { can: true, accused: false });
  assert.deepEqual(personDisagrees([row(1, "mi", "PRON", 3, "nsubj", "Person=1"), row(2, "sa", "AUX", 3, "aux", "Person=2"), row(3, "kura", "VERB", 0, "root", "VerbForm=Part")]), { can: true, accused: true }, "the helper speaks where the verb carries no person");
  assert.deepEqual(personDisagrees([row(1, "talo", "NOUN", 2, "nsubj", "Number=Sing"), row(2, "kura", "VERB", 0, "root", "Person=1")]), { can: false, accused: false });
});

test("the ratio is Mantel-Haenszel over exact lengths, worked by hand", () => {
  // length 5: 2 accused (2 wrong), 2 unaccused (1 wrong); length 9: 1 accused (1 wrong), 3 unaccused (1 wrong)
  const accused = [1, 1, 0, 0, 1, 0, 0, 0], wrong = [1, 1, 1, 0, 1, 1, 0, 0], length = [5, 5, 5, 5, 9, 9, 9, 9], s = sums(accused, wrong, length);
  assert.equal(s.up, (2 * 2) / 4 + (1 * 3) / 4); assert.equal(s.down, (1 * 2) / 4 + (1 * 1) / 4); assert.ok(Math.abs(ratioOf(s) - 1.75 / 0.75) < 1e-12);
  assert.deepEqual(sums([1, 1], [1, 0], [3, 3]), { up: 0, down: 0 }, "a length with no unaccused sentence adds nothing"); assert.equal(ratioOf({ up: 1, down: 0 }), null);
});

test("the dealt line is the 198th of 200; a ratio must reach the bar and be above the line", () => {
  const dealt = Array.from({ length: 200 }, (_, i) => i + 1); assert.equal(lineOf(dealt), 198); assert.equal(lineOf([...dealt.slice(0, 197), null, null, null]), Infinity, "a deal with no ratio counts against the signal");
  assert.equal(DEALS, 200); assert.equal(BAR, 2.0); assert.ok(passes(2.5, 1.4)); assert.ok(!passes(1.9, 1.2)); assert.ok(!passes(2.5, 2.6)); assert.ok(!passes(null, 1));
});

test("planted: a signal that follows the truth passes; the same accusations given to chance do not; the same seed gives the same answer", () => {
  const rnd = rng(7), langs = ["aaa", "bbb", "ccc"].map((stem) => { const n = 240, length = Array.from({ length: n }, () => 3 + Math.floor(rnd() * 6)), wrong = length.map(() => +(rnd() < 0.3)); return { stem, length, wrong, true: wrong.map((w) => +(rnd() < (w ? 0.8 : 0.1))), chance: wrong.map(() => +(rnd() < 0.3)) }; });
  const honest = honesty(langs.map((L) => ({ stem: L.stem, accused: L.true, wrong: L.wrong, length: L.length })), 0), blind = honesty(langs.map((L) => ({ stem: L.stem, accused: L.chance, wrong: L.wrong, length: L.length })), 1);
  assert.ok(honest.pooled.passes && honest.pooled.ratio > 3, `ratio ${honest.pooled.ratio}`); assert.ok(!blind.pooled.passes, `ratio ${blind.pooled.ratio}, line ${blind.pooled.line}`);
  assert.ok(honest.pooled.dealtMiddle > 0.7 && honest.pooled.dealtMiddle < 1.4, "dealt accusations sit near 1");
  assert.deepEqual(honesty(langs.map((L) => ({ stem: L.stem, accused: L.true, wrong: L.wrong, length: L.length })), 0), honest);
});
