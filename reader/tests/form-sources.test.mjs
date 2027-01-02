// Every written form is traced to the sentence it was read in, and a word that was made shows the words that bear it out and where they stand
import test from "node:test"; import assert from "node:assert/strict"; import { traceForms, placeOf, sourcesOf } from "../kernel/form-sources.js"; import { learnSteps, fillSlot } from "../kernel/slot-pieces.js";
const row = (i, form, lemma, upos, feats) => [i, form, lemma, upos, "_", feats, 0, "root", "_", "_"].join("\t");
const A = ["# sent_id = a-1", "# text = x", row(1, "kats", "kat", "NOUN", "Number=Plur"), row(2, "run", "run", "VERB", "_"), "", "# sent_id = a-2", row(1, "Kats", "kat", "NOUN", "Number=Plur"), row(2, "kats", "kat", "NOUN", "Number=Plur"), ""].join("\n");
const B = ["# text = no name of its own", row(1, "Dog", "dog", "NOUN", "Number=Sing"), "", ""].join("\n");
const file = (treebank, text) => ({ treebank, file: "x-train.conllu", commit: "c0", sha256: "h0", licence: "CC BY 4.0", text });
const forms = { "NOUN|kat|Number=Plur": "kats", "NOUN|dog|Number=Sing": "dog", "NOUN|owl|Number=Plur": "owls", "VERB|run|": "run" }, trace = traceForms(forms, [file("UD_A", A), file("UD_B", B)]);
test("the first place a form stands is named, with how many in all; the text itself is not copied", () => {
  assert.deepEqual(trace.at["NOUN|kat|Number=Plur"], [0, "a-1", 1, 2]); assert.equal(JSON.stringify(trace).includes("no name of its own"), false);
  const p = placeOf(trace, "NOUN|kat|Number=Plur"); assert.equal(p.sentence, "a-1"); assert.equal(p.licence, "CC BY 4.0"); assert.equal(p.url, "https://github.com/UniversalDependencies/UD_A/blob/c0/x-train.conllu");
});
test("the same letters with another capital are found, and a sentence with no name goes by its place", () => assert.deepEqual(trace.at["NOUN|dog|Number=Sing"], [1, "#1", 1, 1]));
test("a form no file holds is said, not dropped", () => assert.deepEqual(trace.unfound, ["NOUN|owl|Number=Plur"]));
test("a word told, a word from the table, and a word nothing is known of each say what they rest on", () => {
  const F = new Map(Object.entries(forms)), got = sourcesOf([{ form: "Alba", by: "told" }, { form: "kats", lemma: "kat", upos: "NOUN", feats: "Number=Plur", by: "table" }, { form: "emu", lemma: "emu", upos: "NOUN", feats: "", by: "as it stands" }, { form: "owls", lemma: "owl", upos: "NOUN", feats: "Number=Plur", by: "table" }], { forms: F, trace });
  assert.deepEqual(got[0], { word: "Alba", by: "told" }); assert.equal(got[1].place.sentence, "a-1"); assert.equal(got[2].gap, "form_unattested"); assert.equal(got[3].gap, "form_not_traced");
  assert.equal(sourcesOf([{ form: "kats", lemma: "kat", upos: "NOUN", feats: "Number=Plur", by: "table" }], { forms: F })[0].gap, "no_source_trace");
});
test("a word made from pieces shows real words for each piece, each with its place", () => {
  const stems = ["pat", "tak", "kam", "nas", "sol", "lup", "rim", "mek", "tun", "pos", "kil", "sar"], t = Object.fromEntries(stems.flatMap((s) => [[`NOUN|${s}|Number=Sing`, s], [`NOUN|${s}|Number=Plur`, `${s}en`]]));
  const text = stems.flatMap((s, i) => [`# sent_id = s${i}`, row(1, s, s, "NOUN", "Number=Sing"), row(2, `${s}en`, s, "NOUN", "Number=Plur"), ""]).join("\n"), T = traceForms(t, [file("UD_T", text)]), F = new Map(Object.entries(t)), W = learnSteps(t), r = fillSlot(W, "NOUN", "lom", "Number=Plur"); assert.equal(r.form, "lomen");
  const [w] = sourcesOf([{ form: r.form, lemma: "lom", upos: "NOUN", feats: "Number=Plur", by: "pieces", pieces: r.pieces }], { forms: F, filler: { S: W }, trace: T }), made = w.pieces.filter((p) => p.like); assert.ok(made.length); for (const p of made) { assert.ok(p.like.length); for (const x of p.like) assert.ok(x.place.sentence && x.place.sha256, JSON.stringify(x)); }
});
