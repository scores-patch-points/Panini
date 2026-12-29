// stamp-ledger.test.mjs — THE READ'S OWN REFERENT ON THE NODE. The ledger posits a referent from an event and addresses it by that event, so its ids carry a place;
// the cast's `ref` is the first spelling admitted and carries none. This is the one place a referent reaches the EOT, and it takes the ledger's id, never the cast's.
// Nothing here reads the library, the dictionary or another part: a record, its tokens' places and a ledger are handed in, as read-core hands them in on a real read.
import test from "node:test"; import assert from "node:assert/strict";
import { stampLedger } from "./read-core.mjs";

const record = (keys) => ({ meaning: { nodes: keys.map((k) => ({ key: `n${k}`, lemma: "x", upos: "PROPN", feats: [], markers: [] })), markers: [], arcs: [] },
  surface: { keyOfId: Object.fromEntries(keys.map((k) => [k, `n${k}`])) } });
const places = (rec, toks) => new Map([[rec, toks.map((t) => ({ ...t, key: `n${t.id}` }))]]);
const refOf = (rec, k) => rec.meaning.nodes.find((n) => n.key === `n${k}`)?.referent ?? null;
const ledger = (refs, spans) => ({ referents: refs, spans });

test("a mention gets ONE node: its own root, the token whose head is outside the span", () => {
  const rec = record([1, 2, 3, 9]);
  const toks = [{ id: 1, head: 3, start: 0, end: 7 }, { id: 2, head: 3, start: 8, end: 15 }, { id: 3, head: 9, start: 16, end: 21 }, { id: 9, head: 0, start: 22, end: 27 }];
  const n = stampLedger({ eot: [rec], places: places(rec, toks),
    ledger: ledger([{ id: "ref_aa", mentions: ["spn_1"] }], [{ id: "spn_1", unit: "utf16", at: [0, 21] }]) });
  assert.equal(n, 1);
  assert.equal(refOf(rec, 3), "ref_aa", "the span's root carries it");
  assert.deepEqual([refOf(rec, 1), refOf(rec, 2), refOf(rec, 9)], [null, null, null],
    "every word of a name must not become its own node saying it is the same referent as the others");
});

test("two mentions of one referent give two nodes — the pair, if there is anything to decide", () => {
  const rec = record([1, 2, 3]);
  const toks = [{ id: 1, head: 2, start: 0, end: 4 }, { id: 2, head: 0, start: 5, end: 9 }, { id: 3, head: 2, start: 10, end: 14 }];
  assert.equal(stampLedger({ eot: [rec], places: places(rec, toks),
    ledger: ledger([{ id: "ref_bb", mentions: ["s1", "s2"] }], [{ id: "s1", unit: "utf16", at: [0, 4] }, { id: "s2", unit: "utf16", at: [10, 14] }]) }), 2);
  assert.equal(refOf(rec, 1), "ref_bb"); assert.equal(refOf(rec, 3), "ref_bb");
});

test("IT IS THE LEDGER'S ID: nothing spelled is ever put on a node", () => {
  const rec = record([1]);
  stampLedger({ eot: [rec], places: places(rec, [{ id: 1, head: 0, start: 0, end: 8 }]),
    ledger: ledger([{ id: "ref_cc", face: "Socrates", engine: "ref:auto:socrates", mentions: ["s1"] }], [{ id: "s1", unit: "utf16", at: [0, 8], text: "Socrates" }]) });
  assert.equal(refOf(rec, 1), "ref_cc");
  assert.doesNotMatch(refOf(rec, 1), /socrates|Socrates|auto/, "two askers' Socrates must not be one referent because they are spelled the same");
});

test("the NARROWEST span containing a token wins, so a mention inside a mention still names its own", () => {
  const rec = record([1, 2]);
  stampLedger({ eot: [rec], places: places(rec, [{ id: 1, head: 2, start: 0, end: 5 }, { id: 2, head: 0, start: 6, end: 11 }]),
    ledger: ledger([{ id: "ref_whole", mentions: ["w"] }, { id: "ref_inner", mentions: ["i"] }],
      [{ id: "w", unit: "utf16", at: [0, 11] }, { id: "i", unit: "utf16", at: [0, 5] }]) });
  assert.equal(refOf(rec, 1), "ref_inner");
});

test("a span no referent claims, another unit, or no ledger: nothing is stamped and nothing throws", () => {
  const toks = [{ id: 1, head: 0, start: 0, end: 4 }];
  const bare = () => { const r = record([1]); return { r, p: places(r, toks) }; };
  for (const L of [null, ledger([], [{ id: "s1", unit: "utf16", at: [0, 4] }]),
    ledger([{ id: "ref_a", mentions: ["s1"] }], [{ id: "s1", unit: "ms", at: [0, 4] }]),            // an audio range: a reader for it does not exist yet, and is not guessed at
    ledger([{ id: "ref_a", mentions: ["other"] }], [{ id: "s1", unit: "utf16", at: [0, 4] }]),
    ledger([{ id: null, mentions: ["s1"] }], [{ id: "s1", unit: "utf16", at: [0, 4] }])]) {
    const { r, p } = bare(); assert.equal(stampLedger({ eot: [r], places: p, ledger: L }), 0); assert.equal(refOf(r, 1), null);
  }
  const { r, p } = bare();
  assert.equal(stampLedger({ eot: [r], places: null, ledger: ledger([{ id: "ref_a", mentions: ["s1"] }], [{ id: "s1", unit: "utf16", at: [0, 4] }]) }), 0,
    "without the tokens' places a span cannot be joined to a node, and is not guessed at");
  assert.equal(stampLedger({}), 0);
});

test("a record whose tokens were never placed is passed over, not forced", () => {
  const rec = record([1]);
  assert.equal(stampLedger({ eot: [rec], places: new Map(),
    ledger: ledger([{ id: "ref_a", mentions: ["s1"] }], [{ id: "s1", unit: "utf16", at: [0, 4] }]) }), 0);
});

test("a span whose tokens are all inside it takes the first as root rather than none", () => {
  const rec = record([1, 2]);
  const n = stampLedger({ eot: [rec], places: places(rec, [{ id: 1, head: 2, start: 0, end: 4 }, { id: 2, head: 1, start: 5, end: 9 }]),
    ledger: ledger([{ id: "ref_a", mentions: ["s1"] }], [{ id: "s1", unit: "utf16", at: [0, 9] }]) });   // a cycle: no token's head is outside
  assert.equal(n, 1); assert.equal(refOf(rec, 1), "ref_a");
});

test("several sentences: each record is stamped from its own tokens' places", () => {
  const a = record([1]), b = record([1]);
  const p = new Map([[a, [{ id: 1, head: 0, key: "n1", start: 0, end: 4 }]], [b, [{ id: 1, head: 0, key: "n1", start: 100, end: 104 }]]]);
  assert.equal(stampLedger({ eot: [a, b], places: p,
    ledger: ledger([{ id: "ref_a", mentions: ["s1", "s2"] }], [{ id: "s1", unit: "utf16", at: [0, 4] }, { id: "s2", unit: "utf16", at: [100, 104] }]) }), 2);
  assert.equal(refOf(a, 1), "ref_a"); assert.equal(refOf(b, 1), "ref_a");
});
