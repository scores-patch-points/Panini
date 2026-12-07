// A question word is labelled by the SLOT it asks for, not as "an adverb": where -> adhikaraṇa, when -> kāla, why -> hetu, how (means) -> karaṇa, how (manner) stays kriyāviśeṣaṇa.
// The slot comes from the language's table (Panini scripts/build-whslots.mjs: each wh-word's dictionary gloss, "in what PLACE", "at what TIME", ...), never from a word list in the reader.
import test from "node:test"; import assert from "node:assert/strict";
import { karakaRows } from "./karaka-total.mjs";
const whSlots = { "where|ADV": { slot: "adhikaraṇa", sort: "place" }, "when|ADV": { slot: "kāla", sort: "time" }, "why|ADV": { slot: "hetu", sort: "reason" }, "how|ADV": { slot: "kriyāviśeṣaṇa", sort: "manner" } };
const q = (wh) => [{ id: 1, form: wh, lemma: wh, upos: "ADV", feats: "PronType=Int", head: 4, deprel: "advmod" }, { id: 2, form: "did", lemma: "do", upos: "AUX", feats: "_", head: 4, deprel: "aux" }, { id: 3, form: "Nadia", lemma: "Nadia", upos: "PROPN", feats: "_", head: 4, deprel: "nsubj" }, { id: 4, form: "water", lemma: "water", upos: "VERB", feats: "_", head: 0, deprel: "root" }];
const label = (wh, t = whSlots) => karakaRows(q(wh), { stem: "eng", whSlots: t })[0];
test("where, when and why are three different slots", () => { assert.equal(label("where").panini, "adhikaraṇa"); assert.equal(label("when").panini, "kāla"); assert.equal(label("why").panini, "hetu"); });
test("how, asking the manner, is not a kāraka: it stays an adverbial of the action, with its sort named", () => { const r = label("how"); assert.equal(r.panini, "kriyāviśeṣaṇa"); assert.equal(r.karakaSort, "manner"); });
test("the label says where it came from", () => assert.match(label("where").karakaVia, /^wh-gloss/));
test("with no table the old label stands (a typed gap, not a guess)", () => assert.equal(label("where", null).panini, "kriyāviśeṣaṇa"));
test("an ordinary adverb (no question mark on it) is untouched", () => { const rows = q("where"); rows[0].feats = "_"; assert.equal(karakaRows(rows, { stem: "eng", whSlots })[0].panini, "kriyāviśeṣaṇa"); });
