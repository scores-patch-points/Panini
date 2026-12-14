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
