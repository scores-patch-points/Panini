// clause-respects.test.mjs — what a clause commits to, from rows as the log keeps them (Stanza GUM parses, trimmed to what is read)
import { test } from "node:test";
import assert from "node:assert/strict";
import { clauseRespects, rowsOfRecord } from "../adapters/text/clause-respects.js";
import { closedWords, denies, denyingRows, landsElsewhere } from "../adapters/text/negators.mjs";
const rec = (rows) => ({ language: "eng", surface: { lines: rows.map((r, i) => { const [form, lemma, upos, feats, head, rel] = r.split(" "); return [i + 1, form, lemma, upos, "_", feats, head, rel, "_", "_"].join("\t"); }), keyOfId: Object.fromEntries(rows.map((_, i) => [i + 1, `n${i + 1}`])) } });
const read = (rows, pred, roles = {}) => clauseRespects({ meaning: { arcs: [{ from: null, to: `n${pred}` }, ...Object.entries(roles).map(([p, id]) => ({ from: `n${pred}`, to: `n${id}`, panini: p }))] } }, rec(rows));
const IND = "Mood=Ind|VerbForm=Fin", R = { "kartṛ": 1, karman: 3 };

test("stated, unrealised, asked; one and many", () => {
  assert.deepEqual(read([`Omar Omar PROPN Number=Sing 2 nsubj`, `ate eat VERB ${IND} 0 root`, `figs fig NOUN Number=Plur 2 obj`], 2, R), { force: "stated", frame: "open", many: { "kartṛ": "one", karman: "many" }, carriers: [], ranges: {} });
  assert.equal(read([`Omar Omar PROPN Number=Sing 3 nsubj`, `may may AUX VerbForm=Fin 3 aux`, `eat eat VERB VerbForm=Inf 0 root`], 3).force, "unrealised");
  assert.equal(read([`Did do AUX ${IND} 3 aux`, `Omar Omar PROPN Number=Sing 3 nsubj`, `eat eat VERB VerbForm=Inf 0 root`, `? ? PUNCT _ 3 punct`], 3).force, "asked");
  assert.equal(read([`eating eat VERB VerbForm=Ger 0 root`], 1).force, null, "no mark, no guess");
  assert.equal(read([`Omar Omar PROPN Number=Sing 4 nsubj`, `and and CCONJ _ 3 cc`, `Ada Ada PROPN Number=Sing 1 conj`, `ate eat VERB ${IND} 0 root`], 4, { "kartṛ": 1 }).many["kartṛ"], "many");
});
test("framed: under any verb as a clausal complement, in quotation marks, or with a reporting verb beside it; the teller is the carrier", () => {
  const told = [`Ada Ada PROPN Number=Sing 2 nsubj`, `announced announce VERB ${IND} 0 root`, `Omar Omar PROPN Number=Sing 4 nsubj`, `ate eat VERB ${IND} 2 ccomp`];
  assert.equal(read(told, 4).frame, "framed"); assert.equal(read(told, 2).frame, "open");
  assert.equal(read([`" " PUNCT _ 3 punct`, `Omar Omar PROPN Number=Sing 3 nsubj`, `ate eat VERB ${IND} 0 root`, `" " PUNCT _ 3 punct`], 3).frame, "framed");
  const beside = read([`Omar Omar PROPN Number=Sing 4 nsubj`, `Ada Ada PROPN Number=Sing 3 nsubj`, `said say VERB ${IND} 4 parataxis`, `ate eat VERB ${IND} 0 root`], 4); assert.equal(beside.frame, "framed"); assert.deepEqual(beside.carriers, ["n3"]);
});
// a small dictionary and codec in the shape of the real ones (Wiktionary's own definitions)
const GLOSS = { none: ["pron", "Not any of a given number or group."], "no one": ["pron", "not one person; nobody."], one: ["pron", "One thing (among a group of others)."], someone: ["pron", "One or some person of unspecified or indefinite identity."], "no longer": ["adv", "no more."], some: ["det", "An unspecified quantity of."] };
const lexicon = { want() {}, get: (w) => (GLOSS[w] ? [{ w, pos: GLOSS[w][0], senses: [{ gloss: GLOSS[w][1] }] }] : []) }, codec = { negatorMark: (f, u) => ({ "not|PART": "Polarity=Neg", "no|DET": "PronType=Neg", "never|ADV": "PronType=Neg", "no|ADV": "PronType=Neg" })[`${String(f).toLowerCase()}|${u}`] ?? null };
const words = closedWords({ codec, lexicon }), rowsOf = (rows) => rowsOfRecord(rec(rows)), marked = (rows) => denyingRows(rowsOf(rows), { codec, words, helped: true }).filter(denies).map((r) => r.form);
test("a negative or indefinite word in a role is a range, not a being", () => {
  const one = (rows, pred, role) => clauseRespects({ meaning: { arcs: [{ from: null, to: `n${pred}` }, { from: `n${pred}`, to: `n${role}`, panini: "kartṛ" }] } }, rec(rows), words).ranges["kartṛ"];
  assert.deepEqual(one([`None none NOUN PronType=Neg 4 nsubj`, `of of ADP _ 3 case`, `players player NOUN Number=Plur 1 nmod`, `ate eat VERB ${IND} 0 root`], 4, 1), { none: true, of: "player" });
  assert.deepEqual(one([`Three three NUM _ 4 nsubj`, `of of ADP _ 3 case`, `players player NOUN Number=Plur 1 nmod`, `ate eat VERB ${IND} 0 root`], 4, 1), { none: false, of: "player" });
  assert.deepEqual(one([`Someone someone PRON Number=Sing|PronType=Ind 2 nsubj`, `ate eat VERB ${IND} 0 root`], 2, 1), { none: false, of: "person" });
  assert.deepEqual(one([`No no DET PronType=Neg 2 det`, `one one PRON Number=Sing|PronType=Neg 3 nsubj`, `ate eat VERB ${IND} 0 root`], 3, 2), { none: true, of: "person" });
  assert.deepEqual(one([`No no DET PronType=Neg 2 det`, `doctor doctor NOUN Number=Sing 3 nsubj`, `ate eat VERB ${IND} 0 root`], 3, 2), { none: true, of: "doctor" });
  assert.deepEqual(one([`Someone someone PRON PronType=Ind 4 nsubj`, `inside inside ADP _ 3 case`, `wreck wreck NOUN Number=Sing 1 nmod`, `ate eat VERB ${IND} 0 root`], 4, 1), { none: false, of: "person" }, "not one of the wreck");
  assert.equal(one([`None none NOUN PronType=Neg 2 nsubj`, `ate eat VERB ${IND} 0 root`], 2, 1).of, null, "of what is not said");
});
test("which words deny comes from the codec, then the dictionary; where it lands comes from the grammar", () => {
  assert.deepEqual(marked([`Omar Omar PROPN _ 3 nsubj`, `never never ADV _ 3 advmod`, `ate eat VERB ${IND} 0 root`]), ["never"]);
  assert.deepEqual(marked([`None none NOUN Number=Sing 4 nsubj`, `of of ADP _ 3 case`, `them they PRON _ 1 nmod`, `ate eat VERB ${IND} 0 root`]), ["None"]);
  assert.deepEqual(marked([`Omar Omar PROPN _ 4 nsubj`, `not not PART Polarity=Neg 4 advmod`, `only only ADV _ 4 advmod`, `ate eat VERB ${IND} 0 root`]), [], "not only ate");
  assert.deepEqual(marked([`Not not PART Polarity=Neg 4 advmod`, `one one NUM _ 3 nummod`, `man man NOUN Number=Sing 4 nsubj`, `ate eat VERB ${IND} 0 root`]), ["Not"], "not one man ate: hung on the verb, before its subject");
  assert.deepEqual(marked([`Omar Omar PROPN _ 4 nsubj`, `did do AUX ${IND} 4 aux`, `not not PART Polarity=Neg 4 advmod`, `eat eat VERB VerbForm=Inf 0 root`]), ["not"]);
  assert.deepEqual(marked([`Nobody nobody PRON PronType=Neg 4 nsubj`, `but but CCONJ _ 4 cc`, `Omar Omar PROPN _ 4 nsubj`, `ate eat VERB ${IND} 0 root`]), [], "an exception");
  assert.deepEqual(marked([`Nobody nobody PRON PronType=Neg 4 nsubj`, `and and CCONJ _ 3 cc`, `nothing nothing PRON PronType=Neg 1 conj`, `moved move VERB ${IND} 0 root`]), ["Nobody", "nothing"]);
  assert.ok(marked([`Omar Omar PROPN _ 4 nsubj`, `no no ADV _ 3 advmod`, `longer longer ADV _ 4 advmod`, `eats eat VERB ${IND} 0 root`]).includes("longer"));
  const fronted = (a, b) => [`At at ADP _ 3 case`, `no no DET PronType=Neg 3 det`, `time time NOUN Number=Sing 6 obl`, a, b, `eat eat VERB VerbForm=Inf 0 root`];
  assert.ok(marked(fronted(`did do AUX ${IND} 6 aux`, `Omar Omar PROPN _ 6 nsubj`)).includes("time")); assert.ok(!marked(fronted(`Omar Omar PROPN _ 6 nsubj`, `did do AUX ${IND} 6 aux`)).includes("time"), "no turning round, no denial");
  assert.ok(marked([`Not not PART Polarity=Neg 2 advmod`, `one one NUM _ 3 nummod`, `man man NOUN Number=Sing 4 nsubj`, `ate eat VERB ${IND} 0 root`]).includes("man"));
});
test("a relative clause is not offered", () => { assert.equal(read([`man man NOUN Number=Sing 0 root`, `who who PRON PronType=Rel 3 nsubj`, `ate eat VERB ${IND} 1 acl:relcl`], 3), null); });

test("all: true offers a relative or `if` clause, keeps the number, and does not call a bound indicative stated", () => {
  const rows = [[1, "If", "if", "SCONJ", "", 3, "mark"], [2, "dogs", "dog", "NOUN", "Number=Plur", 3, "nsubj"], [3, "bark", "bark", "VERB", "Mood=Ind|VerbForm=Fin", 5, "advcl"], [4, "I", "I", "PRON", "Number=Sing", 5, "nsubj"], [5, "wake", "wake", "VERB", "Mood=Ind|VerbForm=Fin", 0, "root"]];
  const record = { language: "eng", surface: { lines: rows.map(([i, f, l, u, m, h, d]) => [i, f, l, u, "_", m || "_", h, d, "_", "_"].join("\t")), keyOfId: Object.fromEntries(rows.map((r) => [r[0], `n${r[0]}`])) } };
  const clause = { meaning: { arcs: [{ from: null, to: "n3" }, { from: "n3", to: "n2", panini: "kartṛ" }] } };
  assert.equal(clauseRespects(clause, record), null);
  const r = clauseRespects(clause, record, { all: true });
  assert.equal(r.force, null); assert.equal(r.frame, "open"); assert.equal(r.many["kartṛ"], "many");
});
test("an adverb denies by its definition where it hangs on what the clause says; narrowing, comparing and \"had hardly ... when\" do not (reading/defined-adverbs)", () => {
  const G = { hardly: ["adv", "Barely, only just, almost not."], else: ["adv", "Otherwise, if not."], almost: ["adv", "Very close to, but not quite."], "no longer": ["adv", "no more."], "not even": ["adv", "a more emphatic negation"], than: ["conj", "Used in comparisons, to introduce the basis of comparison."], "no doubt": ["adv", "without a doubt; surely."] };
  const w = closedWords({ codec, lexicon: { get: (x) => (G[x] ? [{ w: x, pos: G[x][0], senses: [{ gloss: G[x][1] }] }] : []) } }), m = (rows) => denyingRows(rowsOf(rows), { codec, words: w, helped: true }).filter(denies).map((r) => r.form), he = `He he PRON _ 3 nsubj`;
  assert.deepEqual(m([he, `hardly hardly ADV _ 3 advmod`, `eats eat VERB ${IND} 0 root`]), ["hardly"]); assert.deepEqual(m([he, `else else ADV _ 3 advmod`, `eats eat VERB ${IND} 0 root`]), []);
  assert.deepEqual(m([`He he PRON _ 4 nsubj`, `no no DET PronType=Neg 3 advmod`, `longer longer ADV _ 4 advmod`, `eats eat VERB ${IND} 0 root`]), ["longer"]);
  assert.deepEqual(m([`It it PRON _ 7 nsubj`, `is be AUX _ 7 cop`, `no no DET PronType=Neg 4 advmod`, `longer longer ADV _ 7 advmod`, `than than ADP _ 7 case`, `a a DET _ 7 det`, `metre metre NOUN _ 0 root`]), []);
  assert.deepEqual(m([he, `hardly hardly ADV _ 3 advmod`, `slept sleep VERB ${IND} 0 root`, `when when ADV _ 6 advmod`, `it it PRON _ 6 nsubj`, `rained rain VERB ${IND} 3 advcl`]), []);
  assert.deepEqual(m([`a a DET _ 4 det`, `hardly hardly ADV _ 3 advmod`, `used use VERB VerbForm=Part 4 amod`, `car car NOUN _ 5 nsubj`, `stands stand VERB ${IND} 0 root`]), []);
  const with_ = (x) => [`Not not PART Polarity=Neg 4 advmod`, `${x} ${x} ADV _ 4 advmod`, `Ada Ada PROPN _ 4 nsubj`, `sang sing VERB ${IND} 0 root`]; assert.deepEqual(m(with_("only")), []); assert.deepEqual(m(with_("even")), ["Not"]);
  assert.deepEqual(m([`No no DET PronType=Neg 2 det`, `doubt doubt NOUN _ 0 root`, `he he PRON _ 4 nsubj`, `signed sign VERB ${IND} 2 acl:relcl`]), []); assert.deepEqual(m([`No no DET PronType=Neg 2 det`, `doubt doubt NOUN _ 3 nsubj`, `remained remain VERB ${IND} 0 root`]), ["No"]);
});
test("in another language, what English says of the word its dictionary gives: \"kaum\" denies, \"niet alleen Piet\" narrows, \"nicht einmal Peter\" denies", () => {
  const E = { almost: "Very close to, but not quite.", hardly: "Barely, only just, almost not.", "not even": "a more emphatic negation" }, dict = (G) => ({ get: (x) => (G[x] ? [{ w: x, pos: "adv", senses: [{ gloss: G[x] }] }] : []) });
  const lands = landsElsewhere({ lexicon: dict({ kaum: "barely, hardly", "nicht einmal": "not even", selten: "seldom; rarely" }), words: closedWords({ codec, lexicon: dict(E) }) }), m = (rows) => lands(rowsOf(rows)).filter(denies).map((r) => r.form);
  const he = (x) => [`Er er PRON _ 2 nsubj`, `schläft schlafen VERB ${IND} 0 root`, `${x} ${x} ADV _ 2 advmod`]; assert.deepEqual(m(he("kaum")), ["kaum"]); assert.deepEqual(m(he("selten")), []);
  assert.deepEqual(m([...he("kaum"), `regnet regnen VERB ${IND} 2 advcl`]), []); assert.deepEqual(m([`kaum kaum ADV _ 2 advmod`, `sichtbares sichtbar ADJ _ 3 amod`, `Zeichen Zeichen NOUN _ 4 nsubj`, `steht stehen VERB ${IND} 0 root`]), []);
  const first = (a, b) => [`${a} ${a} ADV Polarity=Neg 4 advmod`, `${b} ${b} ADV _ 3 advmod`, `Piet Piet PROPN _ 4 nsubj`, `kwam komen VERB ${IND} 0 root`]; assert.deepEqual(m(first("niet", "alleen")), []); assert.deepEqual(m(first("nicht", "einmal")), ["nicht"]);
  assert.deepEqual(m([`Piet Piet PROPN _ 2 nsubj`, `kwam komen VERB ${IND} 0 root`, `niet niet ADV Polarity=Neg 2 advmod`, `alleen alleen ADV _ 2 advmod`]), ["niet"]);
});
