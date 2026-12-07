import test from "node:test"; import assert from "node:assert/strict";
import { layeredReader, ESCALATE_WORDS, violations, mend } from "./layered-reader.mjs";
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

test("a parse with one verb and two subjects is a surprise: the other reading stands if it has fewer impossibilities", () => {
  const bad = [{ id: 1, head: 3, deprel: "nsubj" }, { id: 2, head: 3, deprel: "nsubj" }, { id: 3, head: 0, deprel: "root", upos: "VERB", by: "stanza" }];
  const good = [{ id: 1, head: 3, deprel: "nsubj" }, { id: 2, head: 1, deprel: "flat" }, { id: 3, head: 0, deprel: "root", upos: "VERB", by: "ours" }];
  assert.equal(violations(bad), 1); assert.equal(violations(good), 0);
  const r = layeredReader({ ours: () => good, stanza: () => bad, escalateWords: 1 });
  assert.equal(r.rowsOf("King Leopold applied")[0].deprel, "nsubj"); assert.equal(r.rowsOf("King Leopold applied")[1].deprel, "flat", "ours stands where the neural parse is impossible"); assert.equal(r.stats().repaired, 1);
  const r2 = layeredReader({ ours: () => bad, stanza: () => good, escalateWords: 99 });
  assert.equal(r2.rowsOf("King Leopold applied")[1].deprel, "flat", "a short sentence ours cannot read well-formed goes up and the neural reading stands");
});

test("two adjacent proper nouns made two subjects of one verb are mended into one name; a participle with no subject is no root", () => {
  const rows = [{ id: 1, upos: "PROPN", head: 3, deprel: "nsubj" }, { id: 2, upos: "PROPN", head: 3, deprel: "nsubj" }, { id: 3, upos: "VERB", head: 0, deprel: "root", feats: "VerbForm=Fin" }];
  const m = mend(rows); assert.equal(m[1].deprel, "flat"); assert.equal(m[1].head, 1); assert.equal(violations(m), 0); assert.equal(rows[1].deprel, "nsubj", "the original is not changed");
  assert.equal(violations([{ id: 1, upos: "VERB", head: 0, deprel: "root", feats: "VerbForm=Ger" }]), 1);
});

test("a sentence can be sent back: the other layer's reading is chosen, kept, and counted", () => {
  const one = [{ id: 1, head: 0, deprel: "root", upos: "VERB", by: "ours" }], two = [{ id: 1, head: 0, deprel: "root", upos: "VERB", by: "stanza" }];
  const r = layeredReader({ ours: () => one, stanza: () => two, escalateWords: 99 });
  assert.equal(r.rowsOf("go")[0].by, "ours"); assert.equal(r.other("go"), "stanza");
  assert.equal(r.choose("go", undefined, "stanza"), true); assert.equal(r.rowsOf("go")[0].by, "stanza", "the chosen reading stands and is kept"); assert.equal(r.stats().sentBack, 1);
});
