#!/usr/bin/env node
// full.mjs <out folder> <UD treebank folder> ... : the English codec relearned WHOLE (tagger, its jackknifed tags, parser, lemma list) on the train trees of the folders given, as
// reader/scripts/train-ud-language.mjs learns it (10 passes, 4 folds, explore 0.9, UniMorph list as a feature, weights under 1 pruned). Written to a SEPARATE priors folder: a link to
// every prior of FOLD_UD_CODECS and one new file. The folder named by FOLD_UD_CODECS is only read. A read takes the result as KHORA_PRIORS_DIR and FOLD_UD_CODECS.
import fs from "node:fs"; import path from "node:path"; import zlib from "node:zlib"; import crypto from "node:crypto";
const PR = process.env.FOLD_UD_CODECS, [out, ...dirs] = process.argv.slice(2), NAME = "ud-parser-eng-ewt.json.gz", BEAM = Number(process.env.TRAIN_BEAM ?? 1);
if (!PR || !out || !dirs.length) { console.error("REFUSED: full.mjs <out folder> <UD treebank folder> ..., with FOLD_UD_CODECS set; nothing was written"); process.exit(2); }
if (path.resolve(out) === path.resolve(PR)) { console.error("REFUSED: the out folder is the priors folder itself"); process.exit(2); }
const P = await import("../../reader/adapters/text/ud-parser.js"), { parseConllu } = await import("../../reader/kernel/eot-rich.js"), sha = (f) => crypto.createHash("sha256").update(fs.readFileSync(f)).digest("hex");
const trainOf = (d) => path.join(d, fs.readdirSync(d).find((x) => x.endsWith("-ud-train.conllu"))), licenceOf = (d) => { const m = /Attribution(-NonCommercial)?(-ShareAlike)? (\d\.\d)/.exec(fs.readFileSync(path.join(d, "LICENSE.txt"), "utf8").slice(0, 400)); return m ? `CC BY${m[1] ? "-NC" : ""}${m[2] ? "-SA" : ""} ${m[3]}` : "unknown"; };   // regex-ok: a licence file
const more = (process.env.MORE_TREES ?? "").split(",").filter(Boolean);   // MORE_TREES: other splits (files) of the folders given, added to the train trees; each must lie in one of the folders
for (const f of more) if (!dirs.some((d) => path.resolve(f).startsWith(path.resolve(d) + path.sep))) { console.error(`REFUSED: ${f} is in none of the folders given`); process.exit(2); }
const dirOf = (f) => dirs.find((d) => path.resolve(f).startsWith(path.resolve(d) + path.sep)), files = [...dirs.map(trainOf), ...more], sents = files.flatMap((f) => parseConllu(fs.readFileSync(f, "utf8")).filter((s) => s.tokens.length && s.tokens.every((t) => t.head !== null))), lex = await P.loadLexiconFile(path.join(PR, "unimorph-eng-pos.json.gz")), t0 = Date.now();
const log = (m) => console.log(`${Math.round((Date.now() - t0) / 1000)} s  ${m}`); log(`${sents.length} trees from ${dirs.map((d) => path.basename(d)).join(" + ")}`);
const json = P.train(sents, { iterations: 10, seed: `UD_English-EWT#${sha(files[0]).slice(0, 12)}`, lex, lexSource: "priors/unimorph-eng-pos.json.gz", beam: BEAM, log });
const prune = (p) => { const w = {}; let kept = 0, all = 0; for (const [f, arr] of Object.entries(p.w)) { all++; let mx = 0; for (let i = 1; i < arr.length; i += 2) mx = Math.max(mx, Math.abs(arr[i])); if (mx >= 1) { w[f] = arr; kept++; } } return { ...p, w, pruned: { kept, all, threshold: 1 } }; };
json.tagger = prune(json.tagger); json.parser = prune(json.parser);
const old = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(PR, NAME)))).meta;
json.meta = { ...json.meta, treebank: dirs.map((d) => path.basename(d)).join(" + "), files: files.map((f) => ({ treebank: path.basename(dirOf(f)), file: path.basename(f), sha256: sha(f), licence: licenceOf(dirOf(f)) })), giver: dirs.map((d) => `Universal Dependencies ${path.basename(d)} (${licenceOf(d)})`).join("; "), prune: 1, status: "experiment, not released", from: "Panini experiments/short-clauses/full.mjs", replaces: { treebank: old.treebank, sha256: old.sha256 } };
fs.mkdirSync(out, { recursive: true }); for (const f of fs.readdirSync(PR)) if (f !== NAME && !fs.existsSync(path.join(out, f))) fs.symlinkSync(path.join(PR, f), path.join(out, f));
fs.writeFileSync(path.join(out, NAME), zlib.gzipSync(JSON.stringify(json))); log(`written ${path.join(out, NAME)} ${sha(path.join(out, NAME))}`);
