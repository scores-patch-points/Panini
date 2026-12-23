// one-doer.test.mjs — one independent doer to a predicate (Pāṇini 1.4.54): a phrase beside an expressed subject is never a second doer, a long dash cuts words.
import test from "node:test"; import assert from "node:assert/strict";
import { karakaRows } from "../adapters/text/karaka-total.mjs"; import { tokenizeWith } from "../adapters/text/ud-tokenize.js";
const row = (id, form, upos, head, deprel, feats = "_") => ({ id, form, lemma: form.toLowerCase(), upos, feats, head, deprel });
const doers = (rows) => karakaRows(rows, { stem: "eng" }).filter((r) => r.karaka === "kartṛ").map((r) => r.form);
const tok = { punctRuns: ["--"], abbrev: new Set(), elided: new Set(), clitics: [], suffixes: [], splitHyphens: false, mwt: new Map(), seg: null };
test("'You will be pleased with her': the one who is pleased is the only doer", () => {
  assert.deepEqual(doers([row(1, "You", "PRON", 4, "nsubj", "Case=Nom"), row(2, "will", "AUX", 4, "aux"), row(3, "be", "AUX", 4, "cop"), row(4, "pleased", "ADJ", 0, "root"), row(5, "with", "ADP", 6, "case"), row(6, "her", "PRON", 4, "obl", "Case=Acc")]), ["You"]);
});
test("a passive still has its by-doer", () => {
  assert.deepEqual(doers([row(1, "Mice", "NOUN", 3, "nsubj:pass"), row(2, "were", "AUX", 3, "aux:pass"), row(3, "saved", "VERB", 0, "root", "Voice=Pass"), row(4, "by", "ADP", 5, "case"), row(5, "Dorothy", "PROPN", 3, "obl:agent")]), ["Dorothy"]);
});
test("a long dash cuts words and keeps their places; a hyphen and a link are left alone", () => {
  const cut = (s) => tokenizeWith(tok, s).map((t) => { assert.equal(s.slice(t.start, t.end), t.form); return t.form; });
  assert.deepEqual(cut("it?--why do"), ["it", "?", "--", "why", "do"]); assert.deepEqual(cut("Woodhouse\u2014indeed"), ["Woodhouse", "\u2014", "indeed"]);
  assert.deepEqual(cut("ill-tempered"), ["ill-tempered"]); assert.deepEqual(cut("https://a.b/c--d"), ["https://a.b/c--d"]);
});
