// eot-rich-roles — a role a labeller read travels through the EOT meaning layer and back; a row with no role is carried exactly as before.
import { test } from "node:test";
import assert from "node:assert/strict";
import { toEot, annotationFromMeaning } from "./eot-rich.js";

const row = (id, form, upos, head, deprel, extra = {}) => ({ id, form, lemma: form, upos, feats: "", head, deprel, ...extra });
const sent = (tokens) => ({ tokens, lines: [], text: tokens.map((t) => t.form).join(" "), multi: [] });
const labelled = [
  row(1, "gave", "VERB", 0, "root", { panini: "kriyā", karaka: null, karakaVia: "relation:root" }),
  row(2, "Tom", "PROPN", 1, "iobj", { panini: "sampradāna", karaka: "sampradāna", karakaVia: "relation:iobj" }),
  row(3, "to", "ADP", 2, "case", { panini: "vibhakti", karaka: null }),
  row(4, "book", "NOUN", 1, "obj", { panini: "karman", karaka: "karman", karakaContested: ["adhikaraṇa"] }),
];

test("a role is carried on its arc and on its marker", () => {
  const m = toEot(sent(labelled), { language: "en" }).meaning;
  const arc = (rel) => m.arcs.find((a) => a.rel === rel);
  assert.equal(arc("iobj").karaka, "sampradāna"); assert.equal(arc("obj").karaka, "karman"); assert.equal(arc("root").panini, "kriyā");
  assert.deepEqual(arc("obj").karakaContested, ["adhikaraṇa"]); assert.equal(arc("iobj").karakaVia, "relation:iobj");
  assert.equal(m.markers.find((x) => x.lemma === "to").panini, "vibhakti");
});

test("the rows rebuilt from the meaning layer have the same roles", () => {
  const back = annotationFromMeaning(toEot(sent(labelled), { language: "en" }));
  const by = Object.fromEntries(back.map((r) => [r.lemma, r]));
  assert.equal(by.Tom.karaka, "sampradāna"); assert.equal(by.book.karaka, "karman"); assert.equal(by.to.panini, "vibhakti"); assert.equal(by.gave.panini, "kriyā");
});

test("rows with no role carry no role field at all", () => {
  const bare = labelled.map(({ panini, karaka, karakaVia, karakaContested, ...t }) => t);
  const rec = toEot(sent(bare), { language: "en" });
  for (const x of [...rec.meaning.arcs, ...rec.meaning.markers, ...annotationFromMeaning(rec)]) for (const k of ["panini", "karaka", "karakaVia", "karakaContested"]) assert.ok(!(k in x), k);
});
