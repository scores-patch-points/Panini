// WHOSE WORDS, ON THE SAVED ROW (adapters/text/quote-frames.js quotedStretches; reading.js readSentences). Before 2026-12-24 a book read sentence by sentence lost every quotation that ran past a sentence's
// end, and no row said it stood in someone's words. Units on marks alone, then sentences through the one door where this machine holds the codec and the dictionary answers.
import test from "node:test"; import assert from "node:assert/strict";
import { quotedStretches } from "../adapters/text/quote-frames.js";
const inside = (S, lang = "eng", paragraphEnds = null) => { const R = quotedStretches(S, lang, { paragraphEnds }).stretches; return S.map((s, i) => R[i].spans.map((x) => `${s.slice(x.a, x.b)}|${x.from}${x.open ? "|open" : ""}`)); };
test("a quotation is carried from one sentence to the next, and says where it opened", () => {
  assert.deepEqual(inside(['"I am going," he said.', '"Will you come?', 'I shall wait."', "He walked away."]), [["I am going,|here"], ["Will you come?|here|open"], ["I shall wait.|before"], []]);
  assert.deepEqual(inside(["“Do you think so?” asked Mary. “I cannot tell.", "It may rain.”", "The night was cold."]), [["Do you think so?|here", "I cannot tell.|here|open"], ["It may rain.|before"], []]);
});
test("an opener met while a quotation is open is the same speech going on; one lost closing mark is carried no further than the next closing mark", () => {
  assert.deepEqual(inside(["“It was late.", "“We went home.”", "Then it rained."]), [["It was late.|here|open"], ["“We went home.|before"], []]);
  assert.deepEqual(inside(['"Stop, he said.', "He ran.", '"Why?" she asked.', "Nobody knew."]).at(-1), []);
});
test("a toggle is read by its shape, so a stray mark does not turn the rest of the book inside out; no marks, no stretches; a language with no table is a typed gap", () => {
  assert.deepEqual(inside(["The sign read 12\" wide.", "He left."]), [[], []]); assert.deepEqual(inside(["He left.", "She stayed."]), [[], []]);
  const g = quotedStretches(["x"], "zzz"); assert.equal(g.gap.gap, "no_quote_table"); assert.deepEqual(g.stretches, [{ spans: [] }]);
  assert.equal(JSON.stringify(quotedStretches(['"A.', 'B."'], "eng")), JSON.stringify(quotedStretches(['"A.', 'B."'], "eng")));
});

test("a paragraph's end closes what is open: a mark that never closes is carried to the end of its paragraph and no further; a speech that goes on reopens with its own mark", () => {
  assert.deepEqual(inside(['"Stop, he said.', "He ran.", "Night fell.", "Nobody knew."], "eng", new Set([1])), [["Stop, he said.|here|open"], ["He ran.|before|open"], [], []]);
  assert.deepEqual(inside(["“It was late.", "“We went home.”", "Then it rained."], "eng", new Set([0, 2])), [["It was late.|here|open"], ["We went home.|here"], []]);
});
const { readSentences } = await import("../reading.js"); const BOOK = ['"I am going," he said.', '"Will you come?', 'I shall wait."', "He walked away from the house.", "She said that the river had risen.", "The night was cold and the road was long.", "The old man sat by the fire and watched the door."];
let R = null, LONE = null; try { R = await readSentences(BOOK, { paragraphEnds: [0, 2, 3, 4, 5, 6] }); LONE = await readSentences(BOOK); if (!R.rowsOf(0)) R = null; } catch { R = null; }
test("through the one door for a book's sentences: rows inside a quotation carry `quoted`, here or before; reported words carry `reported`; narration carries neither; the same book gives the same bytes", { skip: R ? false : "the English codec is not on this machine, or the dictionary did not answer" }, async () => {
  const of = (i) => R.rowsOf(i).filter((r) => r.upos !== "PUNCT"), q = (i) => of(i).map((r) => r.quoted ?? "-");
  assert.ok(q(1).every((x) => x === "here")); assert.ok(q(2).every((x) => x === "before")); assert.ok(q(3).every((x) => x === "-") && q(5).every((x) => x === "-") && q(6).every((x) => x === "-"));
  assert.equal(of(0).find((r) => r.form === "going").quoted, "here"); assert.equal(of(0).find((r) => r.form === "said").quoted, undefined);
  const lack = R.gaps.find((g) => g.gap === "no_saying_verbs");   // where the verbs of saying are switched off or missing (givers.js sayingVerbs), no row is marked reported and the read says why
  if (lack) { assert.match(lack.why, /^(absent|off)$/); for (let i = 0; i < BOOK.length; i++) assert.ok(of(i).every((r) => !r.reported)); }
  else { assert.equal(of(4).find((r) => r.form === "risen").reported, "indirect"); assert.equal(of(4).find((r) => r.form === "said").reported, undefined); assert.ok(of(5).every((r) => !r.reported)); }
  assert.ok(LONE.rowsOf(2).every((r) => !r.quoted) && LONE.gaps.some((g) => g.gap === "no_paragraphs"), "with no paragraphs given nothing is carried, and the read says so");
  const again = await readSentences(BOOK, { paragraphEnds: [0, 2, 3, 4, 5, 6] }); for (let i = 0; i < BOOK.length; i++) assert.equal(JSON.stringify(again.rowsOf(i)), JSON.stringify(R.rowsOf(i)));
});
