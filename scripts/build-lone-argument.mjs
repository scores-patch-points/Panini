#!/usr/bin/env node
// build-lone-argument.mjs: counts tables/lone-argument.json from a language's trees (reader/adapters/text/ud-parser.js loneDoer). Nothing is fitted and no word is typed:
//   for a finite verb that is its sentence's root, is no command, has no helper and has ONE noun or name as its only argument: by that word's sort and the side it stands on ("PROPN|before"),
//   [how often it is the subject, how often the object]
//   node scripts/build-lone-argument.mjs <stem> <treebank folder>
// Only trees whose licence allows release may be written (scripts/fitting-trees.mjs).
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url"; import { fittingTrees, permitted } from "./fitting-trees.mjs"; import { loneArgument } from "../reader/adapters/text/ud-parser.js";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), [stem, dir] = process.argv.slice(2); if (!stem || !dir) { console.error("usage: node scripts/build-lone-argument.mjs <stem> <treebank folder>"); process.exit(2); }
const FT = fittingTrees(dir), T = {}; let n = 0;
for (const b of FT.count.split(/\n\n+/)) { const rows = b.split("\n").filter((l) => /^\d+\t/.test(l)).map((l) => { const c = l.split("\t"); return { id: +c[0], form: c[1], upos: c[3], feats: c[5], head: +c[6], deprel: c[7] }; }); if (!rows.length) continue; n++;   // regex-ok: CoNLL-U
  const x = loneArgument(rows); if (x) (T[x.key] ??= [0, 0])[x.rel === "obj" ? 1 : 0]++; }
if (!permitted(FT.licence)) { console.error(`${FT.name}: ${FT.licence}: not written`); process.exit(1); }
const out = path.join(ROOT, "tables/lone-argument.json"), all = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, "utf8")) : { schema: "LoneArgument@1", what: "for each language, counted from its trees: the one noun or name that is a finite root verb's only argument, by its sort and side -> [subject, object]", languages: {} };
all.languages[stem] = { places: Object.fromEntries(Object.entries(T).sort()), from: `${FT.name}: ${FT.parts.count} (${n} sentences)`, licence: FT.licence }; all.languages = Object.fromEntries(Object.entries(all.languages).sort()); fs.writeFileSync(out, JSON.stringify(all) + "\n"); console.log(stem, JSON.stringify(all.languages[stem]));
