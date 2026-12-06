import test from "node:test"; import assert from "node:assert/strict";
import { layeredReader, ESCALATE_WORDS } from "./layered-reader.mjs";
const rows = (n, by) => Array.from({ length: n }, (_, i) => ({ id: i + 1, form: "w" + i, upos: i === 0 ? "VERB" : "NOUN", by }));
const words = (t) => String(t).split(/\s+/).filter(Boolean).length;
const mk = (extra = {}) => { const calls = { ours: 0, stanza: 0, batch: [] }; const r = layeredReader({ ours: (t) => { calls.ours++; return rows(words(t), "ours"); }, stanza: (t) => { calls.stanza++; return rows(words(t), "stanza"); }, stanzaPrefetch: (xs) => calls.batch.push(...xs), ...extra }); return { r, calls }; };
const short = "a short sentence here", long = Array.from({ length: ESCALATE_WORDS + 2 }, (_, i) => "word" + i).join(" ");
test("a short sentence stays with our parser; a long one goes up once and is remembered", () => {
  const { r, calls } = mk();
  assert.equal(r.rowsOf(short)[0].by, "ours"); assert.equal(calls.stanza, 0);
  assert.equal(r.rowsOf(long)[0].by, "stanza"); assert.equal(r.rowsOf(long)[0].by, "stanza"); assert.equal(calls.stanza, 1, "the second reading is from memory");
  const s = r.stats(); assert.deepEqual([s.ours, s.stanza, s.memory], [1, 1, 1]); assert.deepEqual(s.kosa, { 0: 1, 1: 1, 2: 1 }, "the layers are the kośas, counted by number");
});
test("a sentence the pharos already remembers is given back with nothing parsed", () => {
  const { r, calls } = mk({ recalled: (t) => (t === long ? rows(3, "remembered") : null) });
  assert.equal(r.rowsOf(long)[0].by, "remembered"); assert.equal(calls.ours + calls.stanza, 0);
});
test("with no neural parser the reader is layers 0 and 1, and says what would have gone up; a failing one falls back and is counted", () => {
  const a = mk({ stanza: null }); assert.equal(a.r.rowsOf(long)[0].by, "ours"); assert.equal(a.r.stats().wouldEscalate, 1);
  const b = mk({ stanza: () => { throw new Error("refused"); } }); assert.equal(b.r.rowsOf(long)[0].by, "ours"); assert.equal(b.r.stats().stanzaFailed, 1);
});
test("a page of sentences sends only its long, unremembered ones up, in one batch", () => {
  const { r, calls } = mk(); r.prefetch([short, long, long + " extra"]); assert.deepEqual(calls.batch, [long, long + " extra"]);
});

test("a short line in which our parser finds no predicate (a laugh, a mark, a bare word) is asked of the neural parser too", () => {
  const calls = { stanza: 0 }; const r = layeredReader({ ours: (t) => String(t).split(" ").map((w, i) => ({ id: i + 1, form: w, upos: "NOUN", by: "ours" })), stanza: (t) => { calls.stanza++; return [{ id: 1, form: t, upos: "INTJ", by: "stanza" }]; } });
  assert.equal(r.rowsOf("HAHAHA")[0].by, "stanza"); assert.equal(calls.stanza, 1);
  const withVerb = layeredReader({ ours: () => [{ id: 1, upos: "VERB", by: "ours" }], stanza: () => { throw new Error("not asked"); } }); assert.equal(withVerb.rowsOf("be back")[0].by, "ours");
});
