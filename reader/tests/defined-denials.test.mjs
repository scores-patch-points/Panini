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
