#!/usr/bin/env node
// tagger-again.mjs: the second pass of the release taggers-relearned-2026-12-25: the word-class tagger only, with no word list; the parser, the labels and the lemma list stay.
//   node scripts/tagger-again.mjs <codec file> <fitting file> <settings as JSON: seed, iterations, cap, prune, sentences; follows: a file of build-follows.mjs, if any>
// rebuild.mjs copies this file into the checkout of the pin's tagger commit and runs it there, so the imports are that commit's own reader.
import fs from "node:fs"; import zlib from "node:zlib";
import { trainTagger } from "../reader/adapters/text/ud-parser.js"; import { parseConllu } from "../reader/kernel/eot-rich.js";
const [file, fitting, settings] = process.argv.slice(2), T = JSON.parse(settings), codec = JSON.parse(zlib.gunzipSync(fs.readFileSync(file)));
let text = fs.readFileSync(fitting, "utf8");
if (T.sentences === "tenths") text = text.split("\n\n").filter((b) => b.split("\n").some((l) => l && l[0] !== "#")).filter((_, i) => i % 10 < 8).join("\n\n") + "\n\n";   // eight of every ten, as relearn.mjs takes them
const trees = parseConllu(text).filter((s) => s.tokens.length && s.tokens.every((t) => t.head !== null)).slice(0, T.cap);
const follows = T.follows ? JSON.parse(fs.readFileSync(T.follows, "utf8")) : null;
const t = trainTagger(trees, { iterations: T.iterations, seed: T.seed, follows }).toJSON(), w = {}; let kept = 0, all = 0;
for (const [f, a] of Object.entries(t.w)) { all++; let most = 0; for (let i = 1; i < a.length; i += 2) most = Math.max(most, Math.abs(a[i])); if (most >= T.prune) { w[f] = a; kept++; } }
if (follows) codec.lexicon = { ...codec.lexicon, follows };   // what follows a tying word (scripts/build-follows.mjs): read with the tagger that was trained with it, never without
codec.tagger = { ...t, w, pruned: { kept, all, threshold: T.prune } };
codec.meta = { ...codec.meta, lexicon: null, taggerRelearned: { trees: trees.length, iterations: T.iterations, seed: T.seed, prune: T.prune } };
fs.writeFileSync(file, zlib.gzipSync(JSON.stringify(codec)));
