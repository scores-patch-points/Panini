#!/usr/bin/env node
// held-count.mjs: HOW WELL ONE FOLDER OF A LANGUAGE'S READING FILES READS TREES IT WAS NOT LEARNED FROM. One line of counts, for whoever must choose between two folders
// (the hub's `node dev.mjs learn` starts it twice: once for the files in use, once for the files scripts/relearn.mjs made, on the file the recipe sets aside).
//   node scripts/held-count.mjs <code> <folder of reading files> <trees.conllu>
// The files are opened as the reader opens them (loadGrammar: the codec, and its word list, clusters and morphology where the folder holds them), and only from the folder named.
// Counted as the trainer counts (reader/scripts/train-ud-language.mjs): the trees' own words are handed in; class is right over every word; the tie (which word it hangs on)
// and the tie with its relation over every word but the marks. Prints {"sentences","words","klass","tied","hung","named"}. No sentence is printed, nothing is written but a compiled
// cache in a temp folder, and no log is touched. Which sentences are open to count on is the caller's to know: never hand this a held-out part (eval/scoreboard/splits.mjs).
import fs from "node:fs"; import os from "node:os"; import path from "node:path";
const [code, dirArg, trees] = process.argv.slice(2); if (!code || !dirArg || !trees) { console.error("usage: node scripts/held-count.mjs <code> <folder of reading files> <trees.conllu>"); process.exit(2); }
const dir = path.resolve(dirArg), cache = fs.mkdtempSync(path.join(os.tmpdir(), "held-count-")); Object.assign(process.env, { KHORA_PRIORS_DIR: dir, FOLD_UD_CODECS: dir, UD_CODECS: dir, KHORA_COMPILED_DIR: cache });
const { loadGrammar } = await import("../reader/adapters/text/grammar-ud.js"), { analyse } = await import("../reader/adapters/text/ud-parser.js"), { parseConllu } = await import("../reader/kernel/eot-rich.js");
const g = await loadGrammar(code, { priors: dir, shipped: dir, cache }); if (!g?.model) { console.error(`refused: no reading files for ${code} in ${dir}`); process.exit(3); }
if (path.dirname(path.resolve(g.parser.file)) !== dir) { console.error(`refused: the reader took ${g.parser.file}, which is not in ${dir}`); process.exit(3); }
const sents = parseConllu(fs.readFileSync(trees, "utf8")).filter((s) => s.tokens.length && s.tokens.every((t) => t.head !== null)); let words = 0, klass = 0, tied = 0, hung = 0, named = 0;
for (const s of sents) { const rows = analyse(g.model, s.tokens.map((t) => t.form)); s.tokens.forEach((t, i) => { const r = rows[i]; words++; if (r?.upos === t.upos) klass++; if (t.upos === "PUNCT") return; tied++; if (r?.head === t.head) { hung++; if (r.deprel === t.deprel) named++; } }); }
fs.rmSync(cache, { recursive: true, force: true }); console.log(JSON.stringify({ sentences: sents.length, words, klass, tied, hung, named }));
