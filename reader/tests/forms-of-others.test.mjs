// THE DICTIONARY'S READING BEFORE THE PARSER'S GUESS (word-sorts.js formsOfOthers, sortsReader; 2026-12-24). A form the dictionary enters as a form of another word ("art" of "be", "hath" of "have", "wuz" of
// "was", "dat" of "that") is read as that word, and the row keeps the word as written. Units on a toy; then a ratchet by the real English codec where this machine holds it, with the dictionary's answers kept
// as a fixture (data/old-forms-dictionary.json): 30 pairs the fix was shaped on, 20 written after it and run once, 15 sentences where the same letters are an ordinary word and must stand.
// A pair holds when the old sentence gets the sorts of its ordinary partner, word for word. Floors as measured; before the fix the first two were 6 and 5 by the full frame.
import test from "node:test"; import assert from "node:assert/strict"; import { readFileSync } from "node:fs";
import { formsOfOthers, sortsReader, sortTable, baseVerb } from "../adapters/text/word-sorts.js";
const fixture = JSON.parse(readFileSync(new URL("./data/old-forms-dictionary.json", import.meta.url), "utf8")).entries, lexicon = { get: (w) => fixture[w] ?? null, want: async () => {} };
const toy = { lexicon: { form: { "be|AUX": "be\t_", "be|VERB": "be\t_", "art|NOUN": "art\t_", "gallon|NOUN": "gallon\t_" } } }, CL = ["NOUN", "VERB", "AUX"], TT = { sorts: { verb: { VERB: 0.98, NOUN: 0.02 }, noun: { NOUN: 1 } } };
test("a form of another word is offered in the sorts its entry may be and the trees read the other word in; a helper is a verb", () => { const o = formsOfOthers(toy, lexicon, TT, CL)("art"); assert.equal(o.length, 1); assert.equal(o[0].of, "be"); assert.deepEqual(o[0].sorts.sort(), ["AUX", "VERB"]); });
test("a word with no such entry, and one whose other word the trees never met is offered that word's lemma and no sort", () => { const o = formsOfOthers(toy, lexicon, TT, CL); assert.equal(o("zzzq").length, 0); const h = o("hath").find((x) => x.of === "have"); assert.ok(h.may.includes("VERB")); assert.equal(h.all.length + h.sorts.length, 0); });
test("a verb's own entry that is no form of another verb is a base form", () => { const d = { sing: [{ kind: "lemma", pos: ["verb"] }], sings: [{ kind: "form-of", pos: ["verb"], senses: [{ of: "sing" }] }] }, b = baseVerb({ get: (w) => d[w] ?? null }); assert.equal(b("sing"), true); assert.equal(b("sings"), false); assert.equal(b("xyz"), false); });

const { rowsOfFor } = await import("../reading.js"); let p = null; try { p = await rowsOfFor("eng"); } catch { p = null; }
const model = p && !p.gap && p.grammar?.model?.predicate && sortTable().languages.eng ? p.grammar.model : null, skip = model ? false : "the English codec is not on this machine";
const cut = (s) => s.match(/[\p{L}'’]+|[^\s\p{L}'’]/gu), set = readFileSync(new URL("./data/old-forms.tsv", import.meta.url), "utf8").split("\n").filter(Boolean).map((l) => l.split("\t"));   // regex-ok: cuts a test sentence into words and marks, not a reading
const FLOOR = { "built-from": 20, "held-out": 13 };   // of 30 and 20, by the PUBLISHED English reader; a reader with a relearned tagger, not published, measured 24 and 18. The floor is what every machine can reach
test("old and dialect forms: the sentence gets the sorts of its ordinary partner, and ordinary words stand", { skip }, async () => {
  const sents = set.flatMap(([a, b]) => [cut(a), ...(b ? [cut(b)] : [])]), read = await sortsReader(model, sents, { stem: "eng", lexicon }), got = { "built-from": 0, "held-out": 0 };
  for (const [a, b, part] of set) { const A = read(cut(a)); if (part === "must-stand") { assert.equal(A.readAs, undefined, `"${a}" is ordinary and stands as written`); continue; } const B = read(cut(b)); got[part] += A.length === B.length && [...A].every((t, i) => t === B[i]) ? 1 : 0; }
  for (const k in FLOOR) assert.ok(got[k] >= FLOOR[k], `${k}: ${got[k]} pairs with one reading, the floor is ${FLOOR[k]}`);
});
test("the word as written is kept, and the row says whose form it is", { skip }, async () => {
  // "hath": every English reader tried needs the dictionary for it. ("art" the published reader already reads as a helper of "be" on its own, so its row names no other word.)
  const forms = cut("He hath a daughter."), read = await sortsReader(model, [forms], { stem: "eng", lexicon }), rows = p.grammar.rowsOf("He hath a daughter.", { sorts: read });
  const hath = rows.find((r) => r.form === "hath"); assert.equal(hath.lemma, "have"); assert.equal(hath.formOf, "have"); assert.ok(["AUX", "VERB"].includes(hath.upos)); assert.equal(rows.find((r) => r.form === "daughter").formOf, undefined);
  const art = p.grammar.rowsOf("Thou art a villain.", { sorts: await sortsReader(model, [cut("Thou art a villain.")], { stem: "eng", lexicon }) }).find((r) => r.form === "art"); assert.equal(art.lemma, "be"); assert.ok(["AUX", "VERB"].includes(art.upos));
});
