// reply-words.test.mjs: what a saying is by its own words, and the word a language has for a move of talk, off the table built from the dictionary's definitions.
import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs"; import { wordFor, slip } from "../organs/reply-words.mjs"; import { plainest, translated, usual } from "../../scripts/reply-words-translated.mjs";
test("thanks, a greeting and a leaving are heard where the saying opens with them, the longest run first and as it was said", () => {
  assert.equal(wordFor("spa", "¡Gracias!").hears.is, "thanks"); assert.deepEqual([wordFor("spa", "Buenos días, Ana.").hears.is, wordFor("spa", "Buenos días, Ana.").hears.words], ["greeting", "Buenos días"]); assert.equal(wordFor("eng", "Thank you.").hears.is, "thanks"); assert.equal(wordFor("eng", "Goodbye.").hears.is, "leaving");
});
test("FALSIFIER: a word that only stands later, a plain claim, and a name off the object's own prototype are not heard; a language with no table is a gap", () => {
  assert.equal(wordFor("eng", "Ana said thank you.").hears, null); assert.equal(wordFor("eng", "Rex is a dog.").hears, null); assert.equal(wordFor("eng", "constructor").hears, null); assert.equal(wordFor("eng", "").hears, null);
  assert.equal(wordFor("zz-none", "x").gap, "no_reply_words"); assert.equal(wordFor("toString", "x").gap, "no_reply_words");
});
test("every word she may say carries the definition it was taken by; none is without one", () => {
  const L = JSON.parse(fs.readFileSync(new URL("../../tables/reply-words.json", import.meta.url), "utf8")).languages; let n = 0;
  for (const [code, x] of Object.entries(L)) for (const [move, s] of Object.entries(x.says ?? {})) { n++; assert.ok(s.word && s.gloss, `${code} ${move}`); }
  assert.ok(n > 0);
});
test("a saying that is the move and nothing more says so; one slip of the hand in it is still heard, and is named", () => {
  const w = (t) => wordFor("eng", t).hears; assert.equal(w("How are you?").whole, true); assert.equal(w("how are you today?").whole, undefined); assert.equal(w("how are you today?").words, "how are you");
  for (const t of ["how are yo?", "how aer you", "hhow are you?", "good mornin"]) { assert.equal(w(t)?.is, "greeting", t); assert.equal(w(t).whole, true, t); }
  assert.equal(w("how are yo?").near, "how are you"); assert.equal(w("how are you?").near, undefined);
});
test("FALSIFIER: another word is not a slip, one short word is never guessed at, and a slip is never found inside a longer saying", () => {
  const w = (t) => wordFor("eng", t).hears; for (const t of ["who are you?", "how are we?", "how is Yo?", "hy", "thanl", "how old are you?", "tell me how are yo"]) assert.equal(w(t)?.near, undefined, t);
  assert.deepEqual([slip("ab", "ab"), slip("ab", "ba"), slip("ab", "abc"), slip("ab", "ac"), slip("aa", "a"), slip("abcd", "badc")], [false, true, true, false, true, false]);
});
test("a phrase the dictionary explains by a greeting of its own is one too", () => { for (const [l, t] of [["spa", "¿Cómo estás?"], ["fra", "Ça va ?"], ["deu", "Wie geht's?"]]) { const h = wordFor(l, t).hears; assert.equal(h?.is, "greeting", t); assert.equal(h.whole, true, t); } });
// that a salute of hate is filed as a greeting is the dictionary's own word, and no name is kept here to bar it: whoever would give it back walks it first (penelope organs/meant.mjs `walked`; stands-for-pack.test.mjs)
test("FALSIFIER: an ordinary question is not a greeting", () => {
  for (const [l, t] of [["eng", "What?"], ["eng", "What's the matter?"], ["rus", "Чего?"]]) assert.ok(!wordFor(l, t).hears?.whole, `${l} ${t}`);
});
test("the phrase for a thing not known is one the dictionary explains as that and no more", () => { const L = JSON.parse(fs.readFileSync(new URL("../../tables/reply-words.json", import.meta.url), "utf8")).languages, has = Object.entries(L).filter(([, x]) => x.says?.unknown);
  assert.equal(L.rus.says.unknown.word, "не знаю"); assert.equal(L.tur.says.unknown.word, "bilmiyorum"); assert.equal(L.deu.says.unknown.word, "ich weiß nicht", "never \"was weiß ich\", which says it with a shrug: how would I know"); assert.equal(L.deu.says.unknown.translates, true); assert.notEqual(L.nld?.says?.unknown?.word, "je ne sais pas", "a phrase borrowed whole is another language's"); assert.ok(has.length > 0);
  for (const [code, x] of has) if (code !== "eng") for (const p of x.says.unknown.gloss.replace(/\([^)]*\)/g, "").split(/[;,:.!]/).map((g) => g.trim()).filter(Boolean)) assert.match(p, /^I (?:don['’]t|do not) know$/i, `${code}: ${x.says.unknown.gloss}`); }); // regex-ok: the dictionary's English glosses
test("where no entry is explained as it, the page's own translations: the form that is said, without a label, in the script the language is written in, or none", () => {
  const page = "{{trans-top|x}}\n* A: {{t|aa|[[un]] [[deux]]}} {{qualifier|informal, old}}, {{t+|aa|trois}}\n* B: {{t+|bb|知る|tr=x, y|alt=知りません}}\n*: Arabic: {{t|cc|بىل}}\n*: Cyrillic: {{t|cc|біл}}\n* D: {{t|dd|eins}} {{q|slang}}\n* E: {{t-needed|ee}}\n{{trans-bottom}}\n{{trans-top|other}}\n* A: {{t|aa|no}}\n{{trans-bottom}}", m = translated(page);
  assert.deepEqual(m.get("aa"), [{ word: "un deux", labelled: true }, { word: "trois", labelled: false }]); assert.equal(plainest(m.get("aa")), "trois"); assert.equal(plainest(m.get("bb")), "知りません"); assert.equal(plainest(m.get("cc"), usual(["жоқ", "алғыс", "ok"])), "біл"); assert.equal(plainest(m.get("cc"), "Latin"), null); assert.equal(plainest(m.get("dd")), null); assert.equal(m.has("ee"), false); assert.equal(translated("nothing").size, 0);
  const L = JSON.parse(fs.readFileSync(new URL("../../tables/reply-words.json", import.meta.url), "utf8")).languages; for (const [l, w] of [["nld", "ik weet het niet"], ["swa", "sijui"], ["jpn", "知りません"], ["kaz", "білмеймін"]]) if (L[l]?.says.unknown) assert.equal(L[l].says.unknown.word, w); assert.equal(L.tat?.says.unknown, undefined, "given in Latin letters, and Tatar is written in Cyrillic there");
});
