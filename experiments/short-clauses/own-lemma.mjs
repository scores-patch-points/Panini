#!/usr/bin/env node
// own-lemma.mjs <stem> <UD treebank folder> <place table> <lemma-form file> : does reading an unmet form the dictionary holds as its own lemma by the lemma forms' count (feature-place.js weigh, ownLemma),
// and not by the ending it shares, give its verbal features rightly? The dev trees, our own sorts and parse (dictionary weighed in), the same table with and without the count. Env as for a read. Nothing is written.
import fs from "node:fs"; import path from "node:path";
const PR = process.env.FOLD_UD_CODECS, [stem, dir, tableFile, lemmaFile] = process.argv.slice(2);
if (!PR || !stem || !dir || !tableFile || !lemmaFile) { console.error("REFUSED: own-lemma.mjs <stem> <treebank folder> <place table> <lemma-form file>, with the read's env; nothing was measured"); process.exit(2); }
const P = await import("../../reader/adapters/text/ud-parser.js"), S = await import("../../reader/adapters/text/word-sorts.js"), { VERBAL } = await import("../../reader/adapters/text/feature-place.js"), { lexiconFor } = await import("../../reader/reading.js");
const f = fs.readdirSync(dir).find((x) => x.endsWith("-ud-dev.conllu")) ?? fs.readdirSync(dir).find((x) => x.endsWith("-ud-test.conllu"));
const dv = fs.readFileSync(path.join(dir, f), "utf8").split(/\n\n+/).map((b) => b.split("\n").filter((l) => /^\d+\t/.test(l)).map((l) => { const c = l.split("\t"); return { f: c[1], u: c[3], v: (() => { const o = Object.fromEntries(c[5] === "_" ? [] : c[5].split("|").map((x) => x.split("="))); return VERBAL.map((n) => o[n] ?? "").join("|"); })() }; })).filter((s) => s.length > 1);   // regex-ok: CoNLL-U
const lx = path.join(PR, `unimorph-${stem}-pos.json.gz`), M = await P.loadModelFile(path.join(PR, fs.readdirSync(PR).find((x) => x.startsWith(`ud-parser-${stem}-`))), fs.existsSync(lx) ? { lexFile: lx } : {});
const without = await P.readJsonMaybeGz(tableFile), withCount = { ...without, lemmaForm: (await P.readJsonMaybeGz(lemmaFile)).lemmaForm };
const F = dv.map((s) => s.map((t) => t.f)), sorts = await S.sortsReader(M, F, { stem, lexicon: lexiconFor(stem) }); if (typeof sorts !== "function") { console.error("REFUSED:", JSON.stringify(sorts)); process.exit(2); }
const verbalOf = (r) => { const o = Object.fromEntries(!r.feats || r.feats === "_" ? [] : r.feats.split("|").map((x) => x.split("="))); return VERBAL.map((n) => o[n] ?? "").join("|"); };
const R = { all: [0, 0, 0], touched: [0, 0, 0] }, ex = [];
dv.forEach((s, a) => { const tags = sorts(F[a]); M.featPlace = without; const r0 = P.analyse(M, F[a], tags); M.featPlace = withCount; const r1 = P.analyse(M, F[a], tags);
  s.forEach((g, i) => { if (!(g.u === "VERB" || g.u === "AUX") || r1[i].upos !== g.u) return; const b = verbalOf(r0[i]) === g.v, n = verbalOf(r1[i]) === g.v, t = verbalOf(r0[i]) !== verbalOf(r1[i]); for (const k of t ? ["all", "touched"] : ["all"]) { R[k][0]++; R[k][1] += b; R[k][2] += n; } if (t && ex.length < 12) ex.push(`${g.f}: ${verbalOf(r0[i])} -> ${verbalOf(r1[i])} (trees: ${g.v})`); }); });
console.log(JSON.stringify({ stem, from: path.basename(dir), file: f, sentences: dv.length, verbsWithTheRightSort: R.all[0], featuresRight: { without: R.all[1], with: R.all[2] }, wordsItChanges: R.touched[0], ofThoseRight: { without: R.touched[1], with: R.touched[2] } })); console.log(ex.join("\n"));
process.exit(0);
