// The kinds the dictionary gives a word, with the dictionary and the parse given by hand.
import test from "node:test";
import assert from "node:assert/strict";
import { kindsOfWord, kindClosure } from "../organs/dictionary-kinds.mjs";

const D = { goat: [{ p: "noun", s: [{ g: ["Any ruminant."] }, { g: ["Any ruminant.", "The meat of these."], tags: ["uncountable"] }, { g: ["A lecherous man."] }] }], ruminant: [{ p: "noun", s: [{ g: ["A mammal."], hyper: ["animal", ["beast", "archaic"]] }] }] };
const ROOT = { "Any ruminant.": "ruminant", "The meat of these.": "meat", "A lecherous man.": "man", "A mammal.": "mammal" };
const deps = { resolve: (w) => ({ entries: D[w] ?? [] }), rowsOf: (t) => [{ id: 1, head: 0, upos: "NOUN", lemma: ROOT[t], deprel: "root" }] };

test("the first meaning and what the dictionary files under it; a meaning filed apart is left out", () => {
  assert.deepEqual(kindsOfWord("goat", deps).map((k) => k.is), ["ruminant", "meat"]);
});

test("the noun of the definition and the listed broader word, each naming which it was; and every kind above", () => {
  assert.deepEqual(kindsOfWord("ruminant", deps).map((k) => [k.is, k.by]), [["mammal", "the definition"], ["animal", "the dictionary's broader word"]]);
  assert.deepEqual(Object.keys(kindClosure(["goat"], deps)).sort(), ["animal", "goat", "mammal", "meat", "ruminant"]);
});
