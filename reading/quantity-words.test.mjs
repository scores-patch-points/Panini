// quantity-words.test.mjs — the recipe on a small made-up collection (invented language codes and forms), and the published table's own promises.
import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs";
import { ownMarks, sameText, GIVES, MIN_SENT } from "./quantity-words.mjs";
const e = (n, over = {}) => ({ n, Tot: 0, Neg: 0, Ind: 0, Dem: 0, Pol: 0, upos: { DET: n }, rel: { det: n }, ...over });
const tb = (name, code, writes, sameText = false) => ({ name, code, licence: "CC BY-SA 4.0", tokens: 1000, sentences: 100, sameText, writes: { Tot: 0, Neg: 0, Ind: 0, Dem: 0, Pol: 0, ...writes } });

test("own marks: a form takes the value its tokens carry; a treebank that never writes the value says nothing; two that disagree leave it out", () => {
  const C = { treebanks: [tb("A", "xxa", { Tot: 50, Ind: 50 }), tb("B", "xxa", {}), tb("C", "xxb", { Tot: 50, Ind: 50 }), tb("D", "xxb", { Tot: 50, Ind: 50 })],
    counts: { xxa: { omni: { A: e(10, { Tot: 10 }), B: e(500) }, rarus: { A: e(10, { Tot: 2 }) } }, xxb: { ambo: { C: e(30, { Tot: 30 }), D: e(4, { Ind: 4 }) } } }, same: {} };
  const { own, disputed } = ownMarks(C);
  assert.deepEqual(own.xxa.omni.PronType, { value: "Tot", source: "own", tokens: 10, marked: 10, classes: ["DET"] });
  assert.equal(own.xxa.rarus, undefined); assert.equal(own.xxb, undefined); assert.deepEqual(disputed.xxb.ambo, ["Tot"]);
});

test("same text: the languages that write the value vote per sentence, and a form of a language that does not write it takes it only beyond chance", () => {
  const ids = Array.from({ length: 200 }, (_, i) => `s${String(i).padStart(3, "0")}`), every = new Set(ids.filter((_, i) => i % 10 === 0));
  const marking = Object.fromEntries(ids.map((s) => [s, every.has(s) ? [["omnis", "DET", "Tot", 0], ["res", "NOUN", "", 0]] : [["res", "NOUN", "", 0]]]));
  // the language to learn: "tut" stands in the voted sentences, "lo" in every sentence, "rar" in too few
  const learner = Object.fromEntries(ids.map((s, i) => [s, [["lo", "DET", "", 0], ...(every.has(s) ? [["tut", "ADJ", "", 0]] : []), ...(i < MIN_SENT - 1 ? [["rar", "ADJ", "", 0]] : [])]]));
  const C = { treebanks: [tb("P1", "xxa", { Tot: 20 }, true), tb("P2", "xxb", { Tot: 20 }, true), tb("P3", "xxc", { Tot: 20 }, true), tb("P4", "xxd", {}, true)], counts: {}, same: { xxa: marking, xxb: marking, xxc: marking, xxd: learner } };
  const S = sameText(C);
  assert.deepEqual(Object.keys(S.same), ["xxd"]); assert.deepEqual(Object.keys(S.same.xxd), ["tut"]);
  assert.equal(S.same.xxd.tut.PronType.value, "Tot"); assert.equal(S.same.xxd.tut.PronType.source, "same-text"); assert.equal(S.same.xxd.tut.PronType.voted, 20);
});

test("the published table: every language names its treebanks and their licences, none non-commercial, and each value is one its source may give", () => {
  const T = JSON.parse(fs.readFileSync(new URL("../tables/quantity-words.json", import.meta.url), "utf8")); assert.equal(T.schema, "QuantityWords@1"); assert.equal(T.licence, "CC BY-SA 4.0"); assert.deepEqual(T.gives, GIVES);
  for (const [code, L] of Object.entries(T.languages)) { assert.ok(L.treebanks.length, code); for (const t of L.treebanks) assert.ok(t.licence && !t.licence.includes("NC") && !t.licence.includes("ND"), `${code} ${t.name}`);
    for (const f of Object.values(L.words)) for (const [feature, x] of Object.entries(f)) assert.ok(GIVES[x.source === "own" ? "own" : "same"].includes(feature === "Polarity" ? "Pol" : x.value), `${code} ${feature} ${x.value} ${x.source}`); }
});
