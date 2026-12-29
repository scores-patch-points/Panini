// stamp-cast.test.mjs — THE CAST ON THE NODE. The reader knows which mentions are one referent; this is the one place that says so on the EOT it hands on.
// Nothing here reads the library, the dictionary or another part: a record and some rows are handed in, as read-core hands them in on a real read.
import test from "node:test"; import assert from "node:assert/strict";
import { stampCast } from "./read-core.mjs";

// a record as toEot returns one: nodes keyed opaquely, with keyOfId back to the rows' token ids
const record = (keys) => ({ meaning: { nodes: keys.map((k) => ({ key: `n${k}`, lemma: "x", upos: "PROPN", feats: [], markers: [] })), markers: [], arcs: [] },
  surface: { keyOfId: Object.fromEntries(keys.map((k) => [k, `n${k}`])) } });
const refOf = (rec, k) => rec.meaning.nodes.find((n) => n.key === `n${k}`)?.referent ?? null;

test("a mention gets ONE node: its own root, the token whose head is outside the span", () => {
  // "Dowager Empress Marya" as tokens 1-3, with 3 the root (its head is 9, outside); 9 is the verb
  const rows = [{ id: 1, head: 3, start: 0, end: 7 }, { id: 2, head: 3, start: 8, end: 15 }, { id: 3, head: 9, start: 16, end: 21 }, { id: 9, head: 0, start: 22, end: 27 }];
  const rec = record([1, 2, 3, 9]);
  assert.equal(stampCast({ record: rec, rows, offset: 0, cast: [{ ref: "ref:x", mentionSpans: [[0, 21]] }] }), 1);
  assert.equal(refOf(rec, 3), "ref:x", "the span's root carries it");
  assert.deepEqual([refOf(rec, 1), refOf(rec, 2), refOf(rec, 9)], [null, null, null],
    "every word of a name must not become its own node saying it is the same referent as the others");
});

test("two mentions of one referent give two nodes — the pair there is anything to decide about", () => {
  const rows = [{ id: 1, head: 2, start: 0, end: 4 }, { id: 2, head: 0, start: 5, end: 9 }, { id: 3, head: 2, start: 10, end: 14 }];
  const rec = record([1, 2, 3]);
  assert.equal(stampCast({ record: rec, rows, offset: 0, cast: [{ ref: "ref:a", mentionSpans: [[0, 4], [10, 14]] }] }), 2);
  assert.equal(refOf(rec, 1), "ref:a"); assert.equal(refOf(rec, 3), "ref:a");
});

test("the NARROWEST span containing a token wins, so a mention inside a mention still names its own", () => {
  const rows = [{ id: 1, head: 2, start: 0, end: 5 }, { id: 2, head: 0, start: 6, end: 11 }];
  const rec = record([1, 2]);
  stampCast({ record: rec, rows, offset: 0, cast: [{ ref: "ref:whole", mentionSpans: [[0, 11]] }, { ref: "ref:inner", mentionSpans: [[0, 5]] }] });
  assert.equal(refOf(rec, 1), "ref:inner");
});

test("a sentence's own offset is counted: spans are into the whole text, rows are into the sentence", () => {
  const rows = [{ id: 1, head: 0, start: 0, end: 4 }];
  const near = record([1]), far = record([1]);
  assert.equal(stampCast({ record: near, rows, offset: 100, cast: [{ ref: "ref:a", mentionSpans: [[100, 104]] }] }), 1);
  assert.equal(stampCast({ record: far, rows, offset: 0, cast: [{ ref: "ref:a", mentionSpans: [[100, 104]] }] }), 0,
    "without the offset a span would land on the wrong words");
});

test("no cast, no spans, or rows without offsets: nothing is stamped and nothing throws", () => {
  const rows = [{ id: 1, head: 0, start: 0, end: 4 }];
  for (const cast of [[], [{ ref: "ref:a" }], [{ ref: null, mentionSpans: [[0, 4]] }], [{ ref: "ref:a", mentionSpans: [["0", 4]] }]])
    assert.equal(stampCast({ record: record([1]), rows, offset: 0, cast }), 0);
  assert.equal(stampCast({ record: record([1]), rows: [{ id: 1, head: 0 }], offset: 0, cast: [{ ref: "ref:a", mentionSpans: [[0, 4]] }] }), 0,
    "a codec that gives no character offsets cannot be joined to a span, and is not guessed at");
  assert.equal(stampCast({ record: {}, rows, offset: 0, cast: [{ ref: "ref:a", mentionSpans: [[0, 4]] }] }), 0);
});

test("a token the record has no node for is passed over, not forced", () => {
  const rows = [{ id: 7, head: 0, start: 0, end: 4 }];
  assert.equal(stampCast({ record: record([1]), rows, offset: 0, cast: [{ ref: "ref:a", mentionSpans: [[0, 4]] }] }), 0);
});

test("a span whose tokens are all inside it takes the first as root rather than none", () => {
  const rows = [{ id: 1, head: 2, start: 0, end: 4 }, { id: 2, head: 1, start: 5, end: 9 }]; // a cycle: no token's head is outside
  const rec = record([1, 2]);
  assert.equal(stampCast({ record: rec, rows, offset: 0, cast: [{ ref: "ref:a", mentionSpans: [[0, 9]] }] }), 1);
  assert.equal(refOf(rec, 1), "ref:a");
});
