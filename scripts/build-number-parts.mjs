#!/usr/bin/env node
// build-number-parts.mjs: counts tables/number-parts.json from a language's fitting trees: whether its trees write "10 000" as ONE word or as two (reader/adapters/text/ud-tokenize.js numberPartsOf).
// Nothing is fitted and no language is named in code. The cutter keeps such a number whole where the trees do (numbersStayWhole); a language not here, or whose trees are few or divided, is cut as before.
// Where a language's treebanks disagree the counts stand together (give the folders joined by commas), so a divided language stays undecided: Czech is (PUD one word 11 of 11, PDT-C two words 6 of 6).
//   node scripts/build-number-parts.mjs <stem> <treebank folder>[,<folder>]
// Only trees whose licence allows release are handed out (scripts/fitting-trees.mjs), and never a held-out file.
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url"; import { fittingTrees } from "./fitting-trees.mjs"; import { parseConllu } from "../reader/kernel/eot-rich.js"; import { numberPartsOf } from "../reader/adapters/text/ud-tokenize.js";
const [stem, dir] = process.argv.slice(2); if (!stem || !dir) { console.error("usage: node scripts/build-number-parts.mjs <stem> <treebank folder>"); process.exit(2); }
const out = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../tables/number-parts.json"), FT = fittingTrees(dir), was = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, "utf8")).languages : {};
was[stem] = { ...numberPartsOf(parseConllu(FT.count)), from: `${FT.name}: ${FT.parts.count}`, licence: FT.licence };
fs.writeFileSync(out, JSON.stringify({ schema: "NumberParts@1", what: "for each language, counted from its fitting trees: how often a number whose thousands are parted by a space (\"10 000\") stands as one word (`whole`) and how often as two or more (`apart`)", builder: "scripts/build-number-parts.mjs", source: "Universal Dependencies treebanks, fitting files only (counts only), the treebank and its licence named for each language", licence: "CC BY-SA 4.0", languages: Object.fromEntries(Object.entries(was).sort()) }, null, 1) + "\n"); console.log(stem, JSON.stringify(was[stem]));
