// tests/write-forms.test.mjs — the way back writes a form it never met from patterns measured in the form table itself, and a new clause's agreement, denial and determiner from
// constructions measured in annotated sentences. The material is a made-up language's table (so nothing here leans on English) and a handful of made-up annotated sentences.
import { test } from "node:test";
import assert from "node:assert/strict";
import { learnMorph, formByAnalogy, realizeToken, learnForms, learnContext, learnConstructions, agreeFrom, realizeRecord } from "../kernel/eot-realize.js";
import { measureOrder, linearize, toEot, parseConllu } from "../kernel/eot-rich.js";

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
test("a form the language writes on to the next word is written so, from the sentences' own spacing; one written apart is not", () => {
  const T = (a, misc) => ({ tokens: [{ id: 1, form: a, lemma: a, upos: "PART", feats: "_", head: 2, deprel: "advmod", misc }, { id: 2, form: "mira", lemma: "mira", upos: "VERB", feats: "_", head: 0, deprel: "root", misc: "_" }] }), S = [...Array.from({ length: 30 }, () => T("n'", "SpaceAfter=No")), ...Array.from({ length: 30 }, () => T("ka", "_")), ...Array.from({ length: 3 }, () => T("so", "SpaceAfter=No")), ...["ta", "lo", "ri", "mu", "pe", "vi", "du", "ne"].map((w) => T(w, "_"))];
  const c = learnContext(S, new Map()); assert.deepEqual(c.onto, ["n'"], "three times is not enough to tell");
  const say = (w) => realizeRecord(toEot(parseConllu(`# text = ${w} mira.\n1\t${w}\t${w}\tPART\t_\t_\t2\tadvmod\t_\t_\n2\tmira\tmira\tVERB\t_\t_\t0\troot\t_\t_\n\n`)[0], { language: "xx" }), { forms: new Map([["PART|n'|", "n'"], ["PART|ka|", "ka"], ["VERB|mira|", "mira"]]), params: { advmod: { before: 1, meanLeft: -1, meanRight: 1, n: 9 } }, context: c });
  assert.equal(say("n'"), "N'mira."); assert.equal(say("ka"), "Ka mira."); });
test("what stands under a denying auxiliary is learned where denial changes its form, and only there", () => {
  const P = "Number=Sing|Person=3|Tense=Pres", s = (denied, under) => ({ tokens: [...(denied ? [{ id: 1, form: "ei", lemma: "ei", upos: "AUX", feats: "Polarity=Neg", head: 2, deprel: "aux" }] : []), { id: denied ? 2 : 1, form: "mira", lemma: "mira", upos: "VERB", feats: under, head: 0, deprel: "root" }] }), all = (...xs) => xs.flatMap(([x, n]) => Array.from({ length: n }, () => x));
  assert.deepEqual(learnConstructions(all([s(true, "Connegative=Yes|Tense=Pres"), 20], [s(false, P), 60])).deny.bears, { verb: { "|Pres": "Connegative=Yes|Tense=Pres" }, cop: {} });
  assert.equal(learnConstructions(all([s(true, P), 20], [s(false, P), 60])).deny.bears, undefined, "FALSIFIER: denied and undenied alike"); assert.equal(learnConstructions(all([s(true, "_"), 20], [s(false, "_"), 60])).deny.bears, undefined, "a language that marks nothing on its verbs"); });

test("the same table of forms written down in another order gives the same forms", () => {
  // two endings equally often attested after the same letters (a tie), and enough entries that every tenth is held out: both used to follow the order of the table
  const C = "bdfgklmprst", V = "aeiou", E = []; for (let i = 0; i < 200; i++) { const l = `${C[i % 11]}${V[i % 5]}${C[Math.floor(i / 11) % 11]}${V[Math.floor(i / 2) % 5]}n`; E.push([`NOUN|${i}${l}|Number=Plur`, `${i}${l}${i % 2 ? "i" : "e"}`], [`NOUN|${i}${l}|Case=Gen|Number=Sing`, `${i}${l}${i % 2 ? "s" : "r"}`]); }
  const say = (entries) => { const F = new Map(entries); return ["hn", "zhan", "zhen", "zhin", "zhon", "zhun"].flatMap((l) => ["Number=Plur", "Case=Gen|Number=Sing", "Case=Gen"].map((f) => realizeToken({ upos: "NOUN", lemma: l, feats: f }, F))); };
  const first = say(E), turned = say([...E].reverse()), dealt = say([...E].map((e, i) => [(i * 7919) % E.length, e]).sort((a, b) => a[0] - b[0]).map((x) => x[1]));
  assert.deepEqual(turned, first); assert.deepEqual(dealt, first);
});
