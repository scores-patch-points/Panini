import test from "node:test"; import assert from "node:assert/strict";
import { layeredReader, ESCALATE_WORDS, escalateWordsFrom, violations, mend } from "./layered-reader.mjs";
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

test("an outcome is logged with whether ours was the wrong reader (loop 5)", () => {
  const bad = [{ id: 1, head: 3, deprel: "nsubj" }, { id: 2, head: 3, deprel: "nsubj" }, { id: 3, head: 0, deprel: "root", upos: "VERB", by: "x" }];
  const good = [{ id: 1, head: 3, deprel: "nsubj" }, { id: 2, head: 1, deprel: "flat" }, { id: 3, head: 0, deprel: "root", upos: "VERB", by: "y" }];
  const r = layeredReader({ ours: () => bad, stanza: () => good, escalateWords: 99 });
  r.rowsOf("King Leopold applied");
  assert.deepEqual(r.outcomes()[0], { words: 3, oursWrong: true }, "Stanza beat ours, so ours was wrong");
  const r2 = layeredReader({ ours: () => good, stanza: () => bad, escalateWords: 1 });
  r2.rowsOf("King Leopold applied");
  assert.deepEqual(r2.outcomes()[0], { words: 3, oursWrong: false }, "ours beat Stanza, so ours was not wrong");
  assert.equal(r2.stats().oursWrong, 0, "no wrong counted where ours stood");
});

test("a send-back that rejects our reading is logged as ours wrong (loop 5)", () => {
  const one = [{ id: 1, head: 0, deprel: "root", upos: "VERB", by: "ours" }], two = [{ id: 1, head: 0, deprel: "root", upos: "VERB", by: "stanza" }];
  const r = layeredReader({ ours: () => one, stanza: () => two, escalateWords: 99 });
  r.rowsOf("go"); r.choose("go", undefined, "stanza");
  assert.deepEqual(r.outcomes()[0], { words: 1, oursWrong: true });
  assert.equal(r.stats().oursWrong, 1);
});

test("Stanza's correction of ours is kept as a training row for our parser (loop 2)", () => {
  const bad = [{ id: 1, head: 3, deprel: "nsubj" }, { id: 2, head: 3, deprel: "nsubj" }, { id: 3, head: 0, deprel: "root", upos: "VERB", by: "x" }];
  const good = [{ id: 1, head: 3, deprel: "nsubj" }, { id: 2, head: 1, deprel: "flat" }, { id: 3, head: 0, deprel: "root", upos: "VERB", by: "y" }];
  const r = layeredReader({ ours: () => bad, stanza: () => good, escalateWords: 99 });
  r.rowsOf("King Leopold applied");
  assert.equal(r.corrections().length, 1); assert.equal(r.corrections()[0].text, "King Leopold applied"); assert.equal(r.corrections()[0].rows[1].deprel, "flat", "the standing (neural) parse is the training target");
  assert.equal(r.stats().corrections, 1);
  const r2 = layeredReader({ ours: () => good, stanza: () => bad, escalateWords: 1 });
  r2.rowsOf("King Leopold applied");
  assert.equal(r2.corrections().length, 0, "ours winning leaves nothing to train on");
});

test("a sentence sent back from our reading to Stanza is a correction too (loop 2)", () => {
  const one = [{ id: 1, head: 0, deprel: "root", upos: "VERB", by: "ours" }], two = [{ id: 1, head: 0, deprel: "root", upos: "VERB", by: "stanza" }];
  const r = layeredReader({ ours: () => one, stanza: () => two, escalateWords: 99 });
  r.rowsOf("go"); r.choose("go", undefined, "stanza");
  assert.deepEqual(r.corrections()[0], { text: "go", rows: two });
});

test("the helix phases are counted, and fold() returns the two re-groundings", () => {
  const bad = [{ id: 1, head: 3, deprel: "nsubj" }, { id: 2, head: 3, deprel: "nsubj" }, { id: 3, head: 0, deprel: "root", upos: "VERB", by: "x" }];
  const good = [{ id: 1, head: 3, deprel: "nsubj" }, { id: 2, head: 1, deprel: "flat" }, { id: 3, head: 0, deprel: "root", upos: "VERB", by: "y" }];
  const r = layeredReader({ ours: () => bad, stanza: () => good, escalateWords: 99 });
  r.rowsOf("King Leopold applied");
  assert.deepEqual(r.stats().gfp, { ground: 0, figure: 1, pattern: 1 }, "one read by the neural parser, one re-grounding act");
  const f = r.fold();
  assert.equal(f.ground.length, 1); assert.equal(f.ground[0].rows[1].deprel, "flat", "the correction is the next ground");
  assert.equal(f.line, 99, "a thin record keeps the declared default line");
  const r2 = layeredReader({ ours: () => [{ id: 1, head: 0, deprel: "root", upos: "VERB", by: "ours" }], recalled: (t) => (t === "go" ? [{ id: 1, head: 0, deprel: "root", upos: "VERB", by: "z" }] : null) });
  r2.rowsOf("go");
  assert.deepEqual(r2.stats().gfp, { ground: 1, figure: 0, pattern: 0 }, "a remembered sentence is ground, nothing read, nothing re-ground");
});

test("the escalation line is learned as the start of the failing tail, and stays at the declared default on a thin record (loop 5)", () => {
  assert.equal(escalateWordsFrom([]), ESCALATE_WORDS);
  assert.equal(escalateWordsFrom([{ words: 5, oursWrong: true }]), ESCALATE_WORDS, "one sighting is not evidence");
  const tail = []; for (const [w, wrong] of [[10, 0], [11, 0], [12, 1], [13, 2], [14, 2]]) for (let i = 0; i < 2; i++) tail.push({ words: w, oursWrong: i < wrong });
  assert.equal(escalateWordsFrom(tail), 13, "the line sits where ours starts failing above its own base rate");
  const iso = []; for (const [w, wrong] of [[10, 0], [12, 2], [14, 0]]) for (let i = 0; i < 2; i++) iso.push({ words: w, oursWrong: i < wrong });
  assert.equal(escalateWordsFrom(iso), ESCALATE_WORDS, "an isolated failure that does not reach the longest length does not move the line");
});

const record = (spec) => spec.flatMap(([words, total, wrong]) => Array.from({ length: total }, (_, i) => ({ words, oursWrong: i < wrong })));
test("a record with no failure never moves the line, however thin some lengths are (the imagined failure is not evidence)", () => {
  const clean = record([[1, 2, 0], ...Array.from({ length: 28 }, (_, i) => [13 + i, 3, 0])]);
  assert.equal(escalateWordsFrom(clean), ESCALATE_WORDS, "two laughs and long sentences all read right: the line stays");
  assert.equal(escalateWordsFrom(record([[13, 40, 1], [20, 2, 0], [30, 40, 0]])), ESCALATE_WORDS, "a rare failure below a clean long end moves nothing");
});

test("the line never rises: a raised line could not see below itself to come back", () => {
  assert.equal(escalateWordsFrom(record([[13, 20, 0], [14, 20, 0], [40, 2, 2]])), ESCALATE_WORDS);
  assert.equal(escalateWordsFrom(record([[5, 2, 0], [6, 2, 2], [7, 2, 2], [13, 20, 1], [30, 2, 2]]), { prior: 13 }), 13, "a gap of low failure stops the tail");
  assert.equal(escalateWordsFrom(record([[3, 30, 0], [8, 2, 2], [9, 2, 2], [10, 2, 2]])), 8, "it still falls where real failures run to the longest length seen");
});

test("a verb has one subject whatever its kind: an ordinary and a passive subject on one verb cannot both be", () => {
  const on = (a, b) => [{ id: 1, head: 3, deprel: a }, { id: 2, head: 3, deprel: b }, { id: 3, head: 0, deprel: "root", upos: "VERB" }];
  for (const pair of [["nsubj", "nsubj:pass"], ["nsubj", "csubj"], ["csubj:pass", "nsubj:pass"]]) assert.equal(violations(on(...pair)), 1, pair.join(" + "));
  for (const pair of [["nsubj", "nsubj:outer"], ["nsubj", "obj"], ["obj", "iobj"]]) assert.equal(violations(on(...pair)), 0, pair.join(" + "));
});

test("a send-back files the length by our parse, the measure the line is drawn on", () => {
  const ourRows = [{ id: 1, head: 0, deprel: "root", upos: "VERB" }, { id: 2, head: 1, deprel: "obj" }], theirs = [{ id: 1, head: 0, deprel: "root", upos: "VERB" }, { id: 2, head: 1, deprel: "obj" }, { id: 3, head: 1, deprel: "punct" }];
  const r = layeredReader({ ours: () => ourRows, stanza: () => theirs, escalateWords: 99 });
  r.rowsOf("go now"); r.choose("go now", undefined, "stanza");
  assert.equal(r.outcomes()[0].words, 2);
});
