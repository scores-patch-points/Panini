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
  assert.deepEqual([p.view.value, p.view.basis], ["outside", "inferred"]);
  assert.deepEqual([read([`geldi gel VERB Evident=Fh|Mood=Ind 0 root`], 1).view.basis, read([`gelmis gel VERB Evident=Nfh 0 root`], 1).view.value], ["marked", "inside"]);
  assert.equal(read([`eating eat VERB VerbForm=Ger 0 root`], 1).view.value, null);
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
  assert.equal(read([`he he PRON Number=Sing 2 nsubj`, `did do VERB ${IND} 0 root`, `himself himself PRON Reflex=Yes 2 obl:unmarked`], 2).view.value, "outside", "the stressing himself adds no both");
  assert.equal(read([`he he PRON Number=Sing 2 nsubj`, `hurt hurt VERB ${IND} 0 root`, `himself himself PRON Reflex=Yes 2 obj`], 2).view.value, "both");
});
test("a quotation over two sentences takes its speaker from the first; each unit holds its parts", () => {
  const one = rec([`Ada Ada PROPN Number=Sing 2 nsubj`, `said say VERB ${IND} 0 root`, `“ “ PUNCT _ 5 punct`, `I I PRON Number=Sing 5 nsubj`, `ate eat VERB ${IND} 2 ccomp`], "a");
  const two = rec([`I I PRON Number=Sing 2 nsubj`, `slept sleep VERB ${IND} 0 root`, `” ” PUNCT _ 2 punct`], "b");
  const r = readingPositions([{ record: one, clauses: [cl(5)] }, { record: two, clauses: [cl(2)] }]);
  assert.deepEqual(r.clauses.map((c) => c.view.value), ["both", "both"]);
  assert.deepEqual(r.quotations[0].saidBy, { source: null, sentId: "a", row: 1 });
  assert.equal(r.sentences.length, 2); assert.equal(r.reading.holds.view.both, 2);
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
