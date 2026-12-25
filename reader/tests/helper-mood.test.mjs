// helper-mood.test.mjs — reading/helper-mood.mjs and its table. A helper is listed only if no token of it writes a mood, in a language that writes the indicative,
// from treebanks whose licence allows it; its hedge mark is the grammar pack's and nothing else. The words below are fixtures of a made-up treebank.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { PACKS } from "../adapters/text/grammar-packs.js";
import { stemOf } from "../the-fold/language-grammar.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const table = JSON.parse(fs.readFileSync(path.join(ROOT, "tables", "helper-mood.json"), "utf8"));

test("the table's hedge marks are the packs' own: a pack changed without the table re-counted is caught here", () => {
  assert.equal(table.schema, "HelperMood@1");
  for (const [code, row] of Object.entries(table.languages)) for (const [lemma, h] of Object.entries(row.helpers)) {
    assert.ok(h.finite > 0, `${code} ${lemma}: listed with no token`);
    assert.equal(h.hedge, row.pack ? PACKS[row.pack].modal.has(lemma) : null, `${code} ${lemma}`);
  }
});

const needs = stemOf("en") ? false : "no English priors (KHORA_PRIORS_DIR): the script names a pack's language through them";

test("counted from a treebank: one mooded sighting keeps a helper out; a licence, a language without the indicative and a missing pack are each honoured", { skip: needs }, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "helper-mood-"));
  const row = (id, lemma, upos, feats) => [id, lemma, lemma, upos, "_", feats, id === 1 ? 0 : 1, id === 1 ? "root" : "aux", "_", "_"].join("\t");
  const bank = (name, lines) => { fs.mkdirSync(path.join(dir, name)); fs.writeFileSync(path.join(dir, name, "a.conllu"), `# sent\n${lines.join("\n")}\n\n`); };
  const fin = "VerbForm=Fin", ind = "Mood=Ind|VerbForm=Fin";
  bank("UD_English-Fake", [row(1, "go", "VERB", ind), row(2, "shall", "AUX", fin), row(3, "may", "AUX", fin), row(4, "might", "AUX", fin), row(5, "might", "AUX", ind), row(6, "be", "AUX", ind)]);
  bank("UD_Marathi-Fake", [row(1, "v", "VERB", ind), row(2, "h", "AUX", fin)]);
  bank("UD_Japanese-Fake", [row(1, "v", "VERB", "VerbForm=Fin"), row(2, "h", "AUX", fin)]);
  bank("UD_Polish-Closed", [row(1, "v", "VERB", ind), row(2, "h", "AUX", fin)]);
  const licence = { "UD_English-Fake": "CC BY-SA 4.0", "UD_Marathi-Fake": "CC BY 4.0", "UD_Japanese-Fake": "CC BY-SA 4.0", "UD_Polish-Closed": "CC BY-NC-SA 4.0" };
  fs.writeFileSync(path.join(dir, "INVENTORY.tsv"), ["h", ...Object.entries(licence).map(([n, l]) => [n, "", "", "", "", "", "", l].join("\t"))].join("\n"));
  fs.writeFileSync(path.join(dir, "codecs.json"), JSON.stringify({ codecs: { eng: { treebank: "UD_English-X" }, mar: { treebank: "UD_Marathi-X" }, jpn: { treebank: "UD_Japanese-X" }, pol: { treebank: "UD_Polish-X" } } }));
  execFileSync(process.execPath, [path.join(ROOT, "reading", "helper-mood.mjs"), dir, path.join(dir, "codecs.json"), path.join(dir, "out.json")], { stdio: "pipe" });
  const out = JSON.parse(fs.readFileSync(path.join(dir, "out.json"), "utf8"));
  assert.deepEqual(Object.keys(out.languages), ["eng", "mar"], "Japanese never writes the indicative here; Polish's licence is withheld");
  assert.deepEqual(out.languages.eng.helpers, { may: { finite: 1, hedge: true }, shall: { finite: 1, hedge: false } });
  assert.deepEqual(out.languages.mar, { pack: null, treebanks: [{ name: "UD_Marathi-Fake", licence: "CC BY 4.0" }], helpers: { h: { finite: 1, hedge: null } } });
});

// THE TABLE IS READ BY THE READER (2026-12-24; ud-parser.js helperMoods). Before, no file under reader/ opened it and the row of a predicate carried by "can", "must", "will", "should" said nothing of it.
const { helperMoods } = await import("../adapters/text/ud-parser.js");
const hrow = (id, form, upos, head, deprel, feats = "_") => ({ id, form, lemma: form.toLowerCase(), upos, feats, head, deprel }), H = { may: { finite: 9, hedge: true }, must: { finite: 9, hedge: false } };
test("the predicate a mood-less helper carries says so on its row: which helper, and the table's hedge flag; no row is added and the helper's own row is left as it was", () => {
  const rows = [hrow(1, "Rivers", "NOUN", 3, "nsubj"), hrow(2, "may", "AUX", 3, "aux", "VerbForm=Fin"), hrow(3, "rise", "VERB", 0, "root", "VerbForm=Inf"), hrow(4, "and", "CCONJ", 5, "cc"), hrow(5, "fall", "VERB", 3, "conj", "VerbForm=Inf")], out = helperMoods(H, rows);
  assert.deepEqual(out[2].helperMood, { helper: 2, hedge: true }); assert.deepEqual(out[4].helperMood, { helper: 2, hedge: true, shared: 3 }); assert.equal(out.length, 5); assert.equal(out[1], rows[1]); assert.equal(out[0].helperMood, undefined);
});
test("a joined verb that is finite, or has a finite helper of its own, does not share; a helper that writes a mood, or that the table does not list, marks nothing; with no table the rows are untouched", () => {
  const fin = [hrow(1, "may", "AUX", 2, "aux", "VerbForm=Fin"), hrow(2, "rise", "VERB", 0, "root", "VerbForm=Inf"), hrow(3, "fell", "VERB", 2, "conj", "Mood=Ind|VerbForm=Fin")]; assert.equal(helperMoods(H, fin)[2].helperMood, undefined);
  const own = [hrow(1, "may", "AUX", 2, "aux", "VerbForm=Fin"), hrow(2, "rise", "VERB", 0, "root", "VerbForm=Inf"), hrow(3, "must", "AUX", 4, "aux", "VerbForm=Fin"), hrow(4, "fall", "VERB", 2, "conj", "VerbForm=Inf")]; assert.deepEqual(helperMoods(H, own)[3].helperMood, { helper: 3, hedge: false });
  const mooded = [hrow(1, "does", "AUX", 2, "aux", "Mood=Ind|VerbForm=Fin"), hrow(2, "rise", "VERB", 0, "root", "VerbForm=Inf")]; assert.equal(helperMoods(H, mooded)[1].helperMood, undefined);
  const unlisted = [hrow(1, "wull", "AUX", 2, "aux", "VerbForm=Fin"), hrow(2, "rise", "VERB", 0, "root", "VerbForm=Inf")]; assert.equal(helperMoods(H, unlisted)[1].helperMood, undefined); assert.equal(helperMoods(null, fin), fin);
});
const { rowsOfFor: rowsOfForHM } = await import("../reading.js"); let hm = null; try { hm = await rowsOfForHM("eng"); } catch { hm = null; } const realHM = hm && !hm.gap && hm.grammar?.model?.helperMood ? hm : null;
test("read by the English codec: the row of what is said of someone under a mood-less helper carries the mark (built from the first two; the others were written before they were run)", { skip: realHM ? false : "the English codec is not on this machine" }, () => {
  const mark = (s, w) => realHM.rowsOf(s).find((x) => x.form === w)?.helperMood ?? null;
  assert.ok(mark("You can go now.", "go")); assert.ok(mark("The rivers may rise and fall.", "fall")?.shared);
  const held = [["You must be patient.", "patient"], ["She will write tomorrow.", "write"], ["They should leave and rest.", "rest"], ["We shall see.", "see"], ["It might rain.", "rain"]], got = held.filter(([s, w]) => mark(s, w)).length;
  assert.ok(got >= 4, `held-out: ${got} of 5 carry the mark; the floor is 4, as measured on 2026-12-24 ("rest" is not read as a joined verb)`);
  for (const [s, w] of [["You are patient.", "patient"], ["She wrote yesterday.", "wrote"], ["He did not go.", "go"], ["They have left.", "left"]]) assert.equal(mark(s, w), null, s);
});
