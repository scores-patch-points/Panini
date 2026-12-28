import { test } from "node:test";
import assert from "node:assert/strict";
import { clausePositions } from "../adapters/text/clause-positions.js";
const rec = (rows) => ({ language: "eng", surface: { lines: rows.map((r, i) => { const [form, lemma, upos, feats, head, rel] = r.split(" "); return [i + 1, form, lemma, upos, "_", feats, head, rel, "_", "_"].join("\t"); }), keyOfId: Object.fromEntries(rows.map((_, i) => [i + 1, `n${i + 1}`])) } });
const read = (rows, pred, roles = {}) => clausePositions({ meaning: { arcs: [{ from: null, to: `n${pred}` }, ...Object.entries(roles).map(([p, id]) => ({ from: `n${pred}`, to: `n${id}`, panini: p }))] } }, rec(rows));

test("positions where a mark says, unsaid where none does, pointing at the record and copying nothing", () => {
  const rows = [`all all DET PronType=Tot 2 det`, `men man NOUN Number=Plur|Gender=Masc 3 nsubj`, `betray betray VERB Mood=Ind|VerbForm=Fin|Tense=Pres 0 root`];
  const p = read(rows, 3, { "kartṛ": 2 });
  assert.equal(p.modality.value, "actual"); assert.equal(p.view.value, "outside");
  assert.equal(p.partWhole[0].value, "holistic"); assert.deepEqual(p.partWhole[0].from, [{ id: 1, mark: "PronType=Tot" }]);
  assert.deepEqual(p.at, { source: null, sentId: null, row: 3 }); assert.equal(p.annotations, undefined);
  assert.equal(read([`men man NOUN Number=Plur 2 nsubj`, `betray betray VERB Mood=Ind|VerbForm=Fin 0 root`], 2, { "kartṛ": 1 }).partWhole[0].value, null, "a plural is not part or whole");
});
test("both is a mark of its own, not the absence of one", () => {
  assert.equal(read([`bíonn bí VERB Aspect=Hab|Mood=Ind 0 root`], 1).modality.value, "both");
  assert.equal(read([`washes wash VERB Mood=Ind|Voice=Mid 0 root`], 1).view.value, "both");
  assert.equal(read([`eating eat VERB VerbForm=Ger 0 root`], 1).modality.value, null);
});
test("a quotation with a named speaker is both; with none, or only reported, it is inside", () => {
  const q = read([`Ada Ada PROPN Number=Sing 2 nsubj`, `said say VERB Mood=Ind|VerbForm=Fin 0 root`, `" " PUNCT _ 5 punct`, `Omar Omar PROPN Number=Sing 5 nsubj`, `ate eat VERB Mood=Ind|VerbForm=Fin 2 ccomp`, `" " PUNCT _ 5 punct`], 5);
  assert.equal(q.view.value, "both"); assert.deepEqual(q.view.from, [{ id: 5, mark: "quoted" }, { id: 1, mark: "said by" }]);
  assert.equal(read([`" " PUNCT _ 3 punct`, `Omar Omar PROPN Number=Sing 3 nsubj`, `ate eat VERB Mood=Ind|VerbForm=Fin 0 root`, `" " PUNCT _ 3 punct`], 3).view.value, "inside");
  assert.equal(read([`Ada Ada PROPN Number=Sing 2 nsubj`, `said say VERB Mood=Ind|VerbForm=Fin 0 root`, `Omar Omar PROPN Number=Sing 4 nsubj`, `ate eat VERB Mood=Ind|VerbForm=Fin 2 ccomp`], 4).view.value, "inside");
});
