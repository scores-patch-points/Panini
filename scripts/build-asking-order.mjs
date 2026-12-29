// build-asking-order.mjs: how often a sentence asks when the finite verb or helper of its main clause opens it and its subject stands after (reader/adapters/text/asking-order.js reads the shape; this counts it).
//   the class of that word, with "+" where something else stands before it -> [closed by a question mark, all]. The closing mark is the teacher here and nowhere else. A sentence with an asking word of its own is not counted.
//   node scripts/build-asking-order.mjs <stem> <treebank folder>[,<folder of the same language>…]
// Trees come only from scripts/fitting-trees.mjs (the train file; licence permitted; nothing held out). TYPED GAP: a language whose question mark is not one of the characters below (Greek).
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
import { fittingTrees, permitted } from "./fitting-trees.mjs"; import { openingOrder, asksByWord } from "../reader/adapters/text/asking-order.js";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), [stem, dir] = process.argv.slice(2); if (!stem || !dir) { console.error("usage: node scripts/build-asking-order.mjs <stem> <treebank folder>[,…]"); process.exit(2); }
export const ASKS = new Set(["?", "？", "؟", "՞", "⸮"]);   // closing characters across scripts, not words
const FT = fittingTrees(dir), rows = (b) => b.split("\n").filter((l) => /^\d+\t/.test(l)).map((l) => { const c = l.split("\t"); return { id: +c[0], form: c[1], upos: c[3], feats: c[5], head: +c[6], deprel: c[7] }; });   // regex-ok: CoNLL-U
const tr = FT.count.split(/\n\n+/).map(rows).filter((s) => s.length), order = {};   // regex-ok: CoNLL-U
for (const s of tr) { if (asksByWord(s)) continue; const k = openingOrder(s); if (!k) continue; const c = (order[k] ??= [0, 0]), last = s.findLast((r) => [...r.form].some((x) => ASKS.has(x))); c[1]++; if (last && s.slice(s.indexOf(last)).every((r) => r.upos === "PUNCT")) c[0]++; }
const entry = { order: Object.fromEntries(Object.entries(order).sort()), from: `${FT.name}: ${FT.parts.count} (${tr.length} sentences)`, licence: FT.licence };
if (!permitted(entry.licence)) { console.error(`${FT.name}: ${entry.licence}: not written`); process.exit(1); }
const out = path.join(ROOT, "tables/asking-order.json"), WHAT = "for each language, counted from the training trees its `from` names, released under the licence its `licence` names: of the sentences whose main clause has its finite verb (VERB) or helper (AUX) before its subject, opening the sentence or (\"+\") with something else first, and that hold no asking word: [closed by a question mark, all]. Recipe: node scripts/build-asking-order.mjs <stem> <treebank folder>";
const all = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, "utf8")) : { schema: "AskingOrder@1", what: WHAT, languages: {} };
all.what = WHAT; all.languages[stem] = entry; all.languages = Object.fromEntries(Object.entries(all.languages).sort()); fs.writeFileSync(out, JSON.stringify(all) + "\n"); console.log(stem, JSON.stringify(entry.order), entry.from);
