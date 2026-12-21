// clause-respects.test.mjs — what a clause commits to, from rows as the log keeps them (Stanza GUM parses, trimmed to what is read)
import { test } from "node:test";
import assert from "node:assert/strict";
import { clauseRespects, withNegators } from "../adapters/text/clause-respects.js";
const rec = (rows) => ({ language: "eng", surface: { lines: rows.map((r, i) => { const [form, lemma, upos, feats, head, rel] = r.split(" "); return [i + 1, form, lemma, upos, "_", feats, head, rel, "_", "_"].join("\t"); }), keyOfId: Object.fromEntries(rows.map((_, i) => [i + 1, `n${i + 1}`])) } });
const read = (rows, pred, roles = {}) => clauseRespects({ meaning: { arcs: [{ from: null, to: `n${pred}` }, ...Object.entries(roles).map(([p, id]) => ({ from: `n${pred}`, to: `n${id}`, panini: p }))] } }, rec(rows));
const IND = "Mood=Ind|VerbForm=Fin", R = { "kartṛ": 1, karman: 3 };

test("stated, unrealised, asked; one and many", () => {
  assert.deepEqual(read([`Omar Omar PROPN Number=Sing 2 nsubj`, `ate eat VERB ${IND} 0 root`, `figs fig NOUN Number=Plur 2 obj`], 2, R), { force: "stated", frame: "open", many: { "kartṛ": "one", karman: "many" }, carriers: [], ranges: {} });
  assert.equal(read([`Omar Omar PROPN Number=Sing 3 nsubj`, `may may AUX VerbForm=Fin 3 aux`, `eat eat VERB VerbForm=Inf 0 root`], 3).force, "unrealised");
  assert.equal(read([`Did do AUX ${IND} 3 aux`, `Omar Omar PROPN Number=Sing 3 nsubj`, `eat eat VERB VerbForm=Inf 0 root`, `? ? PUNCT _ 3 punct`], 3).force, "asked");
  assert.equal(read([`eating eat VERB VerbForm=Ger 0 root`], 1).force, null, "no mark, no guess");
  assert.equal(read([`Omar Omar PROPN Number=Sing 4 nsubj`, `and and CCONJ _ 3 cc`, `Ada Ada PROPN Number=Sing 1 conj`, `ate eat VERB ${IND} 0 root`], 4, { "kartṛ": 1 }).many["kartṛ"], "many");
});
test("framed: under any verb as a clausal complement, in quotation marks, or with a reporting verb beside it; the teller is the carrier", () => {
  const told = [`Ada Ada PROPN Number=Sing 2 nsubj`, `announced announce VERB ${IND} 0 root`, `Omar Omar PROPN Number=Sing 4 nsubj`, `ate eat VERB ${IND} 2 ccomp`];
  assert.equal(read(told, 4).frame, "framed"); assert.equal(read(told, 2).frame, "open");
  assert.equal(read([`" " PUNCT _ 3 punct`, `Omar Omar PROPN Number=Sing 3 nsubj`, `ate eat VERB ${IND} 0 root`, `" " PUNCT _ 3 punct`], 3).frame, "framed");
  const beside = read([`Omar Omar PROPN Number=Sing 4 nsubj`, `Ada Ada PROPN Number=Sing 3 nsubj`, `said say VERB ${IND} 4 parataxis`, `ate eat VERB ${IND} 0 root`], 4); assert.equal(beside.frame, "framed"); assert.deepEqual(beside.carriers, ["n3"]);
});
test("a negative or indefinite word in a role is a range, not a being", () => {
  const one = (form, lemma, upos, feats, more = []) => read([`${form} ${lemma} ${upos} ${feats} 2 nsubj`, `ate eat VERB ${IND} 0 root`, ...more], 2, { "kartṛ": 1 });
  assert.deepEqual(one("None", "none", "NOUN", "PronType=Neg", ["players player NOUN Number=Plur 1 nmod"]).ranges["kartṛ"], { none: true, of: "player" });
  assert.deepEqual(one("Someone", "someone", "PRON", "Number=Sing|PronType=Ind").ranges["kartṛ"], { none: false, of: "person" });
  assert.deepEqual(one("one", "one", "PRON", "Number=Sing|PronType=Neg", ["No no DET PronType=Neg 1 det"]).ranges["kartṛ"], { none: true, of: "person" });
  const doctor = one("doctor", "doctor", "NOUN", "Number=Sing", ["No no DET PronType=Neg 1 det"]); assert.deepEqual(doctor.ranges["kartṛ"], { none: true, of: "doctor" }); assert.deepEqual(doctor.many, {});
  assert.equal(one("None", "none", "NOUN", "PronType=Neg").ranges["kartṛ"].of, null, "of what is not said");
  assert.equal(withNegators([{ upos: "NOUN", deprel: "nsubj", lemma: "none", feats: "Number=Sing" }], "eng")[0].feats, "Number=Sing|PronType=Neg");
});
test("a relative clause is not offered", () => { assert.equal(read([`man man NOUN Number=Sing 0 root`, `who who PRON PronType=Rel 3 nsubj`, `ate eat VERB ${IND} 1 acl:relcl`], 3), null); });
test("never denies, where the parser left its polarity off; a feature the parser gave is not touched", () => {
  const rows = [{ upos: "ADV", deprel: "advmod", lemma: "never", feats: "_" }, { upos: "ADV", deprel: "advmod", lemma: "often", feats: "_" }, { upos: "PART", deprel: "advmod", lemma: "not", feats: "Polarity=Neg" }];
  assert.deepEqual(withNegators(rows, "eng").map((r) => r.feats), ["Polarity=Neg", "_", "Polarity=Neg"]); assert.deepEqual(withNegators(rows, "xxx"), rows);
});
