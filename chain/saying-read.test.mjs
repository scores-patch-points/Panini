// The reader's step on the log for a saying, the part that answers asks: what Penelope needs of the reader's kernel is planted by hand as she writes it, and the reader
// answers each with an entry of its own that rests on the ask. Rows become the record toEot gives; with no grammar file in reach a sentence is not written and the answer
// says so; an ask it cannot answer is answered with a refusal; a second fold adds nothing. The read stage needs the whole front door (the dictionary, the priors) and is
// measured where an instance runs, not here. Needs PHAROS_LIB (the log library); skipped without it.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { toEot } from "../reader/kernel/eot-rich.js";
const P = process.env.PHAROS_LIB ? await import(process.env.PHAROS_LIB) : null, needs = { skip: P ? false : "PHAROS_LIB was not given" };
const { answerAsks, KINDS } = P ? await import("./saying-read.mjs") : {};
const rows = [{ id: 1, form: "dogs", lemma: "dog", upos: "NOUN", xpos: "_", feats: "Number=Plur", head: 2, deprel: "nsubj", deps: "_", misc: "_" }, { id: 2, form: "sleep", lemma: "sleep", upos: "VERB", xpos: "_", feats: "Mood=Ind|VerbForm=Fin", head: 0, deprel: "root", deps: "_", misc: "_" }];
const doc = () => ({ tokens: rows.map((r) => ({ ...r })), lines: rows.map((t) => [t.id, t.form, t.lemma, t.upos, t.xpos, t.feats, t.head, t.deprel, t.deps, t.misc].join("\t")), comments: [], multi: [], empty: [], sentId: null, text: "dogs sleep" });

test("every ask on the log is answered once, by an entry that rests on it; what cannot be answered is refused in words", needs, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "panini-saying-")), A = P.open("khora", { dir, writer: "penelope" }), saying = "a-saying", was = process.env.KHORA_PRIORS_DIR;
  for (const k of ["penelope.to_record", "penelope.to_say", "penelope.to_agree"]) P.weave(A, { cell: "DEF·Figure", kind: "kind", addr: `kind:${k}`, body: { name: k, cell: "DEF·Ground" } });
  const ask = (kind, body) => P.weave(A, { cell: "DEF·Ground", kind, addr: `ask:${kind}:${Object.keys(body).join("")}:${body.language}`, body: { saying, ...body } }).id;
  const toRecord = ask("penelope.to_record", { doc: doc(), language: "eng" }), toSay = ask("penelope.to_say", { record: JSON.parse(JSON.stringify(toEot(doc(), { language: "eng" }))), language: "zz-no-such-language" }), toAgree = ask("penelope.to_agree", { rows, subject: 1, language: "zz-no-such-language" }), bad = ask("penelope.to_record", { doc: null, language: "x" });
  assert.equal(answerAsks({ P, dir, saying }), 4); const all = () => P.entries(P.open("khora", { dir, writer: "look" })), by = (id) => all().find((e) => e.body?.ask === id);
  assert.deepEqual([by(toRecord).kind, by(toRecord).by, by(toRecord).of, by(toRecord).cell], ["panini.record", "panini", [toRecord], KINDS["panini.record"]]);
  assert.equal(P.canonical(by(toRecord).body.record), P.canonical(JSON.parse(JSON.stringify(toEot(doc(), { language: "eng" })))), "the record is the one the reader's own toEot gives for those rows");
  assert.deepEqual([by(toSay).kind, by(toSay).body.text, by(toSay).body.gaps[0].gap], ["panini.words", null, "no_grammar"], "no grammar file for the language: nothing is written, and the gap says so");
  assert.deepEqual([by(toAgree).kind, by(toAgree).body.refused], ["panini.agreed", "no_constructions"]); assert.ok(typeof by(bad).body.refused === "string" && by(bad).body.refused.length, "an ask it cannot answer is refused in words");
  const n = all().length; assert.equal(answerAsks({ P, dir, saying }), 0); assert.equal(all().length, n, "nothing is answered twice"); assert.equal(answerAsks({ P, dir, saying: "another saying" }), 0);
  if (was === undefined) delete process.env.KHORA_PRIORS_DIR; fs.rmSync(dir, { recursive: true, force: true });
});

test("the word for a move of talk is asked for by the log and answered on it; a language with no table is a gap, not a refusal", needs, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "panini-word-")), A = P.open("khora", { dir, writer: "penelope" }), kind = "penelope.to_word_for"; P.weave(A, { cell: "DEF·Figure", kind: "kind", addr: `kind:${kind}`, body: { name: kind, cell: "DEF·Ground" } });
  const ask = (language, said) => P.weave(A, { cell: "DEF·Ground", kind, addr: `ask:${language}`, body: { saying: "s", language, said } }).id, one = ask("spa", "Gracias."), none = ask("zz", "x"); assert.equal(answerAsks({ P, dir, saying: "s" }), 2);
  const by = (id) => P.entries(P.open("khora", { dir, writer: "look" })).find((e) => e.body?.ask === id); assert.deepEqual([by(one).kind, by(one).body.hears.is, by(none).body.gap], ["panini.word_for", "thanks", "no_reply_words"]); assert.equal(answerAsks({ P, dir, saying: "s" }), 0); fs.rmSync(dir, { recursive: true, force: true });
});
test("what janus asks of the dictionary is answered with every word asked and the base forms its senses name; with no pack it is refused in words", needs, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "panini-senses-")), J = P.open("khora", { dir, writer: "janus" }), pack = process.env.WIKTIONARY_PACK; P.weave(J, { cell: "DEF·Figure", kind: "kind", addr: "kind:janus.to_sense", body: { name: "janus.to_sense", cell: "DEF·Ground" } });
  const ask = (n, words) => P.weave(J, { cell: "DEF·Ground", kind: "janus.to_sense", addr: `to_sense:${n}`, body: { saying: `s${n}`, record: null, language: "eng", words } }).id, by = (id) => P.entries(P.open("khora", { dir, writer: "look" })).find((e) => e.body?.ask === id);
  delete process.env.WIKTIONARY_PACK; const none = ask(0, ["whined"]); answerAsks({ P, dir }); assert.deepEqual([by(none).kind, by(none).by], ["panini.senses", "panini"]); assert.match(by(none).body.refused, /dictionary did not open/);
  if (pack) { process.env.WIKTIONARY_PACK = pack; const id = ask(1, ["whined", "zzqqxv"]); answerAsks({ P, dir }); const got = JSON.parse(P.getBlob(J, by(id).body.senses).toString("utf8")); assert.ok(got.whined.some((s) => s.of.includes("whine")) && got.whine.length, "the base form's senses come with it"); assert.deepEqual(got.zzqqxv, [], "a word the dictionary does not have");
    const es = P.weave(J, { cell: "DEF·Ground", kind: "janus.to_sense", addr: "to_sense:es", body: { saying: "es", record: null, language: "spa", words: ["hora"] } }).id; answerAsks({ P, dir }); assert.ok(JSON.parse(P.getBlob(J, by(es).body.senses).toString("utf8")).hora.length, "a three-letter code whose two-letter one is not its first two letters is still looked up"); }
  fs.rmSync(dir, { recursive: true, force: true });
});

test("a pronoun's key is the one its word has in the sentence's own reading, the record the observation is made from", needs, async () => {
  const { keysOfTalk } = await import("./saying-read.mjs"), line = (id, form) => `${id}\t${form}\t_\t_`;
  const record = { surface: { lines: [line(1, "she"), line(2, "saw"), line(3, "her")], keyOfId: { 1: "k-she", 2: "k-saw", 3: "k-her" } } };
  const got = keysOfTalk(record, "she saw her", 10, [{ at: [18], word: "her" }, { at: [2], word: "earlier" }]); // "her" stands at 10 + 8; a word of an earlier sentence is not this one's
  assert.deepEqual(got.map((x) => [x.key, x.word.word]), [["k-her", "her"]]);
});

test("a talk's last language stands for a saying too short to tell", async () => {
  const { talkLanguage } = await import("./saying-read.mjs"), e = (source, language) => ({ kind: "panini.language", body: { source, language } });
  assert.equal(talkLanguage([e("a", "fra"), e("b", "deu"), e("a", null)], "a"), "fra");
  assert.equal(talkLanguage([e("b", "deu")], "a"), null);
});

test("the rows are of what a saying was taken for, each sentence put where it was said; one not taken up, and the rest, stay as typed", async () => {
  const { meantBy } = await import("./saying-read.mjs"), b = (n, text, ...taken) => ({ n, text, taken: taken.length ? taken : [null] });
  assert.equal(meantBy("Who paintd the Mona Lisa?", [b(0, "Who paintd the Mona Lisa?", { text: "Who painted the Mona Lisa?" })]), "Who painted the Mona Lisa?");
  assert.equal(meantBy("Hi  there. wut is a tower", [b(1, "wut is a tower", { text: "what is a tower" }), b(0, "Hi there.")]), "Hi  there. what is a tower");
  assert.equal(meantBy("Is it so?", [b(0, "Is it so?")]), "Is it so?"); assert.equal(meantBy("Is it so?", []), "Is it so?");
});
test("one name the dictionary has for several languages is turned into one that is held: the talk's own, the only one, or the likeliest by its words", async () => {
  const { filedAs } = await import("./saying-read.mjs"), weigh = (L) => L.at(-1);
  assert.equal(await filedAs(["hrv", "srp"], { weigh }), "srp"); assert.equal(await filedAs(["hrv", "srp"], { thread: "hrv", weigh }), "hrv"); assert.equal(await filedAs(["hrv", "srp"], { thread: "eng", weigh }), "srp");
  assert.equal(await filedAs(["srp"], { weigh: () => assert.fail("nothing to weigh") }), "srp"); assert.equal(await filedAs([], { weigh }), null); assert.equal(await filedAs(undefined, { weigh }), null);
});
test("the dictionary overrules the words' weights only for a language they do not cover", async () => {
  const { settledLanguage } = await import("./saying-read.mjs"), covered = new Set(["eng", "deu"]), f = (listed, likely) => settledLanguage({ listed, likely, covered });
  assert.equal(f("eng", "deu"), "deu"); assert.equal(f("tat", "deu"), "tat"); assert.equal(f("eng", null), "eng"); assert.equal(f(null, "deu"), "deu"); assert.equal(f(null, null), null);
});

test("what was read gets its positions as an entry that rests on the reading and copies none of it", needs, async () => {
  const { positionsOntoLog } = await import("./saying-read.mjs"), dir = fs.mkdtempSync(path.join(os.tmpdir(), "panini-positions-")), h = P.open("khora", { dir, writer: "panini" });
  for (const k of ["panini.saying_read", "panini.positions"]) P.weave(h, { cell: "DEF·Figure", kind: "kind", addr: `kind:${k}`, body: { name: k, cell: KINDS[k] } });
  P.weave(h, { cell: "DEF·Figure", kind: "kind", addr: "kind:instance.saying", body: { name: "instance.saying", cell: "INS·Figure" } });
  const saying = P.weave(h, { cell: "INS·Figure", kind: "instance.saying", addr: "saying:s", body: { text: "dogs sleep", source: "a" } }).id;
  const read = P.weave(h, { cell: KINDS["panini.saying_read"], kind: "panini.saying_read", addr: `saying_read:${saying}`, of: [saying], body: { saying } }).id;
  const record = JSON.parse(JSON.stringify(toEot(doc(), { language: "eng" })));
  assert.equal(positionsOntoLog({ P, h, saying, source: "a", text: "dogs sleep", records: [record] }), 1);
  const e = P.entries(h).find((x) => x.kind === "panini.positions"), got = JSON.parse(P.getBlob(h, e.body.positions).toString("utf8"));
  assert.ok(e.of.includes(read)); assert.deepEqual(got.clauses.map((c) => [c.modality.value, c.modality.basis, c.place.value]), [["actual", "marked", "alone"]]);
  assert.equal(got.clauses[0].annotations, undefined);
  fs.rmSync(dir, { recursive: true, force: true });
});
test("what sort of thing a noun names: a person by its first sense, either, a thing, or not said; another language by the English it is explained in", async () => {
  const { sortOf } = await import("./saying-read.mjs"), noun = (...glosses) => glosses.map((g) => ({ pos: "noun", glosses: [g], of: [], tags: [] })), book = { obrero: noun("worker"), perro: noun("dog", "scoundrel"), canción: noun("song"), obreros: [{ pos: "noun", glosses: ["plural of obrero"], of: ["obrero"], tags: [] }], dog: noun("mammal", "scoundrel"), correr: [{ pos: "verb", glosses: ["run"], of: [], tags: [] }] }, how = { rowsOf: (g) => [{ id: 1, head: 0, lemma: g, upos: "NOUN", deprel: "root" }], classOf: (w) => ({ worker: "person", scoundrel: "person", dog: "thing", mammal: "thing", song: "abstract" })[w] ?? null };
  assert.deepEqual(["obrero", "obreros", "perro", "canción", "correr", "wug"].map((w) => sortOf(w, "spa", (x) => book[x] ?? [], how)), ["person", "person", "either", "thing", null, null]); assert.equal(sortOf("dog", "eng", (x) => book[x] ?? [], how), "either"); assert.equal(sortOf("worker", "eng", () => [], how), "person");
});
test("a noun's explanation names something, even where it was read as a sentence; one, someone and who are persons by their own explanations; a base form given in small letters is found", async () => {
  const { sortOf } = await import("./saying-read.mjs"), g = (pos, x) => [{ pos, glosses: [x], of: [], tags: [] }], book = { student: g("noun", "learner person attending"), Fischer: g("noun", "fisher"), claimant: g("noun", "one who claims"), sitter: g("noun", "someone sits"), solvent: g("noun", "one that dissolves"), press: g("noun", "device pressing") }, eng = { who: g("pron", "person"), someone: g("pron", "person"), that: g("pron", "thing") };
  const row = (id, lemma, upos, head, deprel) => ({ id, lemma, upos, head, deprel }), rel = (w) => [row(1, "one", "NUM", 0, "root"), row(2, w, "PRON", 3, "nsubj"), row(3, "do", "VERB", 1, "acl:relcl")];
  const read = { "learner person attending": [row(1, "learner", "NOUN", 2, "compound"), row(2, "person", "NOUN", 3, "nsubj"), row(3, "attend", "VERB", 0, "root")], "one who claims": rel("who"), "one that dissolves": rel("that"), "someone sits": [row(1, "someone", "PRON", 0, "root"), row(2, "sit", "VERB", 1, "acl:relcl")], "device pressing": [row(1, "device", "NOUN", 2, "nsubj"), row(2, "press", "VERB", 0, "root")] };
  const how = { rowsOf: (x) => read[x] ?? [row(1, x, "NOUN", 0, "root")], classOf: (w) => ({ person: "person", fisher: "person", thing: "thing", device: "thing", one: "quantity" })[w] ?? null, explains: (w) => eng[w] ?? [] };
  assert.deepEqual(["student", "fischer", "claimant", "sitter", "solvent", "press"].map((w) => sortOf(w, "deu", (x) => book[x] ?? [], how)), ["person", "person", "person", "person", "thing", "thing"]);
});
test("what in nature a noun names, for a text that speaks for more than people: by its first meaning, by another only, and the English its first explanation names it by", async () => {
  const { natureOf } = await import("./saying-read.mjs"), noun = (...glosses) => glosses.map((g) => ({ pos: "noun", glosses: [g], of: [], tags: [] })), book = { perro: noun("dog", "scoundrel"), perros: [{ pos: "noun", glosses: ["plural of perro"], of: ["perro"], tags: [] }], civil: noun("civilian"), gato: noun("dog (unspecified gender)"), pollo: noun("chicken"), dogs: [{ pos: "noun", glosses: ["plural of dog"], of: ["dog"], tags: [] }] };
  const how = { rowsOf: (g) => [{ id: 1, head: 0, lemma: g, upos: "NOUN", deprel: "root" }], nature: { first: { animal: new Set(["dog"]), object: new Set(["river"]) }, also: { animal: new Set(["chicken"]) } } }, of = (w, l = "spa") => { const n = natureOf(w, l, (x) => book[x] ?? [], how); return [n.is, n.some, n.says]; }; assert.equal(of("gato")[0], "animal", "what stands in brackets is about the word");
  assert.deepEqual([of("perro"), of("perros"), of("civil"), of("pollo"), of("wug")], [["animal", [], ["dog"]], ["animal", [], ["dog"]], [null, [], ["civilian"]], [null, ["animal"], ["chicken"]], [null, [], []]]); assert.deepEqual([of("river", "eng"), of("dogs", "eng")[0]], [["object", [], ["river"]], "animal"]);
});

test("a group is no person said for sure, in any language; the plural of a word for a person is one", async () => {
  const { sortOf, isGroup } = await import("./saying-read.mjs"), g = (x, of = []) => [{ pos: "noun", glosses: [x], of, tags: [] }], eng = { company: g("team"), people: g("plural of person", ["person"]), family: g("group") }, G = new Set(["company", "people", "team", "group", "family"]), person = (w) => w === "person";
  assert.deepEqual(["company", "people", "person"].map((w) => isGroup(w, person, eng[w] ?? [], G)), [true, false, false]); assert.ok(isGroup("tribe", person, []), "the shipped table");
  const book = { empresa: g("company"), gente: g("people") }, how = { rowsOf: (x) => [{ id: 1, head: 0, lemma: x, upos: "NOUN", deprel: "root" }], classOf: (w) => (isGroup(w, person, eng[w] ?? [], G) ? "group" : ["person", "people"].includes(w) ? "person" : null) };
  assert.deepEqual([sortOf("company", "eng", (x) => eng[x] ?? [], how), sortOf("empresa", "spa", (x) => book[x] ?? [], how), sortOf("gente", "spa", (x) => book[x] ?? [], how)], ["either", "either", "person"]); });

test("two sentences in two languages are each read in their own; a pronoun of the second is weighed over the first as it was read, not read again", { skip: P && process.env.WIKTIONARY_PACK && process.env.KHORA_PRIORS_DIR ? false : "needs the log library, the dictionary and the priors" }, async () => {
  const { readSaying } = await import("./saying-read.mjs"), dir = fs.mkdtempSync(path.join(os.tmpdir(), "panini-two-")), I = P.open("khora", { dir, writer: "instance" }), K = P.open("khora", { dir, writer: "khora" }), all = () => P.entries(P.open("khora", { dir, writer: "look" }));
  for (const [h, name] of [[I, "instance.saying"], [K, "observation"]]) if (!P.hasKind(h, name)) P.weave(h, { cell: "DEF·Figure", kind: "kind", addr: `kind:${name}`, body: { name, cell: "INS·Figure" } });
  const say = (text) => P.weave(I, { cell: "INS·Figure", kind: "instance.saying", addr: `saying:${text}`, body: { text, source: "someone", who: "someone" } }).id, reads = (id) => all().filter((e) => e.kind === "panini.sentence_read" && e.body.saying === id).sort((a, b) => a.body.n - b.body.n);
  const one = say("My sister bought a new house in the village last summer. Meine Mutter wohnt seit vielen Jahren in einer kleinen Stadt."); await readSaying({ P, dir, saying: one });
  assert.deepEqual(reads(one).map((e) => e.body.language), ["eng", "deu"]); assert.deepEqual(all().find((e) => e.kind === "panini.saying_read").body.spoken, ["eng", "deu"]);
  const records = reads(one).map((e) => JSON.parse(P.getBlob(I, e.body.records))[0]); assert.ok(records[1].surface.lines.some((l) => l.split("\t")[2] === "wohnen"), "read by the German tables"); P.weave(K, { cell: "INS·Figure", kind: "observation", addr: "obs:1", body: { source: "someone", records } });
  const two = say("She was very happy when he came back to the house."); await readSaying({ P, dir, saying: two }); const whom = all().find((e) => e.kind === "panini.whom" && e.body.saying === two).body; assert.equal(whom.gap, undefined); assert.ok(whom.words.length >= 1); assert.ok(whom.words[0].word.possible.some((x) => x.word === "sister"));
  fs.rmSync(dir, { recursive: true, force: true });
});
test("a sentence changes language only as a whole and where its words outweigh the cost; a word alone does not", async () => {
  const { partLanguage } = await import("../reader/organs/word-weights.mjs"), w = (...lp) => ({ languages: ["a", "b"], words: lp.map((x) => ({ lp: x })) });
  assert.equal(partLanguage(w([-12, -2], [-12, -2]), { language: "a" }), "b"); assert.equal(partLanguage(w([-30, -2]), { language: "a" }), "a"); assert.equal(partLanguage(w([-4, -2], [-4, -2]), { language: "a" }), "a", "not outweighed"); assert.equal(partLanguage(w([-2, -2], [-12, -4]), { language: "c" }), "c");
});

test("an earlier passage is read again in what the whole talk now speaks for, though the two share no word; once", needs, async () => {
  const { readRivals } = await import("./saying-read.mjs"), dir = fs.mkdtempSync(path.join(os.tmpdir(), "panini-again-")), K = P.open("khora", { dir, writer: "khora" });
  for (const [k, cell] of Object.entries({ "khora.startle": "SIG·Figure", "khora.weighed_again": "SIG·Figure", "instance.saying": "INS·Figure" })) P.weave(K, { cell: "DEF·Figure", kind: "kind", addr: `kind:${k}`, body: { name: k, cell } });
  const say = (text, n) => P.weave(K, { cell: "INS·Figure", kind: "instance.saying", addr: `saying:${n}`, body: { source: "x", text } }).id, one = say("Clara singt.", 1), two = say("Marta schläft.", 2), to = (a, b) => [{ language: "zz-a", weight: a }, { language: "zz-b", weight: b }];
  const startle = P.weave(K, { cell: "SIG·Figure", kind: "khora.startle", addr: "startle:1", of: [one], body: { saying: one, source: "x", at: [0, 12], from: "zz-a", to: to(0.97, 0.03), text: "Clara singt.", back: false } }).id;
  P.weave(K, { cell: "SIG·Figure", kind: "khora.weighed_again", addr: "again:1", of: [startle, two], body: { saying: two, startle, to: to(0.02, 0.98).toReversed() } });
  const read = () => P.entries(P.open("khora", { dir, writer: "look" })).filter((e) => e.kind === "reading").map((e) => [e.body.codec, e.body.weight, e.body.again, e.body.saying]);
  await readRivals({ P, dir, saying: two }); assert.deepEqual(read().sort(), [["zz-a", 0.97, two, one], ["zz-b", 0.03, two, one]]);
  await readRivals({ P, dir, saying: two }); assert.equal(read().length, 2, "a second time adds nothing"); fs.rmSync(dir, { recursive: true, force: true });
});
