// "Är Bruno trogen ?": a name hung as a possessor with no possessive ending is the one it is said of, in a language whose trees mark possessors
import { test } from "node:test"; import assert from "node:assert/strict"; import { readFileSync } from "node:fs"; import { unmarkedPossessor } from "../adapters/text/ud-parser.js";
const L = JSON.parse(readFileSync(new URL("../../tables/short-sayings.json", import.meta.url), "utf8")).languages;
const rows = (...R) => R.map(([form, upos, feats, head, deprel], i) => ({ id: i + 1, form, lemma: form, upos, feats, head, deprel })), rel = (short, R) => unmarkedPossessor(short, R).map((r) => r.deprel).join(" ");
const bruno = rows(["Är", "AUX", "Mood=Ind", 3, "cop"], ["Bruno", "PROPN", "Case=Nom", 3, "nmod:poss"], ["trogen", "NOUN", "Case=Nom", 0, "root"], ["?", "PUNCT", "_", 3, "punct"]);
test("the unmarked possessor is the subject", () => assert.equal(rel(L.swe, bruno), "cop nsubj root punct"));
test("a marked possessor stays one, and so does one under a noun that is not the predicate", () => {
  assert.equal(rel(L.swe, rows(["Är", "AUX", "", 3, "cop"], ["Brunos", "PROPN", "Case=Gen", 3, "nmod:poss"], ["hund", "NOUN", "Case=Nom", 0, "root"])), "cop nmod:poss root");
  assert.equal(rel(L.swe, rows(["Är", "AUX", "", 4, "cop"], ["Anders", "PROPN", "Case=Nom", 3, "nmod:poss"], ["hund", "NOUN", "Case=Nom", 4, "nsubj"], ["trogen", "ADJ", "", 0, "root"])), "cop nmod:poss nsubj root");
});
test("with a subject already there, with no copula, or with two such words, nothing is changed", () => {
  for (const R of [rows(["Det", "PRON", "", 4, "nsubj"], ["är", "AUX", "", 4, "cop"], ["Bruno", "PROPN", "Case=Nom", 4, "nmod:poss"], ["hund", "NOUN", "", 0, "root"]), rows(["Bruno", "PROPN", "Case=Nom", 2, "nmod:poss"], ["hund", "NOUN", "", 0, "root"]), rows(["Är", "AUX", "", 4, "cop"], ["Bo", "PROPN", "Case=Nom", 4, "nmod:poss"], ["Ek", "PROPN", "Case=Nom", 4, "nmod:poss"], ["trogen", "NOUN", "", 0, "root"])]) assert.equal(unmarkedPossessor(L.swe, R), R);
});
test("a language whose trees do not mark possessors so, or were not counted, is left alone", () => { for (const s of [L.eng, null, { possMark: [190, 603] }, { possMark: [0, 12] }]) assert.equal(unmarkedPossessor(s, bruno), bruno); });
test("each count says which trees it was made from", () => { for (const c of ["swe", "fin"]) { const e = L[c]; assert.ok(e.possMark[1] > 9 * e.possMark[0] && e.from && e.commit.length === 40 && e.sha256.length === 64 && e.licence === "CC BY-SA 4.0"); } });
