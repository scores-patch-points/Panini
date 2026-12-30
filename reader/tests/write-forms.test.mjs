// tests/write-forms.test.mjs — the way back writes a form it never met from patterns measured in the form table itself, and a new clause's agreement, denial and determiner from
// constructions measured in annotated sentences. The material is a made-up language's table (so nothing here leans on English) and a handful of made-up annotated sentences.
import { test } from "node:test";
import assert from "node:assert/strict";
import { learnMorph, formByAnalogy, realizeToken, learnForms, learnContext, learnConstructions, agreeFrom } from "../kernel/eot-realize.js";
import { measureOrder, linearize } from "../kernel/eot-rich.js";

const tok = (id, form, lemma, upos, feats, head, deprel) => ({ id, form, lemma, upos, feats, head, deprel });
test("a form never attested is written by the exchange of endings the table's own lemmas attest", () => {
  const forms = new Map([["NOUN|talo|Number=Plur", "talot"], ["NOUN|kuppi|Number=Plur", "kupit"], ["NOUN|loppi|Number=Plur", "lopit"], ["NOUN|sana|Number=Plur", "sanat"], ["NOUN|kala|Number=Plur", "kalat"]]);
  const m = learnMorph(forms, true);
  assert.equal(formByAnalogy(m, "NOUN", "pala", "Number=Plur"), "palat");
  assert.equal(formByAnalogy(m, "NOUN", "tuppi", "Number=Plur"), "tupit", "the longer shared ending decides");
  assert.equal(formByAnalogy(m, "VERB", "pala", "Number=Plur"), null, "a class the table never attested is no answer");
  const gaps = []; assert.equal(realizeToken({ upos: "NOUN", lemma: "pala", feats: "Number=Plur" }, forms, { gaps }), "palat"); assert.equal(gaps[0].gap, "form_by_analogy");
});
test("a word's own attested form under the nearest compatible features outranks a pattern", () => {
  const forms = new Map([["VERB|sell|Tense=Past|VerbForm=Fin", "sold"], ["VERB|walk|Mood=Ind|Tense=Past|VerbForm=Fin", "walked"], ["VERB|talk|Mood=Ind|Tense=Past|VerbForm=Fin", "talked"]]);
  assert.equal(realizeToken({ upos: "VERB", lemma: "sell", feats: "Mood=Ind|Tense=Past|VerbForm=Fin" }, forms), "sold");
});
test("a sentence's first word does not teach its capital", () => {
  const s = (first) => ({ tokens: [tok(1, first, "le", "DET", "_", 2, "det"), tok(2, "chat", "chat", "NOUN", "_", 0, "root"), tok(3, "le", "le", "DET", "_", 2, "det")] });
  assert.equal(learnForms([s("Le"), s("Le"), s("Le")]).get("DET|le|"), "le");
});
test("a form that depends on the next word, and two words written as one, are measured", () => {
  const sents = [];
  for (let i = 0; i < 30; i++) sents.push({ tokens: [tok(1, "x", "x", "X", "_", 0, "root"), tok(2, i % 3 ? "a" : "an", "a", "DET", "_", 3, "det"), tok(3, i % 3 ? "pear" : "apple", i % 3 ? "pear" : "apple", "NOUN", "_", 1, "obj")], multi: [] });
  for (let i = 0; i < 5; i++) sents.push({ tokens: [tok(1, "x", "x", "X", "_", 0, "root"), tok(2, "a", "a", "ADP", "_", 4, "case"), tok(3, "el", "el", "DET", "_", 4, "det"), tok(4, "gato", "gato", "NOUN", "_", 1, "obl")], multi: [{ range: "2-3", form: "al" }] });
  const forms = learnForms(sents), c = learnContext(sents, forms);
  assert.equal(c.next["DET|a|>^a"], "an"); assert.equal(c.joins["a el"], "al");
});
test("a word goes the other way from its class only where chance does not explain it", () => {
  const sents = [];
  for (let i = 0; i < 200; i++) sents.push({ tokens: [tok(1, "n", "n" + (i % 50), "NOUN", "_", 0, "root"), tok(2, "a", "adj" + (i % 40), "ADJ", "_", 1, "amod")] });
  for (let i = 0; i < 30; i++) sents.push({ tokens: [tok(1, "old", "old", "ADJ", "_", 2, "amod"), tok(2, "n", "n", "NOUN", "_", 0, "root")] });
  sents.push({ tokens: [tok(1, "odd", "odd", "ADJ", "_", 2, "amod"), tok(2, "n", "n", "NOUN", "_", 0, "root")] });
  const p = measureOrder(sents);
  assert.ok(p["amod|ADJ|old"] && p["amod|ADJ|old"].before === 1); assert.equal(p["amod|ADJ|odd"], undefined, "one attestation is not a pattern");
  const rows = [{ key: "n", lemma: "n", upos: "NOUN", feats: "", head: null, deprel: "root" }, { key: "o", lemma: "old", upos: "ADJ", feats: "", head: "n", deprel: "amod" }, { key: "y", lemma: "adj1", upos: "ADJ", feats: "", head: "n", deprel: "amod" }];
  assert.deepEqual(linearize(rows, p), ["o", "n", "y"]);
});
test("agreement and denial are measured, and applied to a clause with a new subject", () => {
  const sents = [];
  for (let i = 0; i < 40; i++) { const sg = i % 2 === 0;
    sents.push({ tokens: [tok(1, sg ? "dog" : "dogs", "dog", "NOUN", `Number=${sg ? "Sing" : "Plur"}`, 2, "nsubj"), tok(2, sg ? "runs" : "run", "run", "VERB", sg ? "Number=Sing|Tense=Pres|VerbForm=Fin" : "Number=Plur|Tense=Pres|VerbForm=Fin", 0, "root")] });
    sents.push({ tokens: [tok(1, "dogs", "dog", "NOUN", "Number=Plur", 4, "nsubj"), tok(2, "do", "do", "AUX", "Tense=Pres|VerbForm=Fin", 4, "aux"), tok(3, "not", "not", "PART", "Polarity=Neg", 4, "advmod"), tok(4, "run", "run", "VERB", "VerbForm=Inf", 0, "root")] }); }
  const C = learnConstructions(sents);
  assert.ok(C.agree.names["up|nsubj"].includes("Number")); assert.equal(C.deny.words[0].lemma, "not"); assert.equal(C.deny.support.lemma, "do"); assert.equal(C.deny.support.verbFeats, "VerbForm=Inf");
  const rows = [tok(1, "cat", "cat", "NOUN", "Number=Sing", 2, "nsubj"), tok(2, "run", "run", "VERB", "Number=Plur|Tense=Pres|VerbForm=Fin", 0, "root")];
  agreeFrom(rows, 1, C); assert.equal(rows[1].feats, "Number=Sing|Tense=Pres|VerbForm=Fin");
});
test("a class whose forms change at the START is written that way only where held-out forms bear it out", () => {
  const forms = new Map(); const stems = ["tad", "tir", "ton", "tan", "tes", "tum", "tob", "tig", "tep", "tul", "taf", "tiw"];
  for (let i = 0; i < 300; i++) { const st = stems[i % stems.length] + "abcdefghijklmnopqrstuvwxy"[i % 25] + "aeiou"[i % 5] + (i % 7); forms.set(`NOUN|${st}|Mut=Soft`, "d" + st.slice(1)); forms.set(`NOUN|${st}|Number=Plur`, st + "au"); }
  const m = learnMorph(forms);
  assert.ok(m.startFirst.has("NOUN|Mut=Soft")); assert.ok(!m.startFirst.has("NOUN|Number=Plur"));
  assert.equal(formByAnalogy(m, "NOUN", "tyzzq", "Mut=Soft"), "dyzzq"); assert.equal(formByAnalogy(m, "NOUN", "tyzzq", "Number=Plur"), "tyzzqau");
});
test("what agrees is asked of each class: describing words take the subject's gender where naming words beside them do not", () => {
  const sents = []; for (let i = 0; i < 400; i++) { const g = i % 2 ? "Fem" : "Masc", h = i % 4 < 2 ? "Fem" : "Masc"; const s = tok(1, "s", `s${i % 20}`, "NOUN", `Gender=${g}|Number=Sing`, 2, "nsubj"); sents.push({ tokens: [s, i % 5 ? tok(2, "k", `k${i % 7}`, "NOUN", `Gender=${h}|Number=Sing`, 0, "root") : tok(2, "d", `d${i % 3}`, "ADJ", `Gender=${g}|Number=Sing`, 0, "root")] }); }
  const C = learnConstructions(sents); assert.ok(!(C.agree.names["up|nsubj"] ?? []).includes("Gender"), "in one heap it is lost"); assert.ok(C.agree.names["up|nsubj|ADJ"].includes("Gender")); assert.equal(C.agree.names["up|nsubj|NOUN"], undefined);
  const say = (upos) => { const rows = [tok(1, "x", "x", "NOUN", "Gender=Fem|Number=Sing", 2, "nsubj"), tok(2, "y", "y", upos, "Gender=Masc|Number=Sing", 0, "root")]; agreeFrom(rows, 1, C); return rows[1].feats; };
  assert.equal(say("ADJ"), "Gender=Fem|Number=Sing"); assert.equal(say("NOUN"), "Gender=Masc|Number=Sing", "a naming word keeps its own");
});
test("the word for a place open in the one speaking is found from who denies what of themselves, and a dealt control gives none", () => {
  const says = (verb, deny, whom, o) => ({ tokens: [tok(1, "mi", "mi", "PRON", "Number=Sing|Person=1", 3, "nsubj"), ...(deny ? [tok(2, "nix", "nix", "PART", "Polarity=Neg", 3, "advmod")] : [tok(2, "ja", "ja", "ADV", "_", 3, "advmod")]), tok(3, verb, verb, "VERB", "Person=1|Tense=Pres|VerbForm=Fin", 0, "root"), tok(4, whom, whom, "PRON", o, 3, "obj")] });
  const Q = "PronType=Int", T = "PronType=Dem", verbs = ["wa", "we", "wi", "wo", "wu"], common = verbs.flatMap((v) => Array.from({ length: 40 }, (_, i) => says(v, i % 4 === 0, "dat", T)));
  const o = learnConstructions([...common, ...Array.from({ length: 12 }, () => says("woto", true, "ke", Q)), says("wa", true, "ke", Q)]).open;
  assert.equal(o.verb, "woto"); assert.deepEqual([o.n, o.of], [12, 13]); assert.equal(o.speaker.lemma, "mi"); assert.equal(o.forms.Pres.feats, "Person=1|Tense=Pres|VerbForm=Fin", "a number the language does not mark on a doing is not added");
  assert.equal(learnConstructions([...common, ...Array.from({ length: 15 }, (_, i) => says(verbs[i % 5], true, "ke", Q))]).open, null, "a question denied under every doing alike names none of them");
  assert.equal(learnConstructions(common).open, null, "no question denied: no word");
});
