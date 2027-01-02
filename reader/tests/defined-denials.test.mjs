// defined-denials.test.mjs: a small word the dictionary defines as an English denier is marked as one, in any language (adapters/text/negators.mjs definedDenials).
// Before 2026-12-29 "Ingen må ..." (Danish, "no one may") was read as plainly said: the parser gave the word no mark and nothing else was asked.
import test from "node:test"; import assert from "node:assert/strict"; import { definedDenials } from "../adapters/text/negators.mjs";
const lexicon = { get: (w) => ({ ingen: [{ pos: "pron", senses: [{ gloss: "nobody, no one" }] }, { pos: "noun", senses: [{ gloss: "a thing" }] }], ikke: [{ pos: "adv", senses: [{ gloss: "not" }] }], hus: [{ pos: "noun", senses: [{ gloss: "nobody" }] }], alle: [{ pos: "pron", senses: [{ gloss: "everybody" }] }] })[w] ?? [] };
const english = (w, p) => (w === "nobody" && p === "PRON" ? "PronType=Neg" : w === "not" && p === "PART" ? "Polarity=Neg" : null), d = definedDenials({ lexicon, english });
test("a pronoun defined as a denier is marked", () => assert.equal(d({ form: "Ingen", lemma: "ingen", upos: "PRON" }), "PronType=Neg"));
test("an adverb defined as 'not' is marked", () => assert.equal(d({ form: "ikke", lemma: "ikke", upos: "ADV" }), "Polarity=Neg"));
test("a full word is never asked, whatever its definition", () => assert.equal(d({ form: "hus", lemma: "hus", upos: "NOUN" }), null));
test("a small word defined as something else is not marked", () => assert.equal(d({ form: "alle", lemma: "alle", upos: "PRON" }), null));
test("a word the dictionary lacks is not marked", () => assert.equal(d({ form: "xyz", lemma: "xyz", upos: "PRON" }), null));
test("a small word entered only as a form of another is defined where that one is", () => { // Italian "Nessun individuo ..." was read as if some individual may (2026-12-30)
  const lex = { get: (w) => ({ nessun: [{ pos: "det", senses: [{ of: "nessuno", gloss: null }] }], nessuno: [{ pos: "det", senses: [{ gloss: "nobody" }] }], ogn: [{ pos: "det", senses: [{ of: "ogni", gloss: null }] }], ogni: [{ pos: "det", senses: [{ gloss: "every" }] }], a: [{ pos: "det", senses: [{ of: "b", gloss: null }] }], b: [{ pos: "det", senses: [{ of: "a", gloss: null }] }], kan: [{ pos: "det", senses: [{ of: "nessuno", gloss: null }] }, { pos: "pron", senses: [{ gloss: "surely" }] }] })[w] ?? [] }, e = definedDenials({ lexicon: lex, english });
  assert.equal(e({ form: "Nessun", lemma: "nessun", upos: "DET" }), "PronType=Neg"); for (const w of ["ogn", "a", "kan"]) assert.equal(e({ form: w, lemma: w, upos: "DET" }), null, w);
});
test("a grammar whose trees mark no denial learns the word from its definition, and its place from the trees", async () => { // until 2027-01-02 "no" could not be said in Dutch, Danish and twenty more
  const { denialOf } = await import("../adapters/text/negators.mjs"), { learnConstructions: learn } = await import("../kernel/eot-realize.js"), tok = (id, lemma, upos, head, deprel, feats = "_") => ({ id, form: lemma, lemma, upos, xpos: "_", feats, head, deprel });
  const lex = { get: (w) => ({ nep: [{ pos: "adv", senses: [{ gloss: "not" }] }], nooi: [{ pos: "adv", senses: [{ gloss: "never" }] }] })[w] ?? [] }, eng = (w, p) => (w === "not" && p === "PART" ? "Polarity=Neg" : w === "never" && p === "ADV" ? "Polarity=Neg" : null);
  const says = (word, n) => Array.from({ length: n }, () => ({ tokens: [tok(1, "bo", "NOUN", 2, "nsubj"), tok(2, "zim", "VERB", 0, "root", "VerbForm=Fin"), tok(3, word, "ADV", 2, "advmod")] }));
  const under = Array.from({ length: 30 }, () => ({ tokens: [tok(1, "zim", "VERB", 0, "root", "VerbForm=Fin"), tok(2, "lor", "VERB", 1, "ccomp", "VerbForm=Fin"), tok(3, "nep", "ADV", 2, "advmod")] })), by = { learn, lexicon: lex, english: eng }, S = [...says("nep", 5), ...says("nooi", 20)];
  assert.equal(learn(S).deny, null, "by the trees alone: none"); const got = denialOf(S, by); assert.deepEqual(got.deny.words, [{ lemma: "nep", upos: "ADV", feats: "Polarity=Neg", deprel: "advmod" }]); assert.equal(got.marked, 5, "a word for never is not how a clause is usually denied"); assert.ok(denialOf([...S, ...under], by).sents.at(-1).tokens[2].feats.includes("Polarity=Neg"), "for the forms it is marked wherever it stands");
  assert.equal(S[0].tokens[2].feats, "_", "the trees are left as they were"); assert.equal(denialOf(under, by), null, "only what the sentence itself says"); assert.equal(denialOf(says("nooi", 9), by), null);
  assert.equal(denialOf(says("nep", 9).map((s) => ({ tokens: s.tokens.map((t) => ({ ...t, lemma: "_" })) })), by), null, "no dictionary form, no word");
});
