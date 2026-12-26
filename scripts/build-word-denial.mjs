#!/usr/bin/env node
// build-word-denial.mjs: counts tables/word-denial.json from a language's trees (reader/adapters/text/word-denial.js). Nothing is fitted and no word is typed:
//   word      for each form (lowered) of a class in which the trees deny a word at least once (Polarity=Neg): how often it stood [with no polarity, positive, denied]
//   verbForm  for verbs and helpers, the same by the verb form the trees give them ("VERB|Fin"; "VERB|" for none)
// The letters are not filed: the reader adds the forms up by their first and last letters itself.
//   node scripts/build-word-denial.mjs <stem> <treebank folder> [--dealt]
// --dealt is the CONTROL, never shipped: each form's counts are dealt (seeded shuffle) among the forms of its class.
// Trees only through scripts/fitting-trees.mjs, the fit part (never dev or test); only a licence that allows release. A language whose trees deny no word is not written.
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
import { fittingTrees, permitted } from "./fitting-trees.mjs";
import { VERBS } from "../reader/adapters/text/word-denial.js";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), args = process.argv.slice(2), dealt = args.includes("--dealt"), [stem, dir] = args.filter((a) => !a.startsWith("--")), SEED = 20261226;
if (!stem || !dir) { console.error("usage: node scripts/build-word-denial.mjs <stem> <treebank folder> [--dealt]"); process.exit(2); }
const FT = fittingTrees(dir); if (!permitted(FT.licence)) { console.error(`${FT.name}: ${FT.licence}: not written`); process.exit(1); }
const count = (map, key, i) => { const c = map.get(key) ?? map.set(key, [0, 0, 0]).get(key); c[i]++; }, word = new Map(), verbForm = new Map(), denies = new Set(); let sentences = 0;
for (const block of FT.fit.split("\n\n")) { let any = false;
  for (const line of block.split("\n")) { if (!line || line[0] === "#") continue; const c = line.split("\t"); if (c[0].includes("-") || c[0].includes(".")) continue; any = true;
    const feats = c[5].split("|"), i = feats.includes("Polarity=Neg") ? 2 : feats.includes("Polarity=Pos") ? 1 : 0; if (i === 2) denies.add(c[3]);
    count(word, `${c[1].toLowerCase()}|${c[3]}`, i); if (VERBS.includes(c[3])) count(verbForm, `${c[3]}|${feats.find((f) => f.startsWith("VerbForm="))?.slice(9) ?? ""}`, i); }
  if (any) sentences++; }
if (!denies.size) { console.error(`${stem}: ${FT.name}: these trees mark no word as denied: not written`); process.exit(1); }
const classOf = (k) => k.slice(k.lastIndexOf("|") + 1), held = [...word].filter(([k]) => denies.has(classOf(k))).sort((a, b) => (a[0] < b[0] ? -1 : 1));
if (dealt) { let x = SEED; const rnd = () => (x = (Math.imul(x, 1664525) + 1013904223) >>> 0) / 4294967296; for (const u of [...denies].sort()) { const mine = held.filter(([k]) => classOf(k) === u), c = mine.map((e) => e[1]); for (let i = c.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [c[i], c[j]] = [c[j], c[i]]; } mine.forEach((e, i) => (e[1] = c[i])); } }
const entry = { word: Object.fromEntries(held), verbForm: Object.fromEntries([...verbForm].filter(([k]) => denies.has(k.slice(0, k.indexOf("|")))).sort((a, b) => (a[0] < b[0] ? -1 : 1))), from: `${FT.name}: fitting (${sentences} sentences)`, licence: FT.licence };
const out = path.join(ROOT, "tables/word-denial.json"), all = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, "utf8")) : { schema: "WordDenial@1", what: "for each language, counted from its trees: word = a form of a class in which words are denied (form|class) -> how often it stood [with no polarity, positive, denied]; verbForm = the same by a verb's or helper's form.", licence: "CC BY-SA 4.0 (counts from the trees named per language)", languages: {} };
all.languages[stem] = entry; all.languages = Object.fromEntries(Object.entries(all.languages).sort()); if (dealt) all.control = "DEALT: not a table to read with"; fs.writeFileSync(out, JSON.stringify(all) + "\n");
console.log(stem, FT.name, FT.licence, `${sentences} sentences`, [...denies].sort().join(","), `${held.length} forms`);
