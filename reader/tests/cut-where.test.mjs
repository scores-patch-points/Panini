// A word the trees write both whole and cut (French "des", English "its") is cut by what stands beside it, learned from the same trees.
import { test } from "node:test";
import assert from "node:assert/strict";
import { beside, learnCutWhere, cutChance, cutWhereTable, partsHere } from "../adapters/text/cut-where.js";

const u = (form, upos, parts = null) => ({ form, upos, parts });
// a made-up tongue: "zo" is "za o" after a thing and one word after a doing
const sents = []; for (let i = 0; i < 12; i++) { const a = `thing${i % 6}`, d = `doing${i % 6}`; sents.push([u(a, "NOUN"), u("zo", "ADP", ["za", "o"]), u(`thing${(i + 1) % 6}`, "NOUN")], [u(d, "VERB"), u("zo", "DET"), u(a, "NOUN")]); }

test("learned from trees: after a thing it is cut, after a doing it is whole, and a word never met beside it goes by its class", () => {
  const T = learnCutWhere([...sents, [u("rare", "NOUN"), u("doing1", "VERB")], [u("rare", "NOUN"), u("doing2", "VERB")]]);
  assert.deepEqual(T.words.zo.parts, ["za", "o"]); assert.deepEqual(T.words.zo.all, [12, 12]);
  assert.ok(cutChance(T, "zo", "thing1", "thing2") > 0.5); assert.ok(cutChance(T, "zo", "doing1", "thing2") < 0.5);
  assert.equal(T.classes.rare, "NOUN"); assert.ok(cutChance(T, "zo", "rare", "thing2") > 0.5, "never met beside zo: its class answers");
});
test("a word the trees write one way only is not in the table, and the reader's own rule stands for it", () => {
  const T = learnCutWhere(sents); assert.equal(Object.hasOwn(T.words, "thing1"), false); assert.equal(partsHere(T, "thing1", "thing1 zo", 0, 6), undefined);
  assert.equal(partsHere(T, "constructor", "constructor", 0, 11), undefined);
});
test("what stands beside a place is whole words, one and two before and one after", () => {
  assert.deepEqual(beside("Eles nos ajudaram.", 5, 8), ["eles", "ajudaram", "^"]); assert.deepEqual(beside("La porte des animaux", 9, 12), ["porte", "animaux", "la"]); assert.deepEqual(beside("des", 0, 3), ["^", "$", "^"]); assert.deepEqual(beside("Oui, des amis", 5, 8), [",", "amis", "oui"]);
});
test("a word of two classes is read by the word before it, and one that takes the bare first part takes it inside the cut one", () => {
  const more = [...sents]; for (let i = 0; i < 6; i++) more.push([u("the", "DET"), u("both", "NOUN"), u("zo", "ADP", ["za", "o"]), u("thing1", "NOUN")], [u("he", "PRON"), u("both", "VERB"), u("zo", "DET"), u("thing1", "NOUN")]);
  const T = learnCutWhere(more); delete T.words.zo.before.both;
  assert.ok(cutChance(T, "zo", "both", "thing2", "the") > 0.5); assert.ok(cutChance(T, "zo", "both", "thing2", "he") < 0.5);
  const talk = []; for (let i = 0; i < 12; i++) talk.push([u("talk", "VERB"), u("za", "ADP"), u("thing1", "NOUN")], [u("speak", "VERB"), u("za", "ADP"), u("thing1", "NOUN")], [u("speak", "VERB"), u("zo", "ADP", ["za", "o"]), u("thing3", "NOUN")]);
  const V = learnCutWhere([...sents, ...talk]); assert.ok(cutChance(V, "zo", "talk", "thing2") > cutChance(V, "zo", "doing1", "thing2"), "talk was never met before zo");
});
const at = (code, s, w) => { const i = s.indexOf(w); return partsHere(cutWhereTable(code), w, s, i, i + w.length); };
test("French, English and Portuguese, on sentences from no treebank", () => {
  for (const [c, s, w, cut] of [["fra", "La porte des animaux est ouverte.", "des", true], ["fra", "Le toit des maisons est rouge.", "des", true], ["fra", "Elle mange des pommes.", "des", false], ["fra", "Il y a des enfants dans la rue.", "des", false], ["fra", "Des amis sont venus.", "Des", false], ["fra", "La fin du film est triste.", "du", true], ["eng", "Its tail is long.", "Its", false], ["eng", "The cat lost its collar.", "its", false], ["eng", "its not fair", "its", true], ["por", "Ela vive nos campos.", "nos", true], ["por", "Eles nos ajudaram.", "nos", false]]) assert.equal(!!at(c, s, w), cut, `${s} ${w}`);
});
test("every language's entry says what it was learned from, under what licence", () => {
  for (const c of ["cat", "eng", "fra", "gla", "isl", "por", "wol"]) { const t = cutWhereTable(c); assert.ok(t.from.treebank && t.from.commit && t.from.sha256 && t.licence, c); assert.ok(t.dev.now > t.dev.was && t.dev.now <= t.dev.of, c); }
});
