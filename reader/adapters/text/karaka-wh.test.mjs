// A question word is labelled by the SLOT it asks for, not as "an adverb": where -> adhikaraṇa, when -> kāla, why -> hetu, how (means) -> karaṇa, how (manner) stays kriyāviśeṣaṇa.
// The slot comes from the language's table (Panini scripts/build-whslots.mjs: each wh-word's dictionary gloss, "in what PLACE", "at what TIME", ...), never from a word list in the reader.
import test from "node:test"; import assert from "node:assert/strict";
import { karakaRows } from "./karaka-total.mjs"; import { priorJson } from "../../the-fold/prior-source.mjs";
const whSlots = { "where|ADV": { slot: "adhikaraṇa", sort: "place" }, "when|ADV": { slot: "kāla", sort: "time" }, "why|ADV": { slot: "hetu", sort: "reason" }, "how|ADV": { slot: "kriyāviśeṣaṇa", sort: "manner" } };
const q = (wh) => [{ id: 1, form: wh, lemma: wh, upos: "ADV", feats: "PronType=Int", head: 4, deprel: "advmod" }, { id: 2, form: "did", lemma: "do", upos: "AUX", feats: "_", head: 4, deprel: "aux" }, { id: 3, form: "Nadia", lemma: "Nadia", upos: "PROPN", feats: "_", head: 4, deprel: "nsubj" }, { id: 4, form: "water", lemma: "water", upos: "VERB", feats: "_", head: 0, deprel: "root" }];
const label = (wh, t = whSlots) => karakaRows(q(wh), { stem: "eng", whSlots: t })[0];
test("where, when and why are three different slots", () => { assert.equal(label("where").panini, "adhikaraṇa"); assert.equal(label("when").panini, "kāla"); assert.equal(label("why").panini, "hetu"); });
test("how, asking the manner, is not a kāraka: it stays an adverbial of the action, with its sort named", () => { const r = label("how"); assert.equal(r.panini, "kriyāviśeṣaṇa"); assert.equal(r.karakaSort, "manner"); });
test("the label says where it came from", () => assert.match(label("where").karakaVia, /^wh-gloss/));
test("with no table the old label stands (a typed gap, not a guess)", () => assert.equal(karakaRows(q("where"), { stem: "zzz", whSlots: null })[0].panini, "kriyāviśeṣaṇa")); // a language with no table anywhere: with "eng" it found the real one wherever FOLD_FEATCTX_DIR was set
test("an ordinary adverb (no question mark on it) is untouched", () => { const rows = q("where"); rows[0].feats = "_"; assert.equal(karakaRows(rows, { stem: "eng", whSlots })[0].panini, "kriyāviśeṣaṇa"); });
test("a question word that is the predicate asks for its slot too ('Where is the ball?')", () => {
  const rows = [{ id: 1, form: "Where", lemma: "where", upos: "ADV", feats: "PronType=Int", head: 0, deprel: "root" }, { id: 2, form: "is", lemma: "be", upos: "AUX", feats: "_", head: 1, deprel: "cop" }, { id: 3, form: "ball", lemma: "ball", upos: "NOUN", feats: "_", head: 1, deprel: "nsubj" }];
  assert.equal(karakaRows(rows, { stem: "eng", whSlots })[0].panini, "adhikaraṇa");
});
test("beside an indirect object the direct object is never a second recipient", () => {
  const row = (id, form, lemma, upos, head, deprel) => ({ id, form, lemma, upos, feats: "_", head, deprel });
  const rows = [row(1, "What", "what", "PRON", 3, "obj"), row(2, "I", "I", "PRON", 3, "nsubj"), row(3, "told", "tell", "VERB", 0, "root"), row(4, "you", "you", "PRON", 3, "iobj")];
  const roles = { table: { "V|tell|obj|-|other": { "sampradāna": 8, karman: 2 } }, kinds: {}, actions: new Set(), noCase: "-", twin: null };
  assert.equal(karakaRows(rows, { stem: "eng", whSlots: null, roles })[0].panini, "karman");
});

// The rule stands on the verbs' classes, which this repository does not ship: the library holds them (derived-priors/reader-held-back). Without them nothing about the rule can be measured, and the test says so.
const noClasses = priorJson("verbnet-classes-en.json")?.classes ? false : "verbnet-classes-en.json is not held here: set FOLD_LIBRARY to the library";
test("a place left is a source though said as a plain object; a thing left behind, a place liked and a place cleaned stay the done-to", { skip: noClasses }, () => {
  const obj = (verb, noun, extra = []) => karakaRows([{ id: 1, form: "Max", lemma: "Max", upos: "PROPN", head: 2, deprel: "nsubj" }, { id: 2, form: verb, lemma: verb, upos: "VERB", head: 0, deprel: "root" }, { id: 3, form: noun, lemma: noun, upos: "NOUN", head: 2, deprel: "obj" }, ...extra], { stem: "eng" }).find((r) => r.id === 3).karaka;
  assert.equal(obj("leave", "kitchen"), "apādāna"); assert.equal(obj("abandon", "house"), "apādāna"); assert.equal(obj("quit", "office"), "apādāna"); assert.equal(obj("desert", "town"), "apādāna");
  assert.equal(obj("leave", "cake"), "karman"); assert.equal(obj("leave", "key"), "karman"); assert.equal(obj("like", "kitchen"), "karman"); assert.equal(obj("clean", "kitchen"), "karman"); assert.equal(obj("walk", "garden"), "karman");
  assert.equal(obj("leave", "kitchen", [{ id: 4, form: "clean", lemma: "clean", upos: "ADJ", head: 2, deprel: "xcomp" }]), "karman");
});

test("what is said of one as a place, a source or for whom has that slot, by its marker or its case; what it is does not", () => {
  const be = (form, upos, feats, marker, stem = "eng") => karakaRows([{ id: 1, form: "it", lemma: "it", upos: "NOUN", feats: "Case=Nom", head: 3, deprel: "nsubj" }, ...(marker ? [{ id: 2, form: marker, lemma: marker, upos: "ADP", feats: "_", head: 3, deprel: "case" }] : []), { id: 3, form, lemma: form.toLowerCase(), upos, feats, head: 0, deprel: "root" }], { stem, whSlots, roles: null }).at(-1);
  assert.equal(be("bridge", "NOUN", "_", "under").karaka, "adhikaraṇa"); assert.equal(be("Tom", "PROPN", "_", "for").karaka, "sampradāna"); assert.equal(be("Ana", "PROPN", "_", "from").karaka, "apādāna");
  assert.equal(be("gift", "NOUN", "_", null).panini, "kriyā"); assert.equal(be("wood", "NOUN", "_", "of").panini, "kriyā", "a genitive is a relation"); assert.equal(be("talossa", "NOUN", "Case=Ine", null, "fin").karaka, "adhikaraṇa");
});
