import test from "node:test"; import assert from "node:assert/strict"; import { readFileSync } from "node:fs";
import { witnessesOf, weighedTags, sortsFrom, sortsReader, casings, ownLemmas, CELLS } from "../adapters/text/word-sorts.js"; import * as mod from "../adapters/text/word-sorts.js"; import { cellOf } from "../kernel/cube.js";
// a tagger that knows no word: every word leans a little to PRON, as the real one did for a name it had never met
const CL = ["NOUN", "PRON", "PROPN"], tagger = { classes: CL, n: 3, scores: () => [0, 10, 0] }, model = { tagger, lex: null, clusters: null, lexicon: { form: { "that|PRON": "", "that|SCONJ": "", "dog|NOUN": "" } } };
const T = { prior: { NOUN: .5, PRON: .1, PROPN: .4 }, sorts: { name: { NOUN: .02, PRON: .001, PROPN: .979 }, pron: { NOUN: .01, PRON: .98, PROPN: .01 } }, weights: [.13, .4, .1, 0, 0, -.4, 0] };
const tags = (words, sorts, t = T) => { const W = witnessesOf(model, [words], { T: t, sortsOf: (w) => sorts[w] ?? null }); return weighedTags(model, words, W(words), t.weights).tags; };
test("a word the dictionary holds as a name is read as one, in whatever casing it is written", () => { for (const w of ["Bram", "bram", "BRAM"]) assert.deepEqual(tags([w], { bram: ["name"] }), ["PROPN"]); });
test("a word the dictionary lacks, and one it calls a pronoun, stay the tagger's", () => { assert.deepEqual(tags(["blib"], {}), ["PRON"]); assert.deepEqual(tags(["sie"], { sie: ["pron"] }), ["PRON"]); });
test("a word the parser met in several sorts is not pushed by a list of its sorts", () => { const W = witnessesOf(model, [["that"]], { T, sortsOf: () => ["name"] })(["that"]); const push = CL.map((_, c) => W[0].reduce((t, v, j) => t + T.weights[j + 1] * v[c], 0)); push.forEach((v) => assert.ok(Math.abs(v) < 1e-9)); });
test("a sentence is never its own witness; the rest of the text is", () => {
  const t = { ...T, weights: [.13, 0, 0, 1, 0, 0, 0] }, seen = { ...model, tagger: { ...tagger, scores: (f) => (f.some((x) => x.endsWith("\u0001ran")) ? [0, 0, 30] : [0, 10, 0]) } };
  const alone = witnessesOf(seen, [["bram"]], { T: t, sortsOf: () => null }), both = witnessesOf(seen, [["bram"], ["bram", "ran"]], { T: t, sortsOf: () => null });
  assert.ok(alone(["bram"])[0][2].every((v) => v === 0)); assert.ok(both(["bram"])[0][2][2] > both(["bram"])[0][2][1]);
});
test("the dictionary is asked for every casing; a language with no table, or no dictionary, is a typed gap", async () => {
  assert.deepEqual(casings("Bram"), ["bram", "Bram"]); assert.deepEqual(sortsFrom({ get: (w) => (w === "Bram" ? [{ pos: ["name"] }] : null) })("bram"), ["name"]);
  assert.equal((await sortsReader(model, [["x"]], { stem: "zzz", lexicon: {} })).gap, "no_word_sorts"); assert.equal((await sortsReader(model, [["x"]], { stem: "zzz", lexicon: null, T })).gap, "word_sorts_no_dictionary");
});
test("the table holds only trees whose licence allows release", () => { const t = JSON.parse(readFileSync(new URL("../../tables/word-sorts.json", import.meta.url), "utf8")); for (const [l, x] of Object.entries(t.languages)) { assert.match(x.licence, /^CC BY(-SA)? \d/, l); assert.ok(!["hun", "heb", "ita"].includes(l)); } });
test("every function stands in the cube", () => { assert.deepEqual(Object.keys(CELLS).sort(), Object.keys(mod).filter((k) => typeof mod[k] === "function").sort()); for (const at of Object.values(CELLS)) assert.equal(cellOf(...at.split("·")).gap, undefined, at); });
test("a word is its own lemma when the dictionary enters it as a lemma of the sort it is read as, and as no inflected form of that sort", () => {
  const TT = { sorts: { verb: { VERB: .97, NOUN: .02 }, noun: { NOUN: .87, VERB: .01 } } }, book = { sing: [{ kind: "lemma", pos: ["verb", "noun"] }], passing: [{ kind: "lemma", pos: ["noun"] }, { kind: "form-of", pos: ["verb"] }], saw: [{ kind: "lemma", pos: ["noun", "verb"] }, { kind: "form-of", pos: ["verb"] }] };
  const own = ownLemmas({ get: (w) => book[w] ?? null }, TT);
  assert.equal(own("sing", "VERB"), true); assert.equal(own("Sing", "VERB"), true); assert.equal(own("passing", "VERB"), false); assert.equal(own("saw", "VERB"), false); assert.equal(own("passing", "NOUN"), true); assert.equal(own("blib", "VERB"), false); assert.equal(own("?", "VERB"), false);
});
