// cast-name-parts.test.mjs — the parse's own compound/flat marks join a name's parts to the being's mention; nothing else does.
import test from "node:test";
import assert from "node:assert/strict";
import { extendByParse } from "./cast-name-parts.js";

const text = "Mara Quillfeather was a Scottish botanist. Quillfeather died in Edinburgh.";
// the rows are the reader's: offsets relative to the sentence, id/head/deprel/upos as grammar-ud gives them
const s0 = "Mara Quillfeather was a Scottish botanist.";
const rows0 = [
  { id: 1, form: "Mara", upos: "PROPN", head: 2, deprel: "compound", start: 0, end: 4 },
  { id: 2, form: "Quillfeather", upos: "PROPN", head: 6, deprel: "nsubj", start: 5, end: 17 },
  { id: 3, form: "was", upos: "AUX", head: 6, deprel: "cop", start: 18, end: 21 },
  { id: 6, form: "botanist", upos: "NOUN", head: 0, deprel: "root", start: 32, end: 40 },
];
const s1 = "Quillfeather died in Edinburgh.";
const rows1 = [
  { id: 1, form: "Quillfeather", upos: "PROPN", head: 2, deprel: "nsubj", start: 0, end: 12 },
  { id: 2, form: "died", upos: "VERB", head: 0, deprel: "root", start: 13, end: 17 },
];
const parsed = [{ order: 0, offset: 0, text: s0, rows: rows0 }, { order: 1, offset: s0.length + 1, text: s1, rows: rows1 }];
const second = s0.length + 1;
const cast = [{ ref: "ref:auto:quillfeather", surface: "Quillfeather", allSurfaces: ["Quillfeather"], mentionSpans: [[5, 17], [second, second + 12]], mentionsAt: [5, second], standing: "referent" }];

test("a sentence-initial proper-noun part the parse attaches as compound joins the mention; the other mention is left alone", () => {
  const r = extendByParse({ cast, parsed, text });
  assert.deepEqual(r.cast[0].mentionSpans, [[0, 17], [second, second + 12]]);
  assert.equal(r.cast[0].surface, "Mara Quillfeather");
  assert.deepEqual(r.cast[0].allSurfaces.sort(), ["Mara Quillfeather", "Quillfeather"]);
  assert.deepEqual(r.joined.map((j) => j.said), ["Mara Quillfeather"]);
});

test("bytes are carried when given", () => {
  const bytes = Array.from({ length: text.length + 1 }, (_, i) => i + 100);
  assert.equal(extendByParse({ cast, parsed, text, bytes }).cast[0].mentionsAt[0], 100);
});

test("no parse, or a part the parse does not attach as a name part, joins nothing", () => {
  assert.deepEqual(extendByParse({ cast, parsed: null, text }).cast, cast);
  const notAttached = parsed.map((p, i) => (i ? p : { ...p, rows: rows0.map((r) => (r.id === 1 ? { ...r, deprel: "nmod" } : r)) }));
  assert.deepEqual(extendByParse({ cast, parsed: notAttached, text }).cast[0].mentionSpans[0], [5, 17]);
});

test("a part that is not a proper noun, or a head that is not one, is left out", () => {
  const common = parsed.map((p, i) => (i ? p : { ...p, rows: rows0.map((r) => (r.id === 1 ? { ...r, upos: "NOUN" } : r)) }));
  assert.deepEqual(extendByParse({ cast, parsed: common, text }).cast[0].mentionSpans[0], [5, 17]);
  const headNoun = parsed.map((p, i) => (i ? p : { ...p, rows: rows0.map((r) => (r.id === 2 ? { ...r, upos: "NOUN" } : r)) }));
  assert.deepEqual(extendByParse({ cast, parsed: headNoun, text }).cast[0].mentionSpans[0], [5, 17]);
});

test("a part separated by more than white space is not joined", () => {
  const far = "Mara, Quillfeather was a Scottish botanist.";
  const rows = [{ ...rows0[0], end: 4 }, { ...rows0[1], start: 6, end: 18 }];
  const c = [{ ref: "r", surface: "Quillfeather", allSurfaces: ["Quillfeather"], mentionSpans: [[6, 18]], mentionsAt: [6] }];
  assert.deepEqual(extendByParse({ cast: c, parsed: [{ order: 0, offset: 0, text: far, rows }], text: far }).cast[0].mentionSpans, [[6, 18]]);
});
