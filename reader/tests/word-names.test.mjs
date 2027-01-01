// how often a word is a name is told apart from what it is worth in a language (reader/organs/word-weights.mjs `name`): a name said twice may be said in two languages, a doing word may not
import { test } from "node:test"; import assert from "node:assert/strict";
const { weighWords } = await import("../organs/word-weights.mjs"); let w = null; try { w = weighWords("Klaus singt"); } catch { w = null; }
const real = w?.languages?.includes("deu") && w.languages.includes("eng");
test("a name is a name in the counts, a verb is not, and the verb says which language it is", { skip: real ? false : "the word counts are not on this machine" }, () => {
  const [klaus, singt] = w.words, at = (x, l) => x.lp[w.languages.indexOf(l)]; assert.ok(klaus.name > 0.5); assert.ok(singt.name < 0.1);
  assert.ok(at(singt, "deu") - at(singt, "eng") > at(klaus, "deu") - at(klaus, "eng"));
});
test("a mark only some languages use leans to them; one they all use says next to nothing", { skip: real ? false : "the word counts are not on this machine" }, () => {
  const at = (t, l) => { const x = weighWords(t); return x.words[0].lp[x.languages.indexOf(l)]; }, gain = (mark, l) => at(`${mark}Corre Carmen?`, l) - at("Corre Carmen?", l);
  assert.equal(gain("¿", "spa"), 0); assert.ok(gain("¿", "eng") < -2); assert.ok(at("Corre?", "rus") - at("Corre", "rus") > -0.5);
});
test("a word the dictionary lists as a name may be said in any language: it moves no saying into the language that lists it", { skip: real ? false : "the word counts are not on this machine" }, async () => {
  const { likeliest } = await import("../organs/word-weights.mjs"), { listedAs } = await import("../../chain/saying-read.mjs"), stems = new Map([["en", ["eng"]], ["es", ["spa"]]]);
  const E = { Lovelace: [{ c: "en", p: "name" }, { c: "en", p: "noun" }], es: [{ c: "es", p: "verb" }], "quién": [{ c: "es", p: "pron" }] }, listed = (f, form) => listedAs(E[form] ?? E[f] ?? [], stems), w = weighWords("¿Quién es Lovelace?", { listed }), at = (l) => w.words[2].lp[w.languages.indexOf(l)];
  assert.ok(Math.abs(at("eng") - at("spa")) < 3, "a rare noun of one language is worth little more than a name of all"); assert.equal(likeliest(w, { expected: [{ language: "eng", weight: 1 }], used: [[{ language: "eng", weight: 1 }]] }).language, "spa");
  assert.deepEqual([...listedAs([{ c: "en", p: "name" }, { c: "es", p: "noun" }], stems)], ["spa"]); assert.equal(listedAs([], stems).names, false);
});
test("what the words settle: a saying of names alone stays in the language expected; before anything is heard a talk opens in another language only when the device's own is all but ruled out", { skip: real ? false : "the word counts are not on this machine" }, async () => {
  const { settled, CHANGE } = await import("../organs/word-weights.mjs"), { listedAs } = await import("../../chain/saying-read.mjs"), stems = new Map([["en", ["eng"]], ["sv", ["swe"]], ["nl", ["nld"]], ["fr", ["fra"]]]);
  const E = { astrid: [{ c: "sv", p: "name" }, { c: "en", p: "name" }], lindgren: [{ c: "sv", p: "name" }] }, listed = (f) => listedAs(E[f] ?? [], stems), device = { expected: [{ language: "eng", weight: CHANGE }], used: [[{ language: "eng", weight: 1 }]], fresh: true };
  assert.equal(settled(weighWords("Astrid Lindgren", { listed }), device), "eng", "names alone: the language expected, said outright");
  assert.equal(settled(weighWords("Waar is de hond van mijn moeder?"), device), "nld"); assert.equal(settled(weighWords("Where is my mother's dog?"), device), "eng");
  assert.equal(settled(weighWords("Waar is de hond van mijn moeder?"), { expected: [{ language: "fra", weight: 1 }], used: [[{ language: "fra", weight: 1 }]] }), "nld", "a talk under way changes too, where the words outweigh it");
});

