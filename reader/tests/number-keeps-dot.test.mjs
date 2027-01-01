// A NUMBER MAY KEEP ITS DOT (spans.js, 2027-01-01). The fault: "Johannes Brahms (* 7. Mai 1833 in Hamburg; † 3. April 1897 in Wien) war ..." was cut after "7." and "3.", and
// "20. listopadu 1942" after "20.": 200 of 1,533 Czech and 33 of 1,238 Basque sentences of 200 encyclopedia openings ended on a number and a dot (EXPLORATORY, 2027-01-01).
// The family, on wordings the mend was not built from, beside the cases that must still cut.
import test from "node:test"; import assert from "node:assert/strict";
import { splitSentences, numberDotOf } from "../adapters/text/spans.js";
const cut = (t, o) => splitSentences(t, o).map((x) => x.text);
// a measure as a treebank of a language that opens its sentences with a capital and writes days with a dot would give it
const S = (...forms) => ({ tokens: forms.map((form) => ({ form })) });
const M = numberDotOf([S("Dne", "3", ".", "května", "přišel", "."), S("Dne", "9", ".", "května", "odešel", "."), S("Am", "4.", "Juli", "kam", "er", "."), S("Am", "9.", "Juli", "ging", "er", "."), S("Es", "war", "1950", "."), S("Juli", "ist", "warm", ".")]);
test("the measure: how sentences open, and the words a number's dot goes on into", () => {
  assert.deepEqual(M.opens, { upper: 6, lower: 0 }); assert.deepEqual(M.seen, { inside: 4, atEnd: 1 }); assert.deepEqual(M.after.Juli, [2, 1]); assert.deepEqual(M.after["května"], [2, 0]);
  assert.equal(numberDotOf([S("Am", "4.", "Juli", "."), S("Juli", "."), S("Juli", "."), S("Am", "5.", "Juli", ".")]).after.Juli, undefined, "a word that opens sentences as often is not kept"); });
test("inside a bracket that closes, a number's dot goes on, in any language and with no measure", () => {
  assert.deepEqual(cut("Clara Schumann (* 13. September 1819 in Leipzig; † 20. Mai 1896 in Frankfurt) war eine Pianistin. Sie spielte viel."), ["Clara Schumann (* 13. September 1819 in Leipzig; † 20. Mai 1896 in Frankfurt) war eine Pianistin.", "Sie spielte viel."]);
  assert.equal(cut("Bedřich Smetana (2. března 1824 Litomyšl – 12. května 1884 Praha) byl skladatel.").length, 1);
  assert.equal(cut("Ady Endre (Érmindszent, 1877. november 22. – Budapest, 1919. január 27.) költő volt.").length, 1, "a year and a day, each with its dot");
  assert.equal(cut("Er wurde am 7.\u00a0Mai geboren (siehe 3.\u00a0Kapitel dort).").length, 1 + 1, "a no-break space is a space: the bracket's number goes on; the one outside it, with no measure, is still a stop"); });
test("before a small letter, where the language's sentences open with a capital", () => {
  assert.deepEqual(cut("Narodila se 14. října 1890 v Brně. Zemřela tam.", { numberDot: M }), ["Narodila se 14. října 1890 v Brně.", "Zemřela tam."]);
  assert.equal(cut("Bitva skončila 2. prosince a vojsko odešlo.", { numberDot: M }).length, 1); });
test("before a word the treebank shows numbers going on into", () => { assert.deepEqual(cut("Am 4. Juli kam sie an. Am 9. Juli fuhr sie ab.", { numberDot: M }), ["Am 4. Juli kam sie an.", "Am 9. Juli fuhr sie ab."]); });
test("what must still be cut", () => {
  assert.deepEqual(cut("He landed in 1969. We came in peace."), ["He landed in 1969.", "We came in peace."], "no measure: a number's dot is a stop");
  assert.deepEqual(cut("Es geschah 1950. Danach kam nichts.", { numberDot: M }), ["Es geschah 1950.", "Danach kam nichts."], "a word never met after a number's dot: a stop");
  assert.deepEqual(cut("Das war am 7.\nJuli kam spaeter.", { numberDot: M }), ["Das war am 7.", "Juli kam spaeter."], "a line break after the dot is a boundary");
  assert.deepEqual(cut("It cost 3.14 dollars. It was the 7.5. edition."), ["It cost 3.14 dollars.", "It was the 7.5.", "edition."], "a decimal and a date are not asked about: as before");
  assert.deepEqual(cut("call them at 303-832-8160. they have not heard from you.", { numberDot: M }), ["call them at 303-832-8160.", "they have not heard from you."], "the end of a longer run of numbers is not a number by itself (one true end lost on treebank text before this)");
  assert.deepEqual(cut("Probíhal v letech 1961–1972. potom skončil.", { numberDot: M }), ["Probíhal v letech 1961–1972.", "potom skončil."], "nor is the end of a span of years");
  assert.deepEqual(cut("He chose room 7 (of 12. The rest were shut."), ["He chose room 7 (of 12.", "The rest were shut."], "a bracket that never closes holds nothing open");
  assert.deepEqual(cut("Přišel v roce 1950. potom odešel.", { numberDot: { opens: { upper: 1, lower: 5 }, after: {} } }), ["Přišel v roce 1950.", "potom odešel."], "where sentences do not open with a capital, a small letter says nothing"); });
// THE SENTENCES WEIGHED ARE THE SENTENCES READ (reading.js weighSorts, 2027-01-01): the cut that weighs each word's sort was bare; it now takes the language's dotted words as the read's own cut does.
const { buildPriors, abbreviationsFor } = await import("../the-fold/read-core.mjs");
test("a language's dotted words keep a sentence whole: the same cut for weighing as for reading", () => {
  const t = "Robert Downey Sr. made films for Warner Bros. Pictures in 1970. He died later. Sammy Davis Jr. sang.", pr = buildPriors({ stem: "eng", dotted: { words: ["Sr.", "Jr.", "Bros."] } });
  assert.equal(cut(t).length, 6, "bare, as weighSorts cut it before: every dotted word ends a sentence");
  assert.deepEqual(cut(t, { abbreviations: abbreviationsFor(t, { priors: pr }).set }), ["Robert Downey Sr. made films for Warner Bros. Pictures in 1970.", "He died later.", "Sammy Davis Jr. sang."]); });
