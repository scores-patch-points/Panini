#!/usr/bin/env node
// score-commercial.mjs: old and new parsers on the same held-out sentences (bank/COMMERCIAL-HELD-OUT.tsv, picked before training).
//   node scripts/score-commercial.mjs --models=<tsv: code, label, codec file, lexicon file or -> --held=<folder of held-out files> [--out=bank/COMMERCIAL-SCORES.tsv]
// Every model is loaded by today's reader and given the gold tokens. Punctuation is not counted. LAS compares relations without subtypes.
// "first1000": the first 1000 sentences with a whole tree; "tenth": every tenth of them (index mod 10 = 9), the trainer's own held-out rule.
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { parseConllu } from "../reader/kernel/eot-rich.js";
import { loadModel, analyse, loadLexiconFile } from "../reader/adapters/text/ud-parser.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const arg = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const HELD = path.resolve(arg("held")), OUT = path.resolve(arg("out", path.join(ROOT, "bank/COMMERCIAL-SCORES.tsv")));
const tsv = (f) => fs.readFileSync(f, "utf8").trim().split("\n").map((l) => l.split("\t"));
const sets = tsv(path.join(ROOT, "bank/COMMERCIAL-HELD-OUT.tsv")).slice(1).map(([code, set, file, , sha, rule, source]) => {
  const bytes = fs.readFileSync(path.join(HELD, file));
  if (crypto.createHash("sha256").update(bytes).digest("hex") !== sha) throw new Error(`${file}: not the held-out bytes`);
  let s = parseConllu(bytes.toString("utf8")).filter((x) => x.tokens.length && x.tokens.every((t) => t.head !== null));
  s = rule === "tenth" ? s.filter((_, i) => i % 10 === 9) : rule === "first1000" ? s.slice(0, 1000) : s;
  return { code, set, source, sents: s };
});
const rows = [["code", "held-out set", "that set's treebank trained", "sentences", "words", "model", "UPOS", "UAS", "LAS"]];
const bare = (r) => String(r).split(":")[0];
for (const [code, label, file, lexFile] of tsv(path.resolve(arg("models")))) {
  const json = JSON.parse(zlib.gunzipSync(fs.readFileSync(file)).toString("utf8"));
  const lex = lexFile && lexFile !== "-" ? await loadLexiconFile(path.resolve(lexFile)) : null;
  const model = loadModel(json, { lex, clusters: null });
  for (const h of sets.filter((x) => x.code === code)) {
    let n = 0, up = 0, uas = 0, las = 0;
    for (const s of h.sents) { const got = analyse(model, s.tokens.map((t) => t.form)); s.tokens.forEach((g, k) => { if (g.upos === "PUNCT") return; const r = got[k]; n++; if (r.upos === g.upos) up++; if (r.head === g.head) { uas++; if (bare(r.deprel) === bare(g.deprel)) las++; } }); }
    const p = (a) => (100 * a / n).toFixed(1);
    rows.push([code, h.set, h.source, h.sents.length, n, label, p(up), p(uas), p(las)]);
    console.log(rows.at(-1).join("\t"));
  }
}
fs.writeFileSync(OUT, rows.map((r) => r.join("\t")).join("\n") + "\n");
