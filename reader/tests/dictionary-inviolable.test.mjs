// The dictionary answers for every read, or there is no read; and a word the treebank never saw is looked up before its neighbours are asked.
import test from "node:test"; import assert from "node:assert/strict"; import http from "node:http";
process.env.KHORA_NO_PHAROS_GATE = "1"; delete process.env.KHORA_ALLOW_DEGRADED;
const POS = { whined: ["verb"], buck: ["noun", "name"] }, seen = []; let drop = 0;
const door = http.createServer((q, r) => { let b = ""; q.on("data", (c) => (b += c)).on("end", () => { if (drop > 0) { drop--; q.socket.destroy(); return; } const { asks } = JSON.parse(b); r.end(JSON.stringify({ head: "test", answers: asks.map((a) => { seen.push(a); return a.op === "names" ? { surfaces: Object.fromEntries(a.surfaces.map((s) => [s, { written: a.lang === "xx" ? [] : [{ node: "n", kind: "lemma", of: [], pos: POS[s.toLowerCase()] ?? ["noun"] }] }])) } : { words: {} }; }) })); }); });
await new Promise((k) => door.listen(0, "127.0.0.1", k)); const URL_ = `http://127.0.0.1:${door.address().port}`; process.env.HL_DOOR = URL_;
const { readDocument, readForDoor, giverCode, codeOf } = await import("../reading.js"), { dictionaryWords } = await import("../adapters/text/dictionary-words.js"), { makeHyperlexicon } = await import("../organs/lexicon.js");
const TEXT = "Mr. Hale went to the harbour. He saw a boat there. The boat left at noon, and he watched it go.", read = (o) => readDocument(TEXT, { language: "en", minCharacters: 0, ...o });
test.after(() => door.close());

test("no read without the dictionary, through either door", async () => {
  await assert.rejects(read({ lexicon: false }), /read refused: the dictionary did not answer/);
  await assert.rejects(readForDoor(TEXT, { language: "en", lexicon: false }), /read refused/);
  await assert.rejects(read({ lexicon: makeHyperlexicon({ ask: async () => null }) }), /hyperlexicon_unanswered/);
  assert.ok((await read({ lexicon: false, allowDegraded: true })).gaps.some((g) => g.gap === "hyperlexicon_not_asked"));
});
test("a dictionary that holds none of the words is not an answer", async () => {
  await assert.rejects(readDocument(`${TEXT} Every sailor along the quiet northern shore remembered that morning well.`, { language: "en", lexicon: makeHyperlexicon({ lang: "xx", ask: async (b) => (await fetch(`${URL_}/v1/batch`, { method: "POST", body: JSON.stringify(b) })).json() }) }), /holds_none_of_these_words/);
});
test("words of no language are read as words it does not know, where the dictionary holds the language's own commonest words", async () => {
  const none = "Zqor vlim trask bnuel.".repeat(1), text = Array.from({ length: 30 }, (_, i) => `zq${String.fromCharCode(97 + (i % 26))}${String.fromCharCode(97 + ((i * 7) % 26))}rv`).join(" "), only = (held) => makeHyperlexicon({ ask: async (b) => ({ head: "test", answers: b.asks.map((a) => (a.op === "names" ? { surfaces: Object.fromEntries(a.surfaces.map((w) => [w, { written: held && ["the", "and", "of"].includes(w.toLowerCase()) ? [{ node: "n", kind: "lemma", of: [], pos: ["noun"] }] : [] }])) } : { words: {} })) }) });
  assert.ok((await readDocument(`${none} ${text}.`, { language: "en", minCharacters: 0, lexicon: only(true) })).eot); await assert.rejects(readDocument(`${none} ${text}.`, { language: "en", minCharacters: 0, lexicon: only(false) }), /holds_none_of_these_words/);
});
test("a question lost on a dead line is asked again", async () => { drop = 1; const w = await readDocument("A walrus surfaced beside the jetty.", { language: "en" }); assert.equal(drop, 0); assert.equal((w.gaps ?? []).some((g) => g.gap === "hyperlexicon_unanswered"), false); });
test("a language the reader's own table lacks is asked under its standard code", () => assert.deepEqual(["cat", "epo", "hun", "afr", "tel", "eng", "cmn"].map(giverCode), ["ca", "eo", "hu", "af", "te", "en", "zh"]));
// a held codec with no word-class file beside it has no stem in the reader's table (Haitian Creole, Nigerian Pidgin, Persian, Swahili on some installs): it was given NO code, so a creole was read with no dictionary
test("a language with no stem in the reader's table is still asked under its standard code", () => assert.deepEqual(["hat", "pcm", "pes", "swh"].map(giverCode), ["ht", "pcm", "fa", "sw"]));
test("the dictionary classes only what the treebank never saw", async () => {
  const posPrior = { forms: { softly: { ADV: 9 }, buck: { VERB: 2 } } }, { posPrior: p, report } = await dictionaryWords("Buck whined softly.", makeHyperlexicon({ ask: async (b) => (await fetch(`${URL_}/v1/batch`, { method: "POST", body: JSON.stringify(b) })).json() }), { posPrior, language: "en" });
  assert.deepEqual(p.forms.whined, { VERB: 1 }); assert.deepEqual(p.forms.buck, { VERB: 2 }); assert.equal(posPrior.forms.whined, undefined); assert.equal(report.known, 1);
});
test("a language the dictionary files under another code is asked under that one", () => assert.deepEqual(["tgl", "hrv", "gug", "yue", "wuu"].map(giverCode), ["tl", "sh", "gug", "zh", "zh"]));
// the codes are on the record (tables/language-codes.json), measured the same way for each language: Bosnian and Serbian were asked under codes that hold less than the one they are filed under
test("a code is looked up on the record, and a language not recorded is said to be so", () => { assert.deepEqual(["bos", "srp", "dan"].map(giverCode), ["sh", "sh", "da"]); assert.equal(codeOf("dan", "iso639-1"), "da"); assert.equal(codeOf("dan", "zenodotus-udhr"), "dan"); assert.equal(codeOf("zzz", "wiktionary-en"), undefined); });
