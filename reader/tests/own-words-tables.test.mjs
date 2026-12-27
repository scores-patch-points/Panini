// own-words-tables.test.mjs: THE REST OF THE TABLES ASKED BY A WORD (2026-12-27, after own-words.test.mjs). Each asks with a word that every JavaScript object inherits and holds the answer to what a word
// never met gets. Where a table is filled by a word, "__proto__" must stay a word of its own. No priors are needed: every table here is handed in.
import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import zlib from "node:zlib";
process.env.KHORA_NO_PHAROS_GATE = "1"; process.env.KHORA_ALLOW_DEGRADED = "1";
const home = fs.mkdtempSync(path.join(os.tmpdir(), "own-words-")); process.env.KHORA_PRIORS_DIR = home; process.on("exit", () => fs.rmSync(home, { recursive: true, force: true }));
fs.writeFileSync(path.join(home, "pos-eng.json"), JSON.stringify({ forms: { the: { DET: 9 }, was: { AUX: 9 } } }));
fs.writeFileSync(path.join(home, "ud-parser-zzz-x.json.gz"), zlib.gzipSync(JSON.stringify({ lexicon: { form: { "constructor|NOUN": "_\t_", "__proto__|VERB": "_\t_" } } })));
const load = (m) => import(`../${m}`), T = "adapters/text/", INHERITED = ["constructor", "__proto__", "toString", "valueOf", "hasOwnProperty"], UNMET = "qzvblorpabc"; // as long as "constructor", so offsets agree

test("the tokenizer cuts a word the codec's table of joined words does not hold", async () => {
  const { tokenizeSpaced } = await load(T + "ud-tokenizer.js");
  for (const w of INHERITED.filter((x) => x !== "__proto__")) assert.deepEqual(tokenizeSpaced(`The ${w} fell`, { mwt: {} }), ["The", w, "fell"], w);
  assert.ok(tokenizeSpaced("a __proto__ fell", { mwt: {} }).includes("fell"));
});
test("a question with no question word has none, whatever its words are", async () => {
  const { voidOfQuestion } = await load("organs/void-hunt.js");
  for (const w of INHERITED) assert.equal(voidOfQuestion([{ id: 1, form: w, lemma: w, upos: "NOUN", head: 2, deprel: "nsubj" }, { id: 2, form: "fell", lemma: "fall", upos: "VERB", head: 0, deprel: "root" }]).gap?.kind, "no_wh_word", w);
});
test("a form no prior attests has no class, is no affix host and no enclitic stem", async () => {
  const [{ nominalClass }, { makeEar, affixPeel }, { classAt }, { peelProclitics }] = await Promise.all([load(T + "greek-seam.js"), load(T + "ear.js"), load(T + "heard-nominals.js"), load("organs/heard-surfaces.js")]);
  const posPrior = { forms: {} }, peel = makeEar({ posPrior, enclitics: ["x"] }).peel, suffix = { suffixes: [{ affix: "s", marked: true, hosts: ["NOUN"] }], posPrior };
  for (const w of INHERITED) {
    assert.equal(nominalClass(w, posPrior), null, w);
    assert.equal(peel(`${w}x`), `${w}x`, w);
    assert.equal(affixPeel(`${w}s`, suffix)?.head ?? null, null, w); assert.equal(affixPeel(`${w}s`, suffix)?.tail, affixPeel(`${UNMET}s`, suffix)?.tail, w);
    for (const u of [w, `${w}'s`, `${w}n't`]) assert.deepEqual(classAt(u, null, null, { posPrior }), classAt(u.replace(w, UNMET), null, null, { posPrior }), u);
    assert.equal(peelProclitics(`w${w}`, new Set(["w"]), posPrior), null, w);
  }
});
test("no number word, entity, alias or month count is inherited", async () => {
  const [{ parseWordNumber }, { decodeEntities }, { referentIdentity }, { periodsIn }] = await Promise.all([load("organs/grounding.js"), load("organs/web.js"), load(T + "surfaces.js"), load(T + "figure-period.en.js")]);
  const months = new Map([["june", 6]]), period = (w) => periodsIn(`three and ${w} months ended June 30, 2020`, months).map(({ text, ...p }) => p);
  for (const w of INHERITED) {
    for (const words of [[w], [w, w], ["hundred", w], ["twenty", w]]) assert.equal(parseWordNumber(words), null, words.join(" "));
    assert.equal(decodeEntities(`&${w.replace(/_/g, "")}; &amp;`), `&${w.replace(/_/g, "")}; &`, w);
    assert.equal(referentIdentity(w, { aliases: {} }), referentIdentity(w), w);
  }
  assert.deepEqual(period("constructor"), period(UNMET));
});
test("a name table says nothing of a word it does not hold", async () => {
  const [{ priorGenderFromNames }, { nonPersonalFromNames }, { makeNameGenderPrior }] = await Promise.all([load(T + "name-gender.js"), load(T + "name-prior.js"), load(T + "gender-of-words.js")]);
  const prior = makeNameGenderPrior({ dictionary: { titles: { mrs: "f" }, words: {} } });
  for (const w of INHERITED.filter((x) => x !== "__proto__")) {
    const text = `${w} Ann`, cast = [{ ref: "a", mentionSpans: [[0, text.length]] }];
    assert.deepEqual([...priorGenderFromNames({ text, cast, table: { words: { ann: [0, 2] } } })], [["a", "f"]], w);
    assert.deepEqual([...nonPersonalFromNames({ text, cast, prior: { words: { ann: [0, 2] } } })], ["a"], w);
  }
  for (const w of INHERITED) assert.equal(prior.explain([w, "Smith"]).source, null, w);
});
test("a doing never met, a word the ledger does not hold, and a marker counted by name", async () => {
  const [{ owed }, { makeHyperlexicon }, { karakaCoverage }] = await Promise.all([load(T + "owed.mjs"), load("organs/lexicon.js"), load(T + "karaka-total.mjs")]);
  const table = { slots: ["kartṛ"], unseen: [0.5], all: {}, languages: { eng: { slot: {}, coarse: {}, form: {}, doing: {} } } };
  const lex = makeHyperlexicon({ ask: async () => ({ answers: [{ words: {} }] }) });
  for (const w of INHERITED) {
    assert.deepEqual(owed(table, "eng", { word: w, form: "f", coarse: "c" }), owed(table, "eng", { word: UNMET, form: "f", coarse: "c" }), w);
    assert.equal((await lex.context([w])).get(w), null, w);
    const { unlisted } = karakaCoverage([[{ karakaVia: `marker_unlisted:${w}` }, { karakaVia: `marker_unlisted:${w}` }]]);
    assert.deepEqual(Object.entries(unlisted), [[w, 2]], w);
  }
});
test("coverage counts only forms the prior holds", async () => {
  const { detectLanguageByAttestation } = await load("the-fold/language-grammar.js");
  assert.equal(detectLanguageByAttestation("the the the").language, "eng", "the prior handed in is the one asked");
  for (const w of INHERITED) assert.equal(detectLanguageByAttestation(`${w} ${w} qzv`).language, null, w);
});
test("a table filled by words keeps each of them, \"__proto__\" too", async () => {
  const [{ posFromCodec }, { dictionaryWords }, { proformsOfParse }, { withSandhiVariants }, { sensesFor }] = await Promise.all([load("the-fold/prior-source.mjs"), load(T + "dictionary-words.js"), load(T + "gender-from-corpus.js"), load(T + "sanskrit-sandhi.js"), import("../../chain/saying-read.mjs")]);
  const own = (o, k) => (Object.hasOwn(o, k) ? o[k] : undefined);
  const { forms } = posFromCodec("zzz");
  assert.deepEqual(own(forms, "constructor"), { NOUN: 1 }); assert.deepEqual(own(forms, "__proto__"), { VERB: 1 }); assert.equal(Object.hasOwn(Object, "NOUN"), false, "nothing was written on Object itself");
  const d = await dictionaryWords("the __proto__ fell", { want: async () => {}, get: (f) => (f === "__proto__" ? [{ pos: ["noun"] }] : []), }, { posPrior: { forms: {} } });
  assert.deepEqual(own(d.posPrior.forms, "__proto__"), { NOUN: 1 }); assert.deepEqual(own(d.posPrior.fromDictionary, "__proto__"), { NOUN: 1 });
  const p = proformsOfParse([{ rows: [{ id: 1, head: 2, deprel: "nsubj", upos: "PROPN", form: "__proto__" }, { id: 2, head: 0, deprel: "root", upos: "VERB", form: "saw" }, { id: 3, head: 2, deprel: "obj", upos: "PRON", form: "herself", feats: "Gender=Fem|Number=Sing|Person=3|Reflex=Yes" }] }]);
  assert.equal(own(p, "__proto__")?.reflexive, 1);
  assert.deepEqual(own(withSandhiVariants({ forms: { "constructoḥ": { NOUN: 1 } } }).forms, "constructor"), { NOUN: 1 });
  const senses = sensesFor(["built", "__proto__"], (w) => (w === "built" ? [{ of: ["constructor"] }] : [{ of: [], pos: w }]));
  for (const w of ["built", "constructor", "__proto__"]) assert.ok(Array.isArray(own(senses, w)), w);
});
