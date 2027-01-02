// "svart" is its own dictionary form where the trees met "svarta" under it, whatever its last letter would say
import { test } from "node:test"; import assert from "node:assert/strict"; import { lemmaAndFeats } from "../adapters/text/english-parser.js";
const L = { form: { "svarta|ADJ": "svart\tNumber=Plur", "svar|NOUN": "svar\tGender=Neut", "stort|ADJ": "stor\tGender=Neut" }, suffix: { "t|1|ADJ": "1:\tGender=Neut" }, upos: {} };
test("named in the trees as a dictionary form of its class: it is that form, with the ending's marks", () => assert.deepEqual(lemmaAndFeats(L, "Svart", "ADJ"), { lemma: "svart", feats: "Gender=Neut", basis: "ending -t" }));
test("not so named, the ending's rule stands", () => assert.equal(lemmaAndFeats(L, "fint", "ADJ").lemma, "fin"));
test("named only in another class, the ending's rule stands", () => assert.equal(lemmaAndFeats({ ...L, form: { "fint|NOUN": "fint\t_" } }, "fint", "ADJ").lemma, "fin"));
test("a form the trees met stays as they have it", () => assert.equal(lemmaAndFeats(L, "stort", "ADJ").lemma, "stor"));
