// a pronoun is an alias on loan; what someone goes by is only what the text pointed at them with
import { readFileSync } from "node:fs"; import test from "node:test"; import assert from "node:assert/strict"; import { kindOf } from "../adapters/text/whom.js"; import { unmetPronouns, unmetAt, asSomeoneElse } from "../adapters/text/word-sorts.js";
const P = (feats, x = {}) => ({ upos: "PRON", feats, ...x });
test("kinds are read off the word, and I and you have none", () => { assert.equal(kindOf(P("Gender=Fem|Number=Sing|Person=3")), "Fem"); assert.equal(kindOf(P("Number=Plur|Person=3")), "they"); assert.equal(kindOf(P("Number=Sing|Person=1")), null); assert.equal(kindOf(P("Gender=Neut|Number=Sing|Person=3")), null); });
test("a pronoun the trees never met is someone else, of its own kind", () => {
  const model = { lexicon: { form: { "he|PRON": 1, "i|PRON": 1 } } }, dict = { xe: [{ kind: "lemma", pos: ["pron"] }], he: [{ kind: "lemma", pos: ["pron"] }], doe: [{ kind: "lemma", pos: ["noun"] }], ya: [{ kind: "form-of", pos: ["pron"] }] }, u = unmetPronouns(model, { get: (w) => dict[w] ?? null });
  assert.deepEqual(["xe", "Xe", "he", "doe", "ya"].map(u), [true, true, false, false, false]);
  const r = asSomeoneElse({ form: "xyr", upos: "NOUN", feats: "Number=Sing", deprel: "det" }); assert.equal(r.deprel, "nmod:poss"); assert.equal(kindOf(r), "unmet");
});
test("a noun with an article is no pronoun, and a determiner is left alone", () => { const u = () => true; assert.deepEqual([...unmetAt(["a", "tone"], ["DET", "NOUN"], u)], []); assert.deepEqual([...unmetAt(["told", "zir"], ["VERB", "NOUN"], u)], [0, 1]); assert.deepEqual([...unmetAt(["наш"], ["DET"], u)], []); });
import { whomOf } from "../adapters/text/whom.js";
const entryOf = (S) => { let at = 0; const eot = [], texts = []; S.forEach((R, order) => { const t = R.map((r) => r[0]).join(" "); eot.push({ order, offset: at, surface: { text: t, lines: R.map(([form, upos, feats, head, rel, misc], i) => [i + 1, form, form.toLowerCase(), upos, "_", feats, head, rel, "_", misc ?? "_"].join("\t")) } }); texts.push(t); at += t.length + 1; }); return [{ eot }, texts.join(" ")]; };
const ALEX = [["Alex", "PROPN", "Number=Sing", 2, "nsubj"], ["laughed", "VERB", "_", 0, "root"]], left = (w, feats, misc) => [[w, "PRON", feats, 2, "nsubj", misc], ["left", "VERB", "_", 0, "root"]], HE = "Gender=Masc|Number=Sing|Person=3|PronType=Prs", XE = "Person=3|PronType=Prs";
test("a read's own sentences: every possible one with its belief, and what each goes by is what the text said", () => {
  const { words, beings } = whomOf(...entryOf([ALEX, left("Xe", XE, "Unmet=Yes")]), { language: "en" }); assert.equal(words.length, 1); assert.deepEqual([words[0].kind, words[0].possible[0].id, words[0].possible[0].word], ["unmet", "at:0", "Alex"]);
  assert.deepEqual(Object.keys(beings.find((b) => b.word === "Alex").goesBy), ["unmet"]);
});
test("a pronoun used before never forbids another", () => { const { words, beings } = whomOf(...entryOf([ALEX, left("He", HE), ALEX, left("They", "Number=Plur|Person=3|PronType=Prs")]), { language: "en" }); assert.equal(words[1].kind, "they"); assert.equal(words[1].possible[0].word, "Alex"); assert.equal(Object.keys(beings[0].goesBy).length, 2); });
test("off is a typed gap", () => { process.env.PANINI_WHOM = "off"; try { assert.equal(whomOf({ eot: [] }, "").gap, "whom_off"); } finally { delete process.env.PANINI_WHOM; } });
test("what it learned from is said, noncommercial and all", () => { const t = JSON.parse(readFileSync(new URL("../../tables/whom.json", import.meta.url), "utf8")); assert.equal(t.noncommercial, true); assert.ok(t.learnedFrom.sets["CC BY-NC-SA 4.0"].includes("en_gum")); });
test("every weight in the table is named as the reader names its marks (a mark renamed in the code alone loses its weight silently)", () => {
  const src = readFileSync(new URL("../adapters/text/whom.js", import.meta.url), "utf8"), T = JSON.parse(readFileSync(new URL("../../tables/whom.json", import.meta.url), "utf8"));
  const lost = T.weights.names.filter((n) => !n.startsWith("lean ") && !src.includes(`"${n}"`) && !src.includes(`${n}:`)); assert.deepEqual(lost, [], "weights the reader never asks for");
  const marks = new Set(T.lessons.beings.flatMap((b) => b[1])), voices = readFileSync(new URL("../adapters/text/voices.js", import.meta.url), "utf8");
  for (const m of ["other part of one doing", "not one doing"]) { assert.ok(marks.has(m), m); assert.ok(voices.includes(`"${m}"`), m); }
});

// ratchet (team who, round 1): someone the text has not named is always among those a word may be on, and a noun the lessons never met takes its kind from its own definition
test("a lone thing in reach is not said to be the one meant; someone unnamed keeps a share", async () => {
  const { whoIsMeant, whomTable } = await import("../adapters/text/whom.js"), T = whomTable(), lessons = (extra = {}) => ({ ...T.lessons, ...extra, clauses: { lesson: T.lessons.clauses.lesson, verbs: new Map(Object.entries(T.lessons.clauses.verbs.en)) } });
  const row = (id, form, upos, head, deprel, feats = "_") => ({ id, form, lemma: form.toLowerCase(), upos, head, deprel, feats });
  const S = [[row(1, "The", "DET", 2, "det"), row(2, "zzgrove", "NOUN", 3, "nsubj", "Number=Sing"), row(3, "lay", "VERB", 0, "root"), row(4, "past", "ADP", 6, "case"), row(5, "his", "PRON", 6, "nmod:poss", "Gender=Masc|Number=Sing|Person=3|Poss=Yes|PronType=Prs"), row(6, "field", "NOUN", 3, "obl", "Number=Sing"), row(7, ".", "PUNCT", 3, "punct")]];
  const a = whoIsMeant(S, { lessons: lessons(), weights: T.weights }).words[0]; assert.ok(a.unnamed > 0 && a.unnamed < 1); assert.ok(Math.abs(a.possible.reduce((s, p) => s + p.belief, 0) + a.unnamed - 1) < 1e-9);
  const b = whoIsMeant(S, { lessons: lessons({ leanByDefinition: { zzgrove: "0" } }), weights: T.weights }).words[0]; assert.equal(b.say, null); assert.ok(b.unnamed > a.unnamed, "a thing by its definition gives way to someone unnamed");
});

// A word with nobody before it: all belief is on someone unnamed, a number. It was NaN (minus infinity less itself), and the log refuses an entry holding one, so the whole turn was refused (2026-12-26).
test("a word nobody stands before is wholly on someone unnamed, with the table's weights and without", async () => {
  const { whoIsMeant, whomTable } = await import("../adapters/text/whom.js"), T = whomTable(), lessons = { ...T.lessons, clauses: { lesson: T.lessons.clauses.lesson, verbs: new Map(Object.entries(T.lessons.clauses.verbs.en)) } };
  for (const weights of [T.weights, null]) { const { words } = whomOf(...entryOf([left("He", HE)]), { language: "en", table: { ...T, weights } }); assert.deepEqual([words.length, words[0].possible, words[0].unnamed, words[0].say], [1, [], 1, null]); assert.equal(whoIsMeant([[{ id: "1", form: "He", lemma: "he", upos: "PRON", feats: HE, head: "2", deprel: "nsubj" }, { id: "2", form: "left", lemma: "leave", upos: "VERB", feats: "_", head: "0", deprel: "root" }]], { lessons, weights }).words[0].unnamed, 1); }
});
