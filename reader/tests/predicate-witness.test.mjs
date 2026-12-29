// A SAID THING HAS A PREDICATE (ud-parser.js tagSaid, loneVerb; tables/predicate-witness.json). Units on a toy tagger, then a ratchet on plain sentences read by the real English codec where this machine holds it:
// 20 the fix was built from, 30 it was not (written before the fix and run once after it), and 20 where the same form IS a noun and must stay one. The floors are what was measured on 2026-12-24; they may rise.
import test from "node:test"; import assert from "node:assert/strict"; import { readFileSync } from "node:fs";
import { predicateWitness, tagSaid, predicateKeys } from "../adapters/text/ud-parser.js";
const CL = ["NOUN", "VERB", "DET", "PUNCT"], sums = { the: [0, 0, 50, 0], ".": [0, 0, 0, 50] }, tagger = { classes: CL, n: 4, scores: (f) => { const w = f.find((x) => x.startsWith("w\u0001")).slice(2); return sums[w] ?? (w === "closes" ? [30, 20, 0, 0] : w === "far" ? [90, 0, 0, 0] : [40, 0, 0, 0]); } };
const lexicon = { form: { "closes|VERB": "close\tMood=Ind|Number=Sing|Person=3|Tense=Pres|VerbForm=Fin", "school|NOUN": "school\tNumber=Sing", "closes|NOUN": "close\tNumber=Plur" }, suffix: {}, upos: { VERB: "VerbForm=Inf", NOUN: "Number=Sing" } };
const T = { scale: 0.1, close: { ".": [10, 90], "": [90, 10], "*": [100, 100] }, reading: { "Number=Sing|Person=3|Tense=Pres|VerbForm=Fin": [50, 50], "VerbForm=Inf": [90, 10] }, pair: { "NOUN:Number=Sing~Number=Sing|Person=3|Tense=Pres|VerbForm=Fin": [10, 90] }, opener: { "*": { "Number=Sing": 80, "Number=Plur": 20 } }, between: ["NOUN"], hangs: {} };
const model = { tagger, lex: null, clusters: null, lexicon, predicate: T };
test("a statement left with no predicate is read once more, and the word the counts favour becomes its verb", () => { const t = tagSaid(model, ["the", "school", "closes", "."]); assert.deepEqual(t.tags, ["DET", "NOUN", "VERB", "PUNCT"]); assert.equal(t.predicate.at, 2); assert.ok(t.predicate.push > 0); });
test("the same words with no closing mark stay as the tagger read them: a heading is not made a sentence", () => { assert.deepEqual(tagSaid(model, ["the", "school", "closes"]).tags, ["DET", "NOUN", "NOUN"]); });
test("a word far from a verb stays what it was: the witness leans, it does not force", () => { const t = tagSaid(model, ["the", "school", "far", "."]); assert.deepEqual(t.tags, ["DET", "NOUN", "NOUN", "PUNCT"]); assert.equal(t.predicate, undefined); });
test("a sentence that has a predicate is not asked, and a language with no table is read by its tagger alone", () => { assert.equal(predicateWitness(model, ["a"], ["VERB"], [[0, 1, 0, 0]]), null); assert.deepEqual(tagSaid({ ...model, predicate: null }, ["the", "school", "closes", "."]).tags, ["DET", "NOUN", "NOUN", "PUNCT"]); });
test("the determiner that opens a phrase is found through what the trees put between, and no further", () => { assert.equal(predicateKeys.opener(["a", "big", "dog"], ["DET", "NOUN", "NOUN"], 2, ["NOUN"]), "a"); assert.equal(predicateKeys.opener(["a", "of", "dog"], ["DET", "ADP", "NOUN"], 2, ["NOUN"]), null); });
test("the table holds only trees whose licence allows release, and says where each language's counts came from", () => { const t = JSON.parse(readFileSync(new URL("../../tables/predicate-witness.json", import.meta.url), "utf8")); assert.equal(t.schema, "PredicateWitness@1"); for (const l of Object.values(t.languages)) { assert.match(l.licence, /^CC BY(-SA)? \d/); assert.ok(l.from && l.scale > 0 && l.close["*"]); } });   // regex-ok: a licence tag

const { rowsOfFor } = await import("../reading.js"); let p = null; try { p = await rowsOfFor("eng"); } catch { p = null; }
const real = p && !p.gap && p.grammar?.model?.predicate ? p : null, rowsOfSet = readFileSync(new URL("./data/plain-sentences.tsv", import.meta.url), "utf8").split("\n").filter(Boolean).map((l) => l.split("\t"));
const FLOOR = { "built-from": 15, "held-out": 22, "must-still-work": 20 };   // of 20, 30 and 20, by the PUBLISHED English reader (before the fix: 10 and 16). A reader with a relearned tagger, not published, measured 18 and 24: the floor is what every machine can reach
test("plain sentences: the verb is the root and has its doer; the same form as a noun stays a noun", { skip: real ? false : "the English codec is not on this machine" }, () => {
  const got = { "built-from": 0, "held-out": 0, "must-still-work": 0 };
  for (const [s, w, want, part] of rowsOfSet) { const rows = real.rowsOf(s), r = rows.find((x) => x.form === w); got[part] += want === "NOUN" ? r?.upos === "NOUN" : r?.upos === "VERB" && r.deprel === "root" && rows.some((k) => k.head === r.id && k.deprel.startsWith("nsubj")); }
  for (const k in FLOOR) assert.ok(got[k] >= FLOOR[k], `${k}: ${got[k]} read right, the floor is ${FLOOR[k]}`);
});
test("a noun phrase with a relative clause, a purpose clause and a participle keep their one verb where it hangs", { skip: real ? false : "the English codec is not on this machine" }, () => {
  const at = (s, w) => real.rowsOf(s).find((x) => x.form === w);
  assert.equal(at("The man who came.", "man").deprel, "root"); assert.equal(at("Three judges and two clerks.", "judges").upos, "NOUN"); assert.equal(at("Good morning.", "morning").upos, "NOUN");
});

// ROUND 2 (2026-12-24): a question that opens with a helper; a helped verb's form; "that" by its place. Floors as measured; before: questions 11 of 20 and 19 of 30, "that" pointing back 0 of 20.
const lines = (f) => readFileSync(new URL(`./data/${f}`, import.meta.url), "utf8").split("\n").filter(Boolean).map((l) => l.split("\t"));
test("a question that opens with a helper: the helper is a helper, the verb the root in the form its helper gives, the subject its subject", { skip: real ? false : "the English codec is not on this machine" }, () => {
  const got = { "built-from": 0, "held-out": 0 }, floor = { "built-from": 19, "held-out": 24 }; /* by the published English reader (before: 11 and 20); the relearned one measured 20 and 27 */
  for (const [s, w, subj, part] of lines("helper-questions.tsv")) { const rows = real.rowsOf(s), r = rows.find((x) => x.form === w); got[part] += r?.upos === "VERB" && r.deprel === "root" && !/Mood=Imp|VerbForm=(Ger|Part)/.test(r.feats) && rows.some((k) => k.form === subj && k.head === r.id && k.deprel.startsWith("nsubj")) && rows[0].upos === "AUX" && rows[0].head === r.id; }   // regex-ok: UD feature names
  for (const k in floor) assert.ok(got[k] >= floor[k], `${k}: ${got[k]} read right, the floor is ${floor[k]}`);
});
test("a command stays a command: the same word still its root, and no subject found for it", { skip: real ? false : "the English codec is not on this machine" }, () => {
  let n = 0; for (const [s, w] of lines("commands.tsv")) { const rows = real.rowsOf(s), r = rows.find((x) => x.form === w); n += r?.deprel === "root" && !rows.some((k) => k.head === r.id && k.deprel.startsWith("nsubj")); } assert.ok(n >= 15, `${n} of 15`);
});
test("\"that\" pointing back is marked as pointing back, and \"that\" opening a relative clause is still relative", { skip: real ? false : "the English codec is not on this machine" }, () => {
  const got = { Dem: 0, Rel: 0 }; for (const [s, w, k] of lines("pointing-that.tsv")) { const r = real.rowsOf(s).find((x) => x.form === w); got[k] += r?.upos === "PRON" && r.feats.includes(`PronType=${k}`); }
  assert.ok(got.Dem >= 19, `pointing back ${got.Dem} of 20`); assert.ok(got.Rel >= 8, `relative ${got.Rel} of 10`);
});

// ROUND 5 (2026-12-24): the second reading's bar had taken the calling-to away ("Come hither, boy.": `obl`), because a calling-to is rare beside an object. A relation is now barred under a verb only when
// few of its OWN uses are under verbs (a noun's `compound`), not when it is rare there.
test("a calling-to under a command is kept, and a noun run on before its verb is still its subject", { skip: real ? false : "the English codec is not on this machine" }, () => {
  const at = (s, w) => real.rowsOf(s).find((x) => x.form === w);
  assert.equal(at("Come hither, boy.", "boy").deprel, "vocative"); assert.equal(at("Sir, I thank you.", "Sir").deprel, "vocative"); assert.match(at("Heat causes expansion.", "Heat").deprel, /^nsubj/);
  const h = real.grammar.model.predicate.hangs.NOUN; assert.ok(h.vocative[0] * 20 >= h.vocative[1]); assert.ok(h.compound[0] * 20 < h.compound[1]);
});

// A HELPER HELPS SOMETHING (2026-12-29, helperAlone): in a sentence that has a verb elsewhere, a helper that takes a bare verb and has none after it to the end asks for one, as a verbless sentence does.
// From the Universal Declaration, Article 26: the second "shall" was a copula, "further" an adverb, and the clause was lost. A copula's own word stays what it was.
test("a second helper with no verb after it takes the word the counts favour as its verb; a copula's word is left alone", { skip: real ? false : "the English codec is not on this machine" }, () => {
  const rows = real.rowsOf("It shall promote understanding, tolerance and friendship among all nations, racial or religious groups, and shall further the activities of the United Nations for the maintenance of peace."), f = rows.find((x) => x.form === "further");
  assert.equal(f.upos, "VERB"); assert.equal(rows.find((x) => x.form === "activities").deprel, "obj");
  assert.equal(real.rowsOf("He left early, so it must have been meh.").find((x) => x.form === "meh").upos === "VERB", false);
  assert.equal(real.rowsOf("The will of the people shall be the basis of the authority of the United Nations.").find((x) => x.form === "basis").upos, "NOUN");
});

// A VERB THAT SAYS SOMETHING OF SOMEONE IS NO DESCRIBING WORD (2026-12-29, subjectByRole `hung`). From the Universal Declaration, Articles 18 and 19: "this right includes freedom …" had "right" as a
// describing word and "includes" hung on "freedom". A true describing word before a noun stays one. The rule runs only for a codec whose trees were counted (tables/short-sayings.json).
test("a third-person verb hung on the noun after it as a describing word takes the word before it as its subject", { skip: real ? false : "the English codec is not on this machine" }, () => {
  const rows = real.rowsOf("This right includes freedom to change his religion."), v = rows.find((x) => x.form === "includes"), s = rows.find((x) => x.form === "right");
  assert.equal(v.upos, "VERB"); assert.equal(s.deprel, "nsubj"); assert.equal(s.head, v.id); assert.equal(rows.find((x) => x.form === "freedom").head, v.id);
  const w = real.rowsOf("The running water cools the engine."); assert.equal(w.find((x) => x.form === "running").deprel, "amod"); assert.equal(w.find((x) => x.form === "cools").deprel, "root");
});

// THE VERB THAT ANSWERS TO THE SUBJECT IS THE ONE SAID (2026-12-29, subjectByRole `under`). Declaration, Article 11: "Everyone charged with a penal offence has the right …" had "charged" for its root.
test("of two verbs with no joining word, the one that can only be finite is the root, and the past form describes the subject; two doings set apart by a mark are left", { skip: real ? false : "the English codec is not on this machine" }, () => {
  const rows = real.rowsOf("Everyone charged with a penal offence has the right to be presumed innocent."), has = rows.find((x) => x.form === "has"), who = rows.find((x) => x.form === "Everyone"), ch = rows.find((x) => x.form === "charged");
  assert.equal(has.deprel, "root"); assert.deepEqual([who.deprel, who.head], ["nsubj", has.id]); assert.deepEqual([ch.deprel, ch.head], ["acl", who.id]);
  assert.equal(real.rowsOf("He walked in, sees the mess, and leaves.").find((x) => x.form === "walked").deprel, "root");
});

// A SAID THING'S VERB IS NOT A DESCRIBING CLAUSE OF ITS OWN SUBJECT (2026-12-29, subjectByRole `describes`). Found on the open English trees: the sentence's verb hung on its subject, a naming word for root.
test("a naming root with a past-form verb hung on it as a plain describing clause is read again with the verb as root and the naming word its subject", { skip: real ? false : "the English codec is not on this machine" }, () => {
  const rows = real.rowsOf("An international contest of cartoons on the Holocaust opened in Tehran in response to the publication in Western papers."), v = rows.find((x) => x.form === "opened"), s = rows.find((x) => x.form === "contest");
  assert.equal(v.deprel, "root"); assert.deepEqual([s.deprel, s.head], ["nsubj", v.id]);
  const kept = real.rowsOf("She read the letter written by her mother."); assert.equal(kept.find((x) => x.form === "read").deprel, "root"); assert.equal(kept.find((x) => x.form === "written").deprel.split(":")[0], "acl");
});
