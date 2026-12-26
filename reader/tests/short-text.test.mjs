// A short text is read like any other, and one that is left out says so: every text under 200 characters came back with nobody in it, no relations and nothing said.
import test from "node:test"; import assert from "node:assert/strict";
process.env.KHORA_NO_PHAROS_GATE = "1";
const { readWith, relationsFor } = await import("../the-fold/read-core.mjs"), { readToWeft } = await import("../the-fold/read-process.mjs"), { readCanonical } = await import("../the-fold/read-door-canonical.mjs");
const TEXTS = { eng: "The door was opened by Clara. Then Martin spoke to Clara.", deu: "Gestern kam Clara mit Martin nach Hause.", fra: "Hier soir, Claire parla avec Martin.", spa: "Ayer vino Clara con Martín a la casa.", hin: "कल क्लारा मार्टिन के साथ घर आई।" };
const gap = (w, g) => w.gaps.filter((x) => x.gap === g), bare = ({ ms, ...w }) => JSON.stringify(w);

for (const [language, text] of Object.entries(TEXTS)) test(`a short ${language} text is read as with no floor`, () => {
  assert.ok(text.length < 200); const w = readWith(text, { language });
  assert.equal(w.skipped, undefined); assert.equal(w.readCharacters, text.length); assert.equal(w.error, null);
  assert.equal(bare(w), bare(readWith(text, { language, minCharacters: 0 })));
});
test("the other front door has no floor either", () => { const w = readToWeft(TEXTS.eng, { language: "eng", allowDegraded: true }); assert.equal(w.skipped, undefined); assert.ok(w.cast.length); });
test("a text under the caller's own floor is skipped, and says so", () => {
  const w = readWith(TEXTS.eng, { language: "eng", minCharacters: 200 }); assert.equal(w.skipped, "too_short"); assert.deepEqual(w.cast, []);
  assert.deepEqual(gap(w, "too_short").map((g) => [g.characters, g.minCharacters]), [[TEXTS.eng.length, 200]]);
});
test("an empty text says so", () => { for (const t of ["", "  \n "]) { const w = readWith(t, { language: "eng" }); assert.equal(w.skipped, "empty_text"); assert.equal(gap(w, "empty_text").length, 1); } });
test("the door names a skip once", () => { const g = readCanonical("", { language: "eng", allowDegraded: true }).gaps.filter((x) => (x.reason ?? x.gap) === "empty_text"); assert.equal(g.length, 1); });
test("a text of one very short line is read; a heading beside prose is left out, and said", () => {
  assert.equal(relationsFor([{ text: "I saw Clara." }], { language: "eng" }).chunks.length, 1);
  const w = readWith(`Chapter One\n\n${TEXTS.eng}`, { language: "eng" }); assert.deepEqual(gap(w, "short_passages_not_related").map((g) => [g.passages, g.characters]), [[1, 11]]);
  assert.equal(gap(readWith(TEXTS.eng, { language: "eng" }), "short_passages_not_related").length, 0);
});
