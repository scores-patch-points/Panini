// date-marks.test.mjs — the date marks: a month of the pack's own list (not the modal), a year of the reader's own shape, nothing else changed.
import test from "node:test";
import assert from "node:assert/strict";
import { markDates } from "./date-marks.js";
import fs from "node:fs";
import { YEAR_SHAPE } from "./grammar-packs.js";
import { iso1Of } from "../../the-fold/language-grammar.js";

const R = (id, form, upos, feats = "_", extra = {}) => ({ id, form, lemma: form.toLowerCase(), upos, feats, head: 0, deprel: "dep", ...extra });
const strip = (rows) => rows.map((r) => { const f = (r.feats === "_" ? [] : r.feats.split("|")).filter((x) => !x.startsWith("Calendar=")); return { ...r, feats: f.length ? f.join("|") : "_" }; });
const SENT = [R(1, "on", "ADP"), R(2, "April", "PROPN", "Number=Sing"), R(3, "30", "NUM", "NumForm=Digit|NumType=Card"), R(4, "1955", "NUM", "NumForm=Digit|NumType=Card"), R(5, "may", "AUX", "VerbForm=Fin"), R(6, "5.7", "NUM", "NumForm=Digit|NumType=Card"), R(7, "million", "NUM", "NumForm=Word"), R(8, "May", "NOUN", "Number=Sing")];

test("a month noun or proper noun of the pack's list and a digit year of the reader's shape are marked; the modal, a day, a quantity and a number word are not", () => {
  const out = markDates(SENT, "en"), by = Object.fromEntries(out.map((r) => [r.id, r.feats]));
  assert.equal(by[2], "Calendar=Month|Number=Sing"); assert.equal(by[4], "Calendar=Year|NumForm=Digit|NumType=Card"); assert.equal(by[8], "Calendar=Month|Number=Sing");
  assert.equal(by[5], "VerbForm=Fin", "the modal may is an auxiliary, not a month"); assert.equal(by[3], "NumForm=Digit|NumType=Card", "a day number is not marked"); assert.equal(by[6], "NumForm=Digit|NumType=Card"); assert.equal(by[7], "NumForm=Word");
});

test("nothing else about a row changes: removing the Calendar feature restores the input exactly, and the input is not touched", () => {
  const before = JSON.stringify(SENT), out = markDates(SENT, "en");
  assert.equal(JSON.stringify(SENT), before, "the input rows are not mutated");
  assert.deepEqual(strip(out), SENT);
  assert.equal(out[0], SENT[0], "a row that is no date comes back as the same object");
});

test("an unknown language comes back as the same rows, not a guess; the pack's own month list decides the months, the year shape is the reader's for every language", () => {
  assert.equal(markDates(SENT, "zzz"), SENT, "an unknown language");
  const ja = Object.fromEntries(markDates(SENT, "ja").map((r) => [r.id, r.feats]));
  assert.equal(ja[2], "Number=Sing", "Japanese has a month list of its own (one entry): the English month word April is not in it");
  assert.equal(ja[4], "Calendar=Year|NumForm=Digit|NumType=Card", "a digit year is a year whatever the language: the shape is shared");
  assert.equal(markDates(null, "en"), null);
});

// a stem like "eng" is resolved to its pack through the language-names prior (language-grammar.js iso1Of), which lives in the priors home: without it the stem is not found and nothing is marked
test("a stem the reader holds finds the same pack as the pack key", { skip: !iso1Of("eng") && "the language-names prior is not in reach (set KHORA_PRIORS_DIR to a priors home)" }, () => {
  assert.deepEqual(markDates(SENT, "eng"), markDates(SENT, "en"));
  assert.ok(markDates(SENT, "eng").some((r) => /Calendar=Month/.test(r.feats)), "eng resolved to the English pack");
});

test("marking twice is marking once: a row that already carries a Calendar mark is left as it is", () => {
  const once = markDates(SENT, "en"); assert.deepEqual(markDates(once, "en"), once);
  const given = [R(1, "April", "PROPN", "Calendar=Year")]; assert.equal(markDates(given, "en")[0], given[0], "an existing mark is not overridden");
});

test("the year shape is one expression, shared with pointYear: 1000 to 2199 and no more; and its known false positive is documented, not hidden", () => {
  for (const y of ["1000", "1955", "2010", "2199"]) assert.ok(YEAR_SHAPE.test(y), y);
  for (const y of ["999", "2200", "19999", "55", "2o10", ""]) assert.ok(!YEAR_SHAPE.test(y), y);
  const res = markDates([R(1, "1559", "NUM", "NumForm=Digit")], "en")[0]; assert.match(res.feats, /Calendar=Year/, "a year-shaped number is marked even where it is a resolution number (known false positive)");
  assert.equal(markDates([R(1, "1955", "NUM", "NumForm=Word")], "en")[0].feats, "NumForm=Word", "only a digit number");
});

// the front door (Zenodotus read-core.mjs) stays page-safe, so what it imports must: the packs import nothing, and this module imports only the packs and language-grammar (which that door already loads)
test("page-safe: date-marks.js imports only the packs and language-grammar, and the packs import nothing", () => {
  const src = (f) => fs.readFileSync(new URL(f, import.meta.url), "utf8"), imports = (s) => [...s.matchAll(/^import .* from "([^"]+)";?$/gm)].map((m) => m[1]);
  assert.deepEqual(imports(src("./date-marks.js")).sort(), ["../../the-fold/language-grammar.js", "./grammar-packs.js"]);
  assert.deepEqual(imports(src("./grammar-packs.js")), [], "grammar-packs.js has no imports, so it loads in a page");
  assert.ok(!/from "node:/.test(src("./date-marks.js")), "no node: builtin");
});
