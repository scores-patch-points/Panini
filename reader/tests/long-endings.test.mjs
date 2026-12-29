// long-endings.test.mjs: a word never met is read by its longest counted ending of four to six letters (ud-parser.js longEnding; tables/long-endings.json, scripts/build-long-endings.mjs)
import test from "node:test"; import assert from "node:assert/strict"; import { readFileSync } from "node:fs"; import { longEnding } from "../adapters/text/ud-parser.js";
const T = { endings: { "madı|VERB": "Polarity=Neg|Tense=Past", "amadı|VERB": "Mood=Pot|Polarity=Neg|Tense=Past", "ların|NOUN": "Case=Gen|Number=Plur", "yken|ADV": "" } };
test("the longest counted ending of the word's own class gives its features; a shorter word, another class and no table give nothing", () => {
  assert.deepEqual(longEnding(T, "Yapamadı", "VERB"), { ending: "amadı", feats: "Mood=Pot|Polarity=Neg|Tense=Past" }); assert.deepEqual(longEnding(T, "gelmadı", "VERB"), { ending: "madı", feats: "Polarity=Neg|Tense=Past" });
  assert.equal(longEnding(T, "madı", "VERB"), null, "the ending must leave something before it"); assert.equal(longEnding(T, "yapamadı", "NOUN"), null); assert.equal(longEnding(null, "yapamadı", "VERB"), null); assert.equal(longEnding(T, "evdeyken", "ADV").feats, "");
});
test("the table: what is kept proved itself on the weighing part against the short endings; each language says its trees and a licence that may be released", () => {
  const t = JSON.parse(readFileSync(new URL("../../tables/long-endings.json", import.meta.url), "utf8")); assert.equal(t.schema, "LongEndings@1"); assert.ok(t.builder && t.least > 0 && t.share > 0.5 && t.different > 1 && t.marks > 0 && t.right > 0.5);
  for (const [stem, l] of Object.entries(t.languages)) { assert.match(l.licence, /^CC (BY|BY-SA|0) ?\d?/, stem); assert.ok(l.from && l.words > 0, stem); if (!l.endings) continue;   // regex-ok: a licence tag
    const w = l.weighed; assert.ok(w && w.marked >= t.marks && w.right >= t.right * w.marked && w.right > w.short, `${stem} is kept without having proved itself`);
    for (const [k, f] of Object.entries(l.endings)) { assert.match(k, /^.{4,6}\|[A-Z]+$/u, k); assert.equal(f, f.split("|").sort().join("|"), `${stem} ${k}: features in order`); } }   // regex-ok: our own key
});
