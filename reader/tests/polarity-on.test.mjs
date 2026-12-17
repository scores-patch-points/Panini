// "Yes" is not a string. It is a polarity put on a potential (the owner, 2026-12-17). She holds "I go and fill this" as possible; polarityOn(rows, marks) reads what a reply does to it:
// "+" makes it actual, "-" makes it not, null leaves it possible. It can be carried by a particle, by the held verb said back, or by negation in the parse. marks = { yes, no, echo }: sets handed in for the language.
import test from "node:test"; import assert from "node:assert/strict";
import { polarityOn } from "../adapters/text/polarity-on.js";
const rows = (spec) => spec.split(" | ").map((w, i) => { const [form, lemma = form.toLowerCase(), upos = "X", feats = "_"] = w.split("/"); return { id: i + 1, form, lemma, upos, head: 0, deprel: "dep", feats }; });
const en = { yes: new Set(["yes"]), no: new Set(["no"]), echo: new Set(["want"]) };
const pl = { yes: new Set(["tak"]), no: new Set(["nie"]), echo: new Set(["chcieć"]) };
const et = { yes: new Set(["jah"]), no: new Set(["ei"]), echo: new Set(["tahtma"]) };
const on = (s, m = en) => polarityOn(rows(s), m);
test("a particle: yes", () => assert.deepEqual(on("yes"), { polarity: "+", by: "particle" }));
test("a particle with a tail: yes please", () => assert.equal(on("yes | please").polarity, "+"));
test("a particle: no", () => assert.deepEqual(on("no"), { polarity: "-", by: "particle" }));
test("the verb said back, no particle at all: chcę", () => assert.deepEqual(on("Chcę/chcieć/VERB/Person=1|Tense=Pres", pl), { polarity: "+", by: "echo" }));
test("the same verb said back under negation: nie chcę", () => assert.equal(on("Nie/nie/PART/Polarity=Neg | chcę/chcieć/VERB/Person=1|Tense=Pres", pl).polarity, "-"));
test("Estonian: tahan is positive, ei taha is negative", () => { assert.equal(on("Tahan/tahtma/VERB/Tense=Pres", et).polarity, "+"); assert.equal(on("Ei/ei/AUX/Polarity=Neg | taha/tahtma/VERB", et).polarity, "-"); });
test("negation in the parse, and no listed word at all", () => assert.deepEqual(on("not/not/PART/Polarity=Neg | now"), { polarity: "-", by: "negation" }));
test("a question puts no polarity on anything", () => assert.equal(on("yes | ?/?/PUNCT").polarity, null));
test("a particle and a negation pull apart: she does not pick one", () => assert.equal(on("yes | but | not/not/PART/Polarity=Neg | today").polarity, null));
test("something else entirely: the potential stays possible", () => assert.equal(on("my/my | dog/dog/NOUN | is/be/AUX | asleep/asleep/ADJ").polarity, null));
test("a new long sentence with the verb in it is a new sentence, not an answer", () => assert.equal(on("I | want/want/VERB/Tense=Pres | a | very | large | green | house").polarity, null));
test("the verb said back in the past is not taking her up on it", () => assert.equal(on("I | wanted/want/VERB/Tense=Past").polarity, null));
test("a word that is positive in one table and negative in another decides nothing", () => assert.equal(polarityOn(rows("no"), { yes: new Set(["no"]), no: new Set(["no"]), echo: new Set() }).polarity, null));
test("with nothing handed in, only the parse's own negation can speak; a yes is never assumed", () => { assert.equal(polarityOn(rows("yes"), {}).polarity, null); assert.equal(polarityOn(rows("not/not/PART/Polarity=Neg"), {}).polarity, "-"); });
