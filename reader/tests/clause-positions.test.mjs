import { test } from "node:test";
import assert from "node:assert/strict";
import { clausePositions, readingPositions } from "../adapters/text/clause-positions.js";
const rec = (rows, sentId = null) => ({ language: "eng", sentId, surface: { lines: rows.map((r, i) => { const [form, lemma, upos, feats, head, rel] = r.split(" "); return [i + 1, form, lemma, upos, "_", feats, head, rel, "_", "_"].join("\t"); }), keyOfId: Object.fromEntries(rows.map((_, i) => [i + 1, `n${i + 1}`])) } });
const cl = (pred, roles = {}) => ({ meaning: { arcs: [{ from: null, to: `n${pred}` }, ...Object.entries(roles).map(([p, id]) => ({ from: `n${pred}`, to: `n${id}`, panini: p }))] } });
const read = (rows, pred, roles) => clausePositions(cl(pred, roles), rec(rows));
const IND = "Mood=Ind|VerbForm=Fin|Tense=Pres";

test("marked, inferred and unsaid are told apart, and nothing is filled in by default", () => {
  const p = read([`all all DET PronType=Tot 2 det`, `men man NOUN Number=Plur 3 nsubj`, `betray betray VERB ${IND} 0 root`], 3, { "kartṛ": 2 });
  assert.deepEqual([p.modality.value, p.modality.basis], ["actual", "marked"]);
  assert.deepEqual([p.place.value, p.within], ["alone", []]);
  assert.deepEqual([read([`geldi gel VERB Evident=Fh|Mood=Ind 0 root`], 1).standpoint.value, read([`gelmis gel VERB Evident=Nfh 0 root`], 1).standpoint.value, p.standpoint.value], ["witnessed", "heard", null]);
  assert.equal(p.partWhole[0].value, "holistic"); assert.deepEqual(p.at, { source: null, sentId: null, row: 3 });
  const m = read([`Omar Omar PROPN Number=Sing 3 nsubj`, `may may AUX VerbForm=Fin 3 aux`, `eat eat VERB VerbForm=Inf 0 root`], 3);
  assert.deepEqual([m.modality.value, m.modality.basis], ["possible", "inferred"]);
  assert.equal(read([`men man NOUN Number=Plur 2 nsubj`, `ought ought AUX VerbForm=Fin 0 root`], 2).modality.value, "possible", "a modal the parser made the head");
});
test("a guess across words is offered beside the marked position, never over it", () => {
  const p = read([`men man NOUN Number=Plur 2 nsubj`, `betray betray VERB ${IND} 0 root`], 2, { "kartṛ": 1 });
  assert.equal(p.modality.value, "actual"); assert.equal(p.partWhole[0].basis, "unsaid");
  assert.deepEqual(p.suggests.map((s) => s.value), ["holonic", "both"]);
  assert.equal(read([`the the DET PronType=Art 2 det`, `men man NOUN Number=Plur 3 nsubj`, `betray betray VERB ${IND} 0 root`], 3, { "kartṛ": 2 }).suggests.length, 0);
});
test("a question is known without its mark; a stressing himself is not both", () => {
  const q = read([`Did do AUX Mood=Ind|VerbForm=Fin 3 aux`, `Omar Omar PROPN Number=Sing 3 nsubj`, `eat eat VERB VerbForm=Inf 0 root`], 3);
  assert.equal(q.modality.value, null);
  assert.deepEqual(read([`he he PRON Number=Sing 2 nsubj`, `did do VERB ${IND} 0 root`, `himself himself PRON Reflex=Yes 2 obl:unmarked`], 2).within, [], "the stressing himself adds nothing");
  assert.equal(read([`he he PRON Number=Sing 2 nsubj`, `hurt hurt VERB ${IND} 0 root`, `himself himself PRON Reflex=Yes 2 obj`], 2).within[0].what, "doing");
});
test("a quotation over two sentences takes its speaker from the first; each unit holds its parts", () => {
  const one = rec([`Ada Ada PROPN Number=Sing 2 nsubj`, `said say VERB ${IND} 0 root`, `“ “ PUNCT _ 5 punct`, `I I PRON Number=Sing 5 nsubj`, `ate eat VERB ${IND} 2 ccomp`], "a");
  const two = rec([`I I PRON Number=Sing 2 nsubj`, `slept sleep VERB ${IND} 0 root`, `” ” PUNCT _ 2 punct`], "b");
  const r = readingPositions([{ record: one, clauses: [cl(5)] }, { record: two, clauses: [cl(2)] }]);
  assert.deepEqual(r.clauses.map((c) => c.within.find((w) => w.what === "words").by[0]), Array(2).fill({ source: null, sentId: "a", row: 1 }));
  assert.deepEqual(r.quotations[0].saidBy, { source: null, sentId: "a", row: 1 });
  assert.equal(r.sentences.length, 2); assert.equal(r.reading.holds.within.words, 2);
});
test("a question mark says it; without one a question may still be one", () => {
  const m = read([`you you PRON _ 2 nsubj`, `came come VERB ${IND} 0 root`, `? ? PUNCT _ 2 punct`], 2);
  assert.deepEqual([m.asked.value, m.asked.basis, m.modality.value], [true, "marked", null]);
  assert.equal(read([`Did do AUX Mood=Ind|VerbForm=Fin 3 aux`, `Omar Omar PROPN _ 3 nsubj`, `eat eat VERB VerbForm=Inf 0 root`], 3).asked.basis, "inferred");
  assert.equal(read([`really really ADV _ 0 root`, `tho tho ADV _ 1 advmod`], 1).asked.value, null, "not said, never `not asked`");
});
test("three of the students is some of them", () => {
  const p = read([`Three three NUM NumType=Card 5 nsubj`, `of of ADP _ 3 case`, `students student NOUN Number=Plur 1 nmod`, `just just ADV _ 5 advmod`, `ate eat VERB ${IND} 0 root`], 5, { "kartṛ": 1 });
  assert.deepEqual([p.partWhole[0].value, p.partWhole[0].basis], ["partial", "inferred"]);
});
test("part, holon, whole, alone: each names what it is in and what it holds", () => {
  const rows = [`Ada Ada PROPN _ 2 nsubj`, `thinks think VERB ${IND} 0 root`, `that that SCONJ _ 5 mark`, `Omar Omar PROPN _ 5 nsubj`, `knows know VERB ${IND} 2 ccomp`, `who who PRON PronType=Rel 7 nsubj`, `left leave VERB ${IND} 5 ccomp`];
  const at = (n) => read(rows, n), got = [2, 5, 7].map(at);
  assert.deepEqual(got.map((c) => c.place.value), ["whole", "holon", "part"]);
  assert.deepEqual(got.map((c) => c.within.find((w) => w.what === "clause")?.row), [undefined, 2, 5]); assert.deepEqual(got[0].place.holds, [5]);
  assert.equal(at(5).within[0].basis, "marked");
});

test("number: two stays two, a plural is not read as two, no mark is unsaid", () => {
  const at = (feats) => { const lines = [`1\tx\tx\tNOUN\t_\t${feats}\t2\tnsubj\t_\t_`, "2\ty\ty\tVERB\t_\tMood=Ind|VerbForm=Fin\t0\troot\t_\t_"];
    return clausePositions({ meaning: { arcs: [{ from: null, to: "n2" }, { from: "n2", to: "n1", panini: "kartṛ" }] } }, { language: "slv", surface: { lines, keyOfId: { 1: "n1", 2: "n2" } } }).number[0]; };
  assert.deepEqual(["Number=Sing", "Number=Dual", "Number=Plur", "Number=Pauc"].map((f) => at(f).value), ["one", "two", "many", "few"]);
  assert.equal(at("Number=Dual").basis, "marked"); assert.deepEqual([at("_").value, at("_").basis], [null, "unsaid"]); assert.equal(at("Number=Plur,Sing").value, null);
});

// HOW MUCH OF THE POSSIBLE (2026-12-29): "shall" is the whole of it, "may" a part, by the codec's own table; a mood that says which is a mark; what is so has no strength
test("strength: a helper that is no hedge is holistic, a hedge partial, by the table; a mood that says so is marked; an unread helper and a plain statement say nothing", () => {
  const H = { shall: { hedge: false }, may: { hedge: true }, kan: { hedge: null } }, at = (rows, pred) => clausePositions(cl(pred, { "kartṛ": 1 }), rec(rows), { helperTable: H }).strength;
  const s = (helper) => at([`one one PRON Number=Sing 4 nsubj`, `${helper} ${helper} AUX VerbForm=Fin 4 aux`, `be be AUX VerbForm=Inf 4 aux`, `held hold VERB VerbForm=Part 0 root`], 4);
  assert.deepEqual([s("shall").value, s("shall").basis], ["holistic", "inferred"]); assert.deepEqual([s("may").value, s("may").basis], ["partial", "inferred"]); assert.deepEqual([s("kan").value, s("kan").basis], [null, "unsaid"]);
  assert.deepEqual([at([`o o PRON Number=Sing 2 nsubj`, `gitmeli git VERB Mood=Nec|VerbForm=Fin 0 root`], 2).value, at([`o o PRON Number=Sing 2 nsubj`, `gidebilir git VERB Mood=Pot|VerbForm=Fin 0 root`], 2).basis], ["holistic", "marked"]);
  assert.equal(at([`men man NOUN Number=Plur 2 nsubj`, `betray betray VERB ${IND} 0 root`], 2).value, null);
});
