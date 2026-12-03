import test from "node:test";
import assert from "node:assert/strict";
import { sieves } from "./sieves.mjs";

const row = (id, upos, head, deprel, lemma, feats = "") => ({ id, upos, head, deprel, lemma, form: lemma, feats });
const read = (sentences, floors = {}) => {
  const layer = { sentences: sentences.map((rows, order) => ({ order, rows })) };
  const mentions = sentences.flatMap((rows, order) => rows.filter((r) => /^(nsubj|obj|iobj|obl|nmod|appos)/.test(r.deprel)).map((r) => { const F = Object.fromEntries(r.feats.split("|").filter(Boolean).map((x) => x.split("="))); return { entry: `${order}.${r.id}`, order, row: r.id, written: true, upos: r.upos, word: r.lemma, number: F.Number ?? null, gender: F.Gender ?? null, person: F.Person ?? "3", type: F.PronType ?? r.upos, floor: floors[`${order}.${r.id}`] ?? null }; }));
  return sieves({ mentions, layer });
};

test("exact extent, apposition, relative pronoun and pronoun passes each make their own join", () => {
  const out = read([
    [row(1, "PROPN", 4, "nsubj", "Kim", "Gender=Fem|Number=Sing"), row(2, "NOUN", 1, "appos", "pilot", "Number=Sing"), row(3, "PRON", 5, "nsubj", "who", "PronType=Rel"), row(4, "VERB", 0, "root", "land"), row(5, "VERB", 1, "acl:relcl", "sing")],
    [row(1, "PROPN", 2, "nsubj", "Kim", "Gender=Fem|Number=Sing"), row(2, "VERB", 0, "root", "go")],
    [row(1, "PRON", 2, "nsubj", "she", "Gender=Fem|Number=Sing|Person=3|PronType=Prs"), row(2, "VERB", 0, "root", "rest")],
  ]);
  const by = (from) => out.joins.find((j) => j.from === from)?.pass;
  assert.equal(by("1.1"), 3, "the first Kim carries an apposition, so the extents differ until what follows the head is dropped");
  assert.equal(by("0.2"), 4); assert.equal(by("0.3"), 4); assert.equal(by("2.1"), 10);
  assert.equal(out.root.get("2.1"), "0.1"); assert.equal(out.chain.get("0.2"), "0.1");
});

test("a cluster pools its attributes, so a pronoun that clashes with any pooled value alone is refused only when none matches", () => {
  const out = read([[row(1, "NOUN", 2, "nsubj", "captain", "Number=Sing"), row(2, "VERB", 0, "root", "wake")], [row(1, "PRON", 2, "nsubj", "they", "Number=Plur|Person=3|PronType=Prs"), row(2, "VERB", 0, "root", "go")]]);
  assert.equal(out.root.get("1.1"), "1.1");
});

test("the speaker and the I in its floor are one, and a third person there is not the speaker", () => {
  const kim = { entry: "0.1", order: 0 }, F = { n: 0, speaker: kim, listener: null };
  const out = read([[row(1, "PROPN", 2, "nsubj", "Kim", "Number=Sing"), row(2, "VERB", 0, "root", "say")], [row(1, "PRON", 2, "nsubj", "I", "Number=Sing|Person=1|PronType=Prs"), row(2, "VERB", 0, "root", "see"), row(3, "PRON", 2, "obj", "her", "Number=Sing|Person=3|PronType=Prs")]], { "1.1": F, "1.3": F });
  assert.deepEqual(out.joins.find((j) => j.from === "1.1"), { from: "1.1", to: "0.1", pass: 1 });
  assert.equal(out.root.get("1.3"), "1.3");
});
