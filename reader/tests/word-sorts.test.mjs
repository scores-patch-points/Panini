import test from "node:test"; import assert from "node:assert/strict"; import { readFileSync } from "node:fs";
import { witnessesOf, weighedTags, sortsFrom, sortsReader, casings, ownLemmas, entryFor, sortTable, CELLS } from "../adapters/text/word-sorts.js"; import * as mod from "../adapters/text/word-sorts.js"; import { cellOf } from "../kernel/cube.js";
// a tagger that knows no word: every word leans a little to PRON, as the real one did for a name it had never met
const CL = ["NOUN", "PRON", "PROPN"], tagger = { classes: CL, n: 3, scores: () => [0, 10, 0] }, model = { tagger, lex: null, clusters: null, lexicon: { form: { "that|PRON": "", "that|SCONJ": "", "dog|NOUN": "" } } };
const T = { prior: { NOUN: .5, PRON: .1, PROPN: .4 }, sorts: { name: { NOUN: .02, PRON: .001, PROPN: .979 }, pron: { NOUN: .01, PRON: .98, PROPN: .01 } }, weights: [.13, .4, .1, 0, 0, -.4, 0] };
const tags = (words, sorts, t = T) => { const W = witnessesOf(model, [words], { T: t, sortsOf: (w) => sorts[w] ?? null }); return weighedTags(model, words, W(words), t.weights).tags; };
test("a word the dictionary holds as a name is read as one, in whatever casing it is written", () => { for (const w of ["Bram", "bram", "BRAM"]) assert.deepEqual(tags([w], { bram: ["name"] }), ["PROPN"]); });
test("a word the dictionary lacks, and one it calls a pronoun, stay the tagger's", () => { assert.deepEqual(tags(["blib"], {}), ["PRON"]); assert.deepEqual(tags(["sie"], { sie: ["pron"] }), ["PRON"]); });
test("a word the parser met in several sorts is not pushed by a list of its sorts", () => { const W = witnessesOf(model, [["that"]], { T, sortsOf: () => ["name"] })(["that"]); const push = CL.map((_, c) => W[0].reduce((t, v, j) => t + T.weights[j + 1] * v[c], 0)); push.forEach((v) => assert.ok(Math.abs(v) < 1e-9)); });
test("a sentence is never its own witness; the rest of the text is", () => {
  const t = { ...T, weights: [.13, 0, 0, 1, 0, 0, 0] }, seen = { ...model, tagger: { ...tagger, scores: (f) => (f.some((x) => x.endsWith("\u0001ran")) ? [0, 0, 30] : [0, 10, 0]) } };
  const alone = witnessesOf(seen, [["bram"]], { T: t, sortsOf: () => null }), both = witnessesOf(seen, [["bram"], ["bram", "ran"]], { T: t, sortsOf: () => null });
  assert.ok(alone(["bram"])[0][2].every((v) => v === 0)); assert.ok(both(["bram"])[0][2][2] > both(["bram"])[0][2][1]);
});
test("the dictionary is asked for every casing; no table at all, or no dictionary, is a typed gap", async () => {
  assert.deepEqual(casings("Bram"), ["bram", "Bram"]); assert.deepEqual(sortsFrom({ get: (w) => (w === "Bram" ? [{ pos: ["name"] }] : null) })("bram"), ["name"]);
  assert.equal((await sortsReader(model, [["x"]], { stem: "zzz", lexicon: {}, T: null })).gap, "no_word_sorts"); assert.equal((await sortsReader(model, [["x"]], { stem: "zzz", lexicon: null, T })).gap, "word_sorts_no_dictionary");
});
test("the table holds only trees whose licence allows release", () => { const t = JSON.parse(readFileSync(new URL("../../tables/word-sorts.json", import.meta.url), "utf8")); for (const [l, x] of Object.entries(t.languages)) { assert.match(x.licence, /^CC BY(-SA)? \d/, l); assert.ok(!["hun", "heb", "ita"].includes(l)); } });
// THE SHARED ENTRY (2026-12-25): a language with no entry of its own is weighed with the one pooled from every joined language; a language with its own keeps it.
test("a language with no entry of its own is weighed with the shared one, and one with its own keeps it", async () => {
  const t = sortTable(), book = { bram: [{ kind: "lemma", pos: ["name"] }] }, lexicon = { get: (w) => book[w] ?? null, want: async () => {} };
  assert.equal(entryFor("zzz"), t.shared); for (const l of Object.keys(t.languages)) assert.equal(entryFor(l), t.languages[l], l);
  const read = await sortsReader(model, [["bram"]], { stem: "zzz", lexicon }); assert.equal(typeof read, "function"); assert.deepEqual([...read(["bram"])], ["PROPN"]); assert.deepEqual([...read(["blib"])], ["PRON"]);   // the dictionary's name beats the tagger's lean; a word it lacks stays the tagger's
});
test("the shared entry is the joined languages pooled, nothing else: every one of them, permitted licences only, its recipe and sources written in it", () => {
  const t = sortTable(), S = t.shared, names = Object.keys(t.languages).sort(), E = names.map((k) => t.languages[k]), mean = (a) => a.reduce((x, y) => x + y, 0) / a.length, median = (a) => { const s = [...a].sort((x, y) => x - y), h = s.length >> 1; return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2; };
  assert.deepEqual(S.languages, names); assert.match(S.from, /build-word-sorts\.mjs --join/); assert.deepEqual(S.licence.split("; "), [...new Set(E.map((e) => e.licence))].sort()); for (const l of S.licence.split("; ")) assert.match(l, /^CC BY(-SA)? \d/);   // regex-ok: licence tags and a script's name
  assert.deepEqual(Object.keys(S.sorts), [...new Set(E.flatMap((e) => Object.keys(e.sorts)))].sort());
  for (const c of Object.keys(S.prior)) { assert.equal(S.prior[c], +mean(E.map((e) => e.prior[c] ?? 0)).toFixed(5), c); for (const s of Object.keys(S.sorts)) { const H = E.filter((e) => e.sorts[s]); assert.equal(S.sorts[s][c], +mean(H.map((e) => e.sorts[s][c] ?? 0)).toFixed(5), `${s} ${c}`); } }
  assert.deepEqual(S.weights, [1, ...[1, 2].map((j) => +median(E.map((e) => e.weights[j] / e.weights[0])).toFixed(4)), 0, 0, +median(E.map((e) => e.weights[5] / e.weights[0])).toFixed(4), 0]);
});
test("every function stands in the cube", () => { assert.deepEqual(Object.keys(CELLS).sort(), Object.keys(mod).filter((k) => typeof mod[k] === "function").sort()); for (const at of Object.values(CELLS)) assert.equal(cellOf(...at.split("·")).gap, undefined, at); });
test("a word is its own lemma when the dictionary enters it as a lemma of the sort it is read as, and as no inflected form of that sort", () => {
  const TT = { sorts: { verb: { VERB: .97, NOUN: .02 }, noun: { NOUN: .87, VERB: .01 } } }, book = { sing: [{ kind: "lemma", pos: ["verb", "noun"] }], passing: [{ kind: "lemma", pos: ["noun"] }, { kind: "form-of", pos: ["verb"] }], saw: [{ kind: "lemma", pos: ["noun", "verb"] }, { kind: "form-of", pos: ["verb"] }] };
  const own = ownLemmas({ get: (w) => book[w] ?? null }, TT);
  assert.equal(own("sing", "VERB"), true); assert.equal(own("Sing", "VERB"), true); assert.equal(own("passing", "VERB"), false); assert.equal(own("saw", "VERB"), false); assert.equal(own("passing", "NOUN"), true); assert.equal(own("blib", "VERB"), false); assert.equal(own("?", "VERB"), false);
});
// THE LEMMA OF A WORD THE TREES NEVER MET: the rule's guess gives way to the dictionary, where it names one word of the sort given; the parse stays as it was.
test("a word the trees never met takes its lemma from the dictionary, followed to a word that is no form itself; where the dictionary names two, or a word it does not hold, or the trees know the word, the guess stands", async () => {
  const C = ["NOUN", "VERB", "PRON"], TT = { prior: { NOUN: .4, VERB: .4, PRON: .2 }, sorts: { verb: { VERB: .97, NOUN: .02 }, noun: { NOUN: .97, VERB: .01 }, adj: { NOUN: .5, VERB: .1 } }, weights: [1, 0, 0, 0, 0, 0, 0] };
  const of = (x, pos = "verb") => ({ kind: "form-of", pos: [pos], senses: [{ of: x }] }), own = (...pos) => ({ kind: "lemma", pos, senses: [{}] });
  const book = { folterten: [of("foltern")], foltern: [own("verb")], gelosten: [of("gelost")], gelost: [own("adj"), of("losen")], losen: [own("verb")], beiden: [of("aden"), of("eden")], aden: [own("verb")], eden: [own("verb")], leer: [of("nirgends")], kannten: [of("kennen")], kennen: [own("verb")] };
  const m = { tagger: { classes: C, n: 3, scores: () => [0, 10, 0] }, lex: null, clusters: null, lexicon: { form: { "kannten|VERB": "kennen\t", "dog|NOUN": "" } } }, lexicon = { get: (w) => book[w] ?? null, want: async () => {} };
  const read = await sortsReader(m, [["folterten"]], { stem: "zzz", lexicon, T: TT }), lemma = (w) => read([w]).lemmaOf?.get(0) ?? null;
  assert.equal(lemma("folterten"), "foltern"); assert.equal(lemma("gelosten"), "losen"); for (const w of ["beiden", "leer", "kannten", "blib"]) assert.equal(lemma(w), null, w);
  assert.equal(read(["folterten"])[0], "VERB"); assert.equal(read(["folterten"]).forms, undefined);
});

// A NAME KEEPS ITS OWN FORM ("Mina closed the door." filed Mina under "myna", 2027-01-01): another word's form only where the dictionary enters it so as a name.
test("a word read as a name is another word's form only as a name: a noun's spelling, or a name with its own entry, leaves it as it is (made-up words)", async () => {
  const C = ["NOUN", "VERB", "PROPN"], TT = { prior: { NOUN: .4, VERB: .3, PROPN: .3 }, sorts: { verb: { VERB: .97 }, noun: { NOUN: .8, PROPN: .18 }, name: { PROPN: .97, NOUN: .02 } }, weights: [1, 0, 0, 0, 0, 0, 0] };
  const of = (x, pos) => ({ kind: "form-of", pos: [pos], senses: [{ of: x }] }), own = (...pos) => ({ kind: "lemma", pos, senses: [{}] });
  const book = { Velna: [own("name")], velna: [own("noun"), of("vylna", "noun")], vylna: [own("noun")], torsa: [of("tarsa", "noun")], tarsa: [own("noun")], Pralo: [of("Prala", "name")], Prala: [own("name")] };
  const m = { tagger: { classes: C, n: 3, scores: () => [0, 0, 10] }, lex: null, clusters: null, lexicon: { form: { "dog|NOUN": "" } } }, lexicon = { get: (w) => book[w] ?? null, want: async () => {} };
  const read = await sortsReader(m, [["Velna"], ["Torsa"], ["Pralo"]], { stem: "zzz", lexicon, T: TT }), lemma = (w) => read([w]).lemmaOf?.get(0) ?? null;
  assert.equal(lemma("Velna"), null); assert.equal(lemma("Torsa"), null); assert.equal(String(lemma("Pralo")).toLowerCase(), "prala");
});

// A FORM OF A NAME IS THAT NAME ("Mona tańczyła przed Markiem", 2027-01-01: "markiem" is also a form of a plant's name, and Marek became a brand)
test("a word read as a name that the dictionary enters as the form of a name is that name, though its small spelling is a noun's form; written small it is still asked about (made-up words)", async () => {
  const C = ["NOUN", "VERB", "PROPN"], TT = { prior: { NOUN: .4, VERB: .3, PROPN: .3 }, sorts: { verb: { VERB: .97 }, noun: { NOUN: .8, PROPN: .18 }, name: { PROPN: .97, NOUN: .02 } }, weights: [1, 0, 0, 0, 0, 0, 0] };
  const of = (x, pos) => ({ kind: "form-of", pos: [pos], senses: [{ of: x }] }), own = (...pos) => ({ kind: "lemma", pos, senses: [{}] });
  const book = { Velkem: [of("Velek", "name")], velkem: [of("velek", "noun")], Velek: [own("name")], velek: [own("noun"), of("velka", "noun")], velka: [own("noun")], Eurof: [of("Euro fond", "name")] };
  const m = { tagger: { classes: C, n: 3, scores: () => [0, 0, 10] }, lex: null, clusters: null, lexicon: { form: { "velek|NOUN": "", "velka|NOUN": "", "dog|NOUN": "" } } }, lexicon = { get: (w) => book[w] ?? null, want: async () => {} };
  const read = await sortsReader(m, [["Dog", "Velkem"], ["Dog", "Eurof"]], { stem: "zzz", lexicon, T: TT }), r = read(["Dog", "Velkem"]); assert.equal(r[1], "PROPN"); assert.equal(r.readAs?.get(1), undefined); assert.equal(r.lemmaOf?.get(1), "velek"); assert.equal(read(["Dog", "Eurof"]).lemmaOf?.get(1), undefined);
});

// KNOWN ONLY AS A NAME ("Eva zpívala ...", read as a noun), AND A FORM LISTED UNDER THE NOUN OF A WORD THAT IS A NAME TOO ("Lumin" of "lumi"), 2027-01-01
test("a word the trees and the dictionary both know only as a name is one, whatever the tagger says; one they also know as a thing is left; a noun's form read as a name keeps to it where its word is a name too (made-up words)", async () => {
  const C = ["NOUN", "VERB", "PROPN"], TT = { prior: { NOUN: .4, VERB: .3, PROPN: .3 }, sorts: { verb: { VERB: .97 }, noun: { NOUN: .97 }, name: { PROPN: .97 } }, weights: [1, 0, 0, 0, 0, 0, 0] };
  const of = (x, pos) => ({ kind: "form-of", pos: [pos], senses: [{ of: x }] }), own = (...pos) => ({ kind: "lemma", pos, senses: [{}] });
  const book = { Evka: [own("name")], Matka: [own("name")], matka: [own("noun")], lumun: [of("lumu", "noun")], lumu: [own("noun")], Lumu: [own("name")], talon: [of("talo", "noun")], talo: [own("noun")] };
  const m = (sum) => ({ tagger: { classes: C, n: 3, scores: () => sum }, lex: null, clusters: null, lexicon: { form: { "evka|PROPN": "", "matka|PROPN": "", "lumu|NOUN": "", "talo|NOUN": "", "dog|NOUN": "" }, suffix: {}, upos: {} } }), lexicon = { get: (w) => book[w] ?? null, want: async () => {} };
  const S = [["Evka"], ["Matka"], ["Dog", "Lumun"], ["Dog", "Talon"]], o = { stem: "zzz", lexicon, T: TT }, thing = await sortsReader(m([10, 0, 0]), S, o), read = await sortsReader(m([0, 0, 10]), S, o); assert.equal(thing(["Evka"])[0], "PROPN"); assert.equal(thing(["Matka"])[0], "NOUN");
  const r = read(["Dog", "Lumun"]); assert.equal(r[1], "PROPN"); assert.equal(r.lemmaOf?.get(1), "lumu"); assert.notEqual(read(["Dog", "Talon"]).lemmaOf?.get(1), "talo");
});

// A SMALL WORD IS ONE OF A FEW ("Is helium a gas?", 2027-01-01, helium read as a pronoun)
test("a word read as one of the small words, that neither the trees nor the dictionary know as one, is the likeliest of what they do know it as; one nobody knows, one they know as a small word, and a form of one are left (made-up words)", async () => {
  const C = ["NOUN", "ADJ", "PRON"], TT = { prior: { NOUN: .4, ADJ: .3, PRON: .3 }, sorts: { noun: { NOUN: .97 }, adj: { ADJ: .97 }, pron: { PRON: .97 } }, weights: [1, 0, 0, 0, 0, 0, 0] }, own = (...pos) => ({ kind: "lemma", pos, senses: [{}] });
  const book = { helo: [own("noun")], silvo: [own("noun"), own("adj")], anyo: [own("pron"), own("noun")], anyos: [{ kind: "form-of", pos: ["pron"], senses: [{ of: "anyo" }] }, own("noun")] }, m = { tagger: { classes: C, n: 3, scores: () => [1, 2, 10] }, lex: null, clusters: null, lexicon: { form: { "dog|NOUN": "", "metu|PRON": "" }, suffix: {}, upos: {} } };
  const W = ["Helo", "Silvo", "Anyo", "Anyos", "Zork", "Metu"], read = await sortsReader(m, W.map((w) => [w]), { stem: "zzz", lexicon: { get: (w) => book[w] ?? null, want: async () => {} }, T: TT }); assert.deepEqual(W.map((w) => read([w])[0]), ["NOUN", "ADJ", "PRON", "PRON", "PRON", "PRON"]);
});

test("a sentence that opens with its doing: a tie is taken out of the name after it only where what follows is a name in its own right, and a past doing's name straight after it did it (mendRows; made-up words)", async () => {
  const { mendRows } = await import("../adapters/text/word-sorts.js"), R = (id, form, upos, head, deprel, feats = "_") => ({ id, form, lemma: form, upos, feats, head, deprel }), past = "Tense=Past|VerbForm=Fin";
  const asked = [R(1, "Woto", "VERB", 0, "root", past), R(2, "Emil", "PROPN", 1, "nsubj"), R(3, "pru", "ADP", 2, "flat"), R(4, "Paul", "PROPN", 2, "flat"), R(5, "?", "PUNCT", 1, "punct")], pick = (rows) => rows.map((r) => `${r.form}:${r.head}:${r.deprel}`).join(" ");
  assert.equal(pick(mendRows(asked, () => false)), "Woto:0:root Emil:1:nsubj pru:4:case Paul:1:obl ?:1:punct");
  assert.equal(mendRows(asked, () => true), asked, "held together as a name, or what follows is no name of its own: left as read");
  assert.equal(mendRows(asked, null), asked, "nobody to ask: left as read");
  const told = [R(1, "Emil", "PROPN", 4, "nsubj"), R(2, "pru", "ADP", 1, "flat"), R(3, "Paul", "PROPN", 1, "flat"), R(4, "woto", "VERB", 0, "root", past)]; assert.equal(mendRows(told, () => false), told, "the doing does not open the sentence: a name with a tie in it is left whole");
  const done = [R(1, "Woto", "VERB", 0, "root", past), R(2, "Lucas", "PROPN", 1, "obj"), R(3, "?", "PUNCT", 1, "punct")]; assert.equal(pick(mendRows(done)), "Woto:0:root Lucas:1:nsubj ?:1:punct");
  const order = [R(1, "Woto", "VERB", 0, "root", "Mood=Imp|VerbForm=Fin"), R(2, "Lucas", "PROPN", 1, "obj")]; assert.equal(mendRows(order), order, "not in the past: it may be an order");
  const has = [R(1, "Woto", "VERB", 0, "root", past), R(2, "Lucas", "PROPN", 1, "obj"), R(3, "Ana", "PROPN", 1, "nsubj")]; assert.equal(mendRows(has), has, "somebody is said to do it already");
});


test("a stranger that opens a sentence, read as how it was done with nobody doing it, did it, where the language's trees say so; what a doing never done to anything is followed by did it (nobodyDid; made-up words)", async () => {
  const { nobodyDid, firstWord } = await import("../adapters/text/word-sorts.js"), R = (id, form, upos, head, deprel, feats = "_") => ({ id, form, lemma: form.toLowerCase(), upos, feats, head, deprel }), fin = "Tense=Past|VerbForm=Fin", pick = (rows) => rows.map((r) => `${r.form}:${r.upos}:${r.deprel}`).join(" ");
  const say = (first, verb = "woto", feats = fin) => [R(1, first, "ADJ", 2, "advmod"), R(2, verb, "VERB", 0, "root", feats), R(3, "net", "NOUN", 2, "obj"), R(4, ".", "PUNCT", 2, "punct")], marks = (w, g) => (g === "PROPN" ? { lemma: w, feats: "Number=Sing", basis: "x" } : { feats: "Tense=Past|VerbForm=Part" });
  const on = { count: [0, 13], alone: ["mar"], may: () => new Set(["ADJ"]), met: () => false, marks }, told = say("Ilka");
  const mended = nobodyDid(told, on); assert.equal(pick(mended), "Ilka:PROPN:nsubj woto:VERB:root net:NOUN:obj .:PUNCT:punct"); assert.equal(mended[0].lemma, "Ilka"); assert.equal(mended[0].feats, "Number=Sing"); assert.equal(pick(nobodyDid(say("ilka"), on)), pick(mended).replace("Ilka", "ilka"), "no capital is looked at");
  for (const [why, o] of [["the trees met the word", { met: () => true }], ["the dictionary has it standing alone", { may: () => new Set(["ADV"]) }], ["a language that leaves the doer out", { count: [4, 15] }], ["too few to say", { count: [0, 3] }], ["no count", { count: null }], ["nobody to ask", { may: null, met: null }]]) assert.equal(nobodyDid(told, { ...on, ...o }), told, why);
  const has = [...told.slice(0, 3), R(4, "Ana", "PROPN", 2, "nsubj")]; assert.equal(nobodyDid(has, on), has, "somebody is said to do it already"); assert.equal(firstWord(has).doer, true);
  const turned = nobodyDid(say("Blib", "mar"), on); assert.equal(pick(turned), "Blib:ADJ:advmod mar:VERB:root net:NOUN:nsubj .:PUNCT:punct", "a doing never done to anything: what follows it did it");
  const part = "Tense=Past|VerbForm=Part|Voice=Pass", short = (v) => [R(1, "Ilka", "ADJ", 2, "advmod"), R(2, v, "VERB", 0, "root", part)]; assert.equal(pick(nobodyDid(short("mar"), on)), "Ilka:PROPN:nsubj mar:VERB:root"); assert.match(nobodyDid(short("mar"), on)[1].feats, /VerbForm=Fin/);
  const left = short("woto"); assert.equal(nobodyDid(left, on), left, "it may be what was done to somebody");
});
test("the count of first words holds only trees whose licence allows release, and says what it was counted from", () => { const t = JSON.parse(readFileSync(new URL("../../tables/first-word.json", import.meta.url), "utf8")); for (const [l, x] of Object.entries(t.languages)) { assert.match(x.licence, /^CC BY(-SA)? \d/, l); assert.match(x.from, /sentences\)$/, l); assert.equal(x.unmet.length, 2, l); } });
