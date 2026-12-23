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

// ---- cases from an independent review of the first version
const row = (id, form, upos, head, deprel, start, end) => ({ id, form, upos, head, deprel, start, end });
const being = (ref, spans) => ({ ref, surface: "x", allSurfaces: ["x"], mentionSpans: spans, mentionsAt: spans.map(([a]) => a), standing: "referent" });

test("a join in a later sentence uses that sentence's own offset", () => {
  const t = "Hello there.\nMara Quillfeather came.";
  const parsedT = [{ order: 0, offset: 0, text: "Hello there.", rows: [row(1, "Hello", "INTJ", 0, "root", 0, 5)] },
    { order: 1, offset: 13, text: "Mara Quillfeather came.", rows: [row(1, "Mara", "PROPN", 2, "compound", 0, 4), row(2, "Quillfeather", "PROPN", 3, "nsubj", 5, 17), row(3, "came", "VERB", 0, "root", 18, 22)] }];
  assert.deepEqual(extendByParse({ cast: [being("q", [[18, 30]])], parsed: parsedT, text: t }).cast[0].mentionSpans, [[13, 30]]);
});

test("CRLF: rows are in newline-normalised space, spans in raw space; toRaw makes them meet", () => {
  const raw = "Hello\r\nthere Mara Quillfeather came.";      // CRLF at raw 5-6
  const norm = "Hello\nthere Mara Quillfeather came.";
  const parsedT = [{ order: 0, offset: 0, text: norm, rows: [row(1, "Mara", "PROPN", 2, "compound", 12, 16), row(2, "Quillfeather", "PROPN", 3, "nsubj", 17, 29), row(3, "came", "VERB", 0, "root", 30, 34)] }];
  const toRaw = (order, rel) => rel + (rel >= 6 ? 1 : 0);   // one character of the CRLF is gone from norm
  assert.deepEqual(extendByParse({ cast: [being("q", [[18, 30]])], parsed: parsedT, text: raw, toRaw }).cast[0].mentionSpans, [[13, 30]]);
});

test("a name written with a hyphen is not cut mid-word (Anne-Marie Quill stays Quill, not Marie Quill)", () => {
  const t = "Anne-Marie Quill left.";
  const rows = [row(1, "Anne", "PROPN", 3, "compound", 0, 4), row(2, "-", "PUNCT", 1, "punct", 4, 5), row(3, "Marie", "PROPN", 4, "compound", 5, 10), row(4, "Quill", "PROPN", 5, "nsubj", 11, 16), row(5, "left", "VERB", 0, "root", 17, 21)];
  assert.deepEqual(extendByParse({ cast: [being("q", [[11, 16]])], parsed: [{ order: 0, offset: 0, text: t, rows }], text: t }).cast[0].mentionSpans, [[11, 16]]);
});

test("a part that is already another being's mention is not taken", () => {
  const cast2 = [being("mara", [[0, 4]]), being("q", [[5, 17]])];
  const r = extendByParse({ cast: cast2, parsed, text });
  assert.deepEqual(r.cast[1].mentionSpans, [[5, 17]]);
  assert.equal(r.joined.length, 0);
});

test("a three-part name joins whole, and a part attached to another head does not join", () => {
  const t = "Mary Ann Quill left.";
  const rows = [row(1, "Mary", "PROPN", 3, "compound", 0, 4), row(2, "Ann", "PROPN", 3, "compound", 5, 8), row(3, "Quill", "PROPN", 4, "nsubj", 9, 14), row(4, "left", "VERB", 0, "root", 15, 19)];
  assert.deepEqual(extendByParse({ cast: [being("q", [[9, 14]])], parsed: [{ order: 0, offset: 0, text: t, rows }], text: t }).cast[0].mentionSpans, [[0, 14]]);
  const t2 = "Mara Quillfeather and Jones";
  const rows2 = [row(1, "Mara", "PROPN", 4, "compound", 0, 4), row(2, "Quillfeather", "PROPN", 0, "root", 5, 17), row(3, "and", "CCONJ", 4, "cc", 18, 21), row(4, "Jones", "PROPN", 2, "conj", 22, 27)];
  assert.deepEqual(extendByParse({ cast: [being("q", [[5, 17]])], parsed: [{ order: 0, offset: 0, text: t2, rows: rows2 }], text: t2 }).cast[0].mentionSpans, [[5, 17]]);
});

test("a mention that crosses a sentence boundary is left alone", () => {
  const t = "Mara Quillfeather. Next one.";
  const parsedT = [{ order: 0, offset: 0, text: "Mara Quillfeather.", rows: [row(1, "Mara", "PROPN", 2, "compound", 0, 4), row(2, "Quillfeather", "PROPN", 0, "root", 5, 17)] },
    { order: 1, offset: 19, text: "Next one.", rows: [row(1, "Next", "ADJ", 2, "amod", 0, 4), row(2, "one", "NUM", 0, "root", 5, 8)] }];
  assert.deepEqual(extendByParse({ cast: [being("b", [[5, 25]])], parsed: parsedT, text: t }).cast[0].mentionSpans, [[5, 25]]);   // starts in sentence 0, ends in sentence 1
});

test("two beings with the same span do not both claim the part twice in `joined`", () => {
  const r = extendByParse({ cast: [being("a", [[5, 17]]), being("b", [[5, 17]])], parsed, text });
  assert.equal(r.joined.filter((j) => j.from === 5).length, 2);   // one per being, never two for one being
  assert.deepEqual(new Set(r.joined.map((j) => j.ref)), new Set(["a", "b"]));
});
