// say-back: A SENTENCE OF ANOTHER LANGUAGE THAN ENGLISH IS TURNED AND DENIED FROM MEASURED TABLES ALONE. "You owe us an answer" said back is "We owe you an answer"; denied, the
// language's own denying words stand where it puts them. Everything is learned inside the test from a small fixture cut from a treebank (tests/data/say-back-fra.conllu:
// UD_French-GSD, CC BY-SA 4.0, named in its first line); the test sentences are given as the reader's rows would be. Nothing here names a language in the kernel.
import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs";
import { learnForms, learnContext, learnConstructions, realizeRecord, turnPersons, denyClause } from "../kernel/eot-realize.js";
import { parseConllu, toEot, measureOrder, measurePairs, measureWordPairs, linearize } from "../kernel/eot-rich.js";

const sents = parseConllu(fs.readFileSync(new URL("./data/say-back-fra.conllu", import.meta.url), "utf8"));
const forms = learnForms(sents), context = learnContext(sents, forms), C = learnConstructions(sents), params = measureOrder(sents), pairs = measurePairs(sents); Object.assign(pairs, measureWordPairs(sents, pairs));
const T = "\t", line = (...c) => c.join(T);
const rowsOf = (lines) => parseConllu(lines.join("\n") + "\n\n")[0].tokens;
const write = (rows) => realizeRecord(toEot({ tokens: rows.map((r) => ({ ...r, deps: "_", misc: "_" })), lines: [], comments: [], multi: [], empty: [], sentId: "t", text: "x." }, {}), { forms, params, pairs, context });
const owe = () => rowsOf([
  line(1, "Vous", "vous", "PRON", "_", "Case=Nom|Emph=No|Number=Plur|Person=2|PronType=Prs", 3, "nsubj", "_", "_"),
  line(2, "nous", "nous", "PRON", "_", "Case=Dat|Emph=No|Number=Plur|Person=1|PronType=Prs", 3, "iobj", "_", "_"),
  line(3, "devez", "devoir", "VERB", "_", "Mood=Ind|Number=Plur|Person=2|Tense=Pres|VerbForm=Fin", 0, "root", "_", "_"),
  line(4, "une", "un", "DET", "_", "Definite=Ind|Gender=Fem|Number=Sing|PronType=Art", 5, "det", "_", "_"),
  line(5, "réponse", "réponse", "NOUN", "_", "Gender=Fem|Number=Sing", 3, "obj", "_", "_")]);

test("the fixture says where it came from and under which licence", () => {
  assert.match(fs.readFileSync(new URL("./data/say-back-fra.conllu", import.meta.url), "utf8").split("\n")[0], /UD_French-GSD.*CC BY-SA 4\.0/);
});
test("which classes have a word for each person is measured: pronouns, never the words that agree with a subject", () => {
  assert.deepEqual(C.place.classes, ["PRON"]);
  assert.ok(C.place.at["nsubj|PRON"].some(([, feats]) => feats.includes("Person=1")) && C.place.at["nsubj|PRON"].some(([, feats]) => feats.includes("Person=2")));
});
test("written back as it is", () => { assert.equal(write(owe()), "Vous nous devez une réponse."); });
test("the persons turned: each pronoun is the word met at its place for the other person, and the verb follows its new subject", () => {
  const rows = owe(), changed = turnPersons(rows, C);
  assert.equal(write(rows), "Nous vous devons une réponse.");
  assert.ok(changed.some((c) => c.by === "subject"), "the verb's change is said to come from the subject");
});
test("a verb the reader gave the wrong person still follows its new subject", () => {
  const rows = owe(); rows[2].feats = "Mood=Ind|Number=Plur|Person=3|Tense=Pres|VerbForm=Fin"; turnPersons(rows, C);
  assert.equal(write(rows), "Nous vous devons une réponse.");
});
test("denied the way the language denies: both its words, each where it is put", () => {
  const rows = owe(); turnPersons(rows, C); const d = denyClause(rows, C);
  assert.deepEqual(d.gaps, []); assert.equal(d.added.length, 2);
  assert.equal(write(rows), "Nous ne vous devons pas une réponse.");
});
test("with no place table only the value is exchanged, and with no constructions denial is a typed gap", () => {
  const rows = owe(); turnPersons(rows, C, { place: false });
  assert.equal(rows[0].lemma, "vous"); assert.match(rows[0].feats, /Person=1/);
  assert.deepEqual(denyClause(owe(), null).gaps, [{ gap: "no_denial_measured" }]);
});
test("a language that marks denial on the verb itself: the verb takes the feature, no word is added", () => {
  const rows = owe(), d = denyClause(rows, { deny: null, denySelf: { self: 9, hung: 1 } });
  assert.deepEqual(d.added, []); assert.match(rows[2].feats, /Polarity=Neg/);
});
test("two words of one kind are ordered word by word, where the kinds cannot say", () => {
  const s = (a, b) => rowsOf([line(1, "x", "x", "PRON", "_", "_", 4, "nsubj", "_", "_"), line(2, a, a, "AUX", "_", "_", 4, "aux", "_", "_"), line(3, b, b, "AUX", "_", "_", 4, "aux", "_", "_"), line(4, "v", "v", "VERB", "_", "_", 0, "root", "_", "_")]);
  const made = Array.from({ length: 12 }, () => ({ tokens: s("na", "ko") })), p = measurePairs(made), w = measureWordPairs(made, p);
  assert.deepEqual(Object.keys(w), ["L aux|AUX|ko aux|AUX|na"]);
  const rows = s("ko", "na").map((t) => ({ key: `k${t.id}`, lemma: t.lemma, upos: t.upos, feats: "_", head: t.head ? `k${t.head}` : null, deprel: t.deprel })), byKey = new Map(rows.map((r) => [r.key, r]));
  assert.deepEqual(linearize(rows, measureOrder(made), { pairs: { ...p, ...w } }).map((k) => byKey.get(k).lemma), ["x", "na", "ko", "v"]);
});
test("a form that turns on what stands before it is measured, and a sentence's first word has its own", () => {
  const s = (first) => rowsOf(first ? [line(1, "Ou", "ou", "PRON", "_", "Person=2", 2, "nsubj", "_", "_"), line(2, "wè", "wè", "VERB", "_", "_", 0, "root", "_", "_"), line(3, "sa", "sa", "PRON", "_", "_", 2, "obj", "_", "_")]
    : [line(1, "Li", "li", "PRON", "_", "Person=3", 2, "nsubj", "_", "_"), line(2, "wè", "wè", "VERB", "_", "_", 0, "root", "_", "_"), line(3, "w", "ou", "PRON", "_", "Person=2", 2, "obj", "_", "_")]);
  const made = Array.from({ length: 40 }, (_, i) => ({ tokens: s(i % 4 === 0) })), f = learnForms(made), ctx = learnContext(made, f);
  assert.equal(f.get("PRON|ou|Person=2"), "w"); assert.equal(ctx.before["PRON|ou|Person=2<$"], "ou");
  const rows = s(true).map((t) => ({ ...t, deps: "_", misc: "_" }));
  assert.equal(realizeRecord(toEot({ tokens: rows, lines: [], comments: [], multi: [], empty: [], sentId: "t", text: "x." }, {}), { forms: f, params: measureOrder(made), pairs: measurePairs(made), context: ctx }), "Ou wè sa.");
});
