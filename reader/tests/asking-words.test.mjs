// A word the dictionary defines by an asking word asks, whatever its trees forgot to write (asking-words.js; tables/asking-words.json); a case word names the slot its definition names (tables/markers-by-gloss.json).
import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs"; import { askingWords } from "../adapters/text/asking-words.js"; import { karakaRows } from "../adapters/text/karaka-total.mjs";
const T = JSON.parse(fs.readFileSync(new URL("../../tables/asking-words.json", import.meta.url), "utf8")).languages;
const rows = (s) => s.trim().split("\n").map((l) => { const [id, form, lemma, upos, feats, head, deprel] = l.trim().split(" "); return { id: +id, form, lemma, upos, feats, head: +head, deprel }; }), at = (R, f) => R.find((r) => r.form === f);
const ask = (stem, s, known) => askingWords(rows(s), { table: T[stem], known }), slots = (stem, s) => karakaRows(ask(stem, s), { stem, whSlots: null, roles: null });
test("the table holds the plain asking words of unlike languages, with their slots", () => {
  for (const [l, w, sort] of [["rus", "где", "place"], ["fin", "missä", "place"], ["fra", "où", "place"], ["deu", "wo", "place"], ["spa", "dónde", "place"], ["tur", "nerede", "place"], ["swh", "wapi", "place"], ["deu", "wann", "time"], ["tur", "niçin", "reason"], ["fra", "combien", "number"]]) assert.equal(T[l][`${w}|ADV`]?.sort, sort, `${l} ${w}`);
  for (const w of ["when pigs fly", "agropecuariamente"]) for (const l of ["eng", "spa"]) assert.equal(T[l][`${w}|ADV`], undefined); assert.ok(Object.keys(T).length > 100);
});
test("an unmarked asking word is marked and has its slot (Russian, Turkish)", () => {
  const r = at(slots("rus", "1 Где где ADV _ 2 advmod\n2 деньги деньги NOUN Case=Nom 0 root"), "Где"); assert.equal(r.feats, "PronType=Int,Rel"); assert.equal(r.panini, "adhikaraṇa");
  assert.equal(at(slots("tur", "1 Para para NOUN Case=Nom 2 nsubj\n2 nerede nerede ADV _ 0 root"), "nerede").panini, "adhikaraṇa");
});
test("a case of another word made a determiner of a noun in another case, and an asking adverb made the subject, are adverbs", () => {
  const f = at(slots("fin", "1 Missä mikä PRON Case=Ine|PronType=Int 2 det\n2 raha raha NOUN Case=Nom 0 root"), "Missä"); assert.equal(f.deprel, "advmod"); assert.equal(f.panini, "adhikaraṇa");
  assert.equal(at(ask("fin", "1 Missä mikä PRON Case=Ine|PronType=Int 2 det\n2 talossa talo NOUN Case=Ine 0 root"), "Missä").deprel, "det", "in which house: its own noun, in its own case"); assert.equal(at(ask("deu", "1 Wo wo ADV PronType=Int 2 nsubj\n2 Geld Geld NOUN Case=Nom 0 root"), "Wo").deprel, "advmod");
});
test("two words that ask how many are one, and the one whose number the verb has is the one who has", () => {
  const R = ask("deu", "1 Wie wie ADV _ 4 advmod\n2 viele viel DET Number=Plur|PronType=Ind 3 det\n3 Äpfel Apfel NOUN Number=Plur 4 nsubj\n4 hat haben VERB Number=Sing 0 root\n5 Tom Tom PROPN Number=Sing 4 obj"); assert.equal(at(R, "Wie").head, 2); assert.match(at(R, "viele").feats, /PronType=Int/); assert.equal(at(R, "Tom").deprel, "nsubj"); assert.equal(at(R, "Äpfel").deprel, "obj");
  assert.equal(at(ask("deu", "1 Wie wie ADV _ 4 advmod\n2 viele viel DET Number=Plur 3 det\n3 Kinder Kind NOUN Number=Plur 4 nsubj\n4 haben haben VERB Number=Plur 0 root\n5 Hunger Hunger NOUN Number=Sing 4 obj"), "Kinder").deprel, "nsubj", "the verb agrees: nothing is turned about");
});
test("a mark its trees gave stands, but for a form they never held; and one in a clause that only hangs on the asked one is left", () => {
  const s = "1 Cuántas cuánte DET PronType=Dem 2 det\n2 manzanas manzana NOUN _ 0 root"; assert.match(at(ask("spa", s, () => false), "Cuántas").feats, /PronType=Int/); assert.match(at(ask("spa", s, () => true), "Cuántas").feats, /PronType=Dem/);
  assert.equal(at(ask("rus", "1 спал спать VERB _ 0 root\n2 когда когда ADV _ 3 advmod\n3 пришёл прийти VERB _ 1 advcl"), "когда").feats, "_"); assert.equal(askingWords(null, { table: null }), null);
});
test("a case word no table lists names the slot of its own definition, of a thing at rest", () => {
  const be = (stem, w, noun, feats) => karakaRows(rows(`1 x x NOUN _ 3 nsubj\n2 ${w} ${w} ADP _ 3 case\n3 ${noun} ${noun} NOUN ${feats} 0 root`), { stem, whSlots: null, roles: null }).at(-1).panini;
  assert.equal(be("fin", "alla", "silta", "Case=Gen"), "adhikaraṇa"); assert.equal(be("fra", "sous", "pont", "_"), "adhikaraṇa"); assert.equal(be("spa", "bajo", "puente", "_"), "adhikaraṇa"); assert.equal(be("fra", "pour", "enfant", "_"), "sampradāna", "for whom it is is no place");
  assert.equal(karakaRows(rows("1 Деньги деньги NOUN Case=Nom 0 root\n2 под под ADP _ 3 case\n3 мостом мост NOUN Case=Ins 1 nmod"), { stem: "rus", whSlots: null, roles: null }).at(-1).panini, "adhikaraṇa", "being left unsaid");
});
test("a phrase that only asks whether is one particle, no part of what is asked; and the clause under it is what is said", () => {
  const T = { "est-ce que|PART": { slot: null, sort: "whether", sure: 1 } }, w = (id, form, upos, head, deprel, feats = "_") => ({ id, form, lemma: form, upos, feats, head, deprel });
  const a = askingWords([w(1, "Est", "AUX", 5, "cop"), w(2, "-ce", "PRON", 5, "expl:subj"), w(3, "que", "SCONJ", 5, "mark"), w(4, "Lena", "PROPN", 5, "nsubj"), w(5, "dort", "VERB", 0, "root")], { table: T });
  assert.deepEqual(a.map((r) => [r.head, r.deprel]), [[5, "discourse"], [1, "fixed"], [1, "fixed"], [5, "nsubj"], [0, "root"]]); assert.equal(a[0].feats, "PartType=Int");
  const b = askingWords([w(1, "Où", "ADV", 2, "advmod"), w(2, "est", "VERB", 0, "root"), w(3, "-ce", "PRON", 2, "nsubj"), w(4, "que", "SCONJ", 6, "obj"), w(5, "Lena", "PROPN", 6, "nsubj"), w(6, "dort", "VERB", 2, "ccomp")], { table: T });
  assert.deepEqual(b.map((r) => [r.head, r.deprel]), [[6, "advmod"], [6, "discourse"], [2, "fixed"], [2, "fixed"], [6, "nsubj"], [0, "root"]]);
  const d = askingWords([w(1, "Qu'", "PRON", 0, "root", "PronType=Int"), w(2, "est", "AUX", 1, "cop"), w(3, "-ce", "PRON", 1, "expl:subj"), w(4, "que", "SCONJ", 6, "mark"), w(5, "Lena", "PROPN", 6, "nsubj"), w(6, "mange", "VERB", 1, "advcl:cleft")], { table: T });
  assert.deepEqual(d.map((r) => [r.head, r.deprel]), [[6, "obj"], [6, "discourse"], [2, "fixed"], [2, "fixed"], [6, "nsubj"], [0, "root"]]);
  const c = [w(1, "C'", "PRON", 3, "nsubj"), w(2, "est", "AUX", 3, "cop"), w(3, "bon", "ADJ", 0, "root")]; assert.deepEqual(askingWords(c, { table: T }), c);
});
test("an asking word in a part of the doing asks for who or what stands there, not for the slot of its other class (2027-01-01: \"What was installed?\" asked how much)", () => {
  const table = { "what|ADV": { slot: "kriyāviśeṣaṇa", sort: "degree", sure: 1 }, "wo|ADV": { slot: "adhikaraṇa", sort: "place", sure: 1 } }, of = (w, upos, deprel) => askingWords([{ id: 1, form: w, lemma: w, upos, feats: "PronType=Int", head: 2, deprel }, { id: 2, form: "v", lemma: "v", upos: "VERB", feats: "_", head: 0, deprel: "root" }], { table })[0].askSlot ?? null;
  for (const d of ["nsubj", "nsubj:pass", "obj"]) assert.equal(of("what", "PRON", d), null, d);
  assert.equal(of("what", "ADV", "advmod").sort, "degree"); assert.equal(of("wo", "PRON", "nsubj").sort, "place");
});
test("an asking word of time read as a joining word that hangs as an adverb asks all the same, where something is asked (Dutch \"Wanneer verkocht Marta de auto?\")", () => {
  const T = { "wanneer|ADV": { slot: "kāla", sort: "time", gloss: "when" } }, say = (end, deprel = "advmod", head = 2) => [["Wanneer", "SCONJ", head, deprel], ["verkocht", "VERB", 0, "root"], ["Marta", "PROPN", 2, "nsubj"], [end, "PUNCT", 2, "punct"]].map(([form, upos, h, d], i) => ({ id: i + 1, form, lemma: form, upos, feats: "_", head: h, deprel: d }));
  for (const d of ["advmod", "mark"]) { const w = askingWords(say("?", d), { table: T })[0]; assert.deepEqual([w.upos, w.deprel, w.askSlot?.sort], ["ADV", "advmod", "time"], d); }
  assert.equal(askingWords(say("."), { table: T })[0].askSlot, undefined, "nothing is asked"); assert.equal(askingWords(say("?", "advmod", 3), { table: T })[0].askSlot, undefined, "it hangs on something else than the main doing");
});
