// The order of verb and subject reaches the record as a count, whatever closes the saying; which languages ask by it is the trees' to say (tables/asking-order.json), never this file's.
import test from "node:test"; import assert from "node:assert/strict"; import { openingOrder, askingOrder, orderCounts } from "../adapters/text/asking-order.js";
const row = (id, upos, head, deprel, feats = "_") => ({ id, form: `w${id}`, upos, head, deprel, feats }), FIN = "VerbForm=Fin";
const helper = [row(1, "AUX", 3, "aux", FIN), row(2, "NOUN", 3, "nsubj"), row(3, "VERB", 0, "root", "VerbForm=Part")], told = [row(1, "NOUN", 3, "nsubj"), row(2, "AUX", 3, "aux", FIN), row(3, "VERB", 0, "root", "VerbForm=Part")];
test("the shape: the finite word before its subject, opening the saying or not", () => {
  assert.equal(openingOrder(helper), "AUX"); assert.equal(openingOrder(told), null);
  assert.equal(openingOrder([row(1, "ADV", 4, "advmod"), row(2, "AUX", 4, "aux", FIN), row(3, "NOUN", 4, "nsubj"), row(4, "VERB", 0, "root", "VerbForm=Inf")]), "AUX+");
  assert.equal(openingOrder([row(1, "PUNCT", 3, "punct"), row(2, "CCONJ", 3, "cc"), row(3, "VERB", 0, "root", FIN), row(4, "NOUN", 3, "nsubj")]), "VERB", "a mark or a joining word before it is nothing first");
  assert.equal(openingOrder([row(1, "VERB", 0, "root", "Mood=Imp|VerbForm=Fin"), row(2, "NOUN", 1, "nsubj")]), null, "a command is not this order"); assert.equal(openingOrder([row(1, "AUX", 2, "cop", FIN), row(2, "ADJ", 0, "root")]), null, "no subject, nothing said");
});
test("a word that asks by itself, or a count under twenty, says nothing here", () => {
  assert.equal(askingOrder([row(1, "AUX", 3, "aux", FIN), row(2, "PRON", 3, "nsubj", "PronType=Int"), helper[2]], { AUX: [50, 50] }), null); assert.equal(askingOrder(helper, { AUX: [19, 19] }), null); assert.equal(askingOrder(helper, null), null);
  assert.deepEqual(askingOrder(helper, { AUX: [21, 40] }), { order: "AUX", asks: 21, of: 40 });
});
test("the trees part the languages: the order asks in English, Swedish and Norwegian and does not in Welsh, Gaelic or Czech", () => {
  const more = (l) => { const c = orderCounts(l).AUX; assert.ok(c[1] >= 20, l); return c[0] * 2 > c[1]; };
  for (const l of ["eng", "swe", "nob"]) assert.ok(more(l), l); for (const l of ["cym", "gla", "ces"]) assert.ok(!more(l), l);
});
