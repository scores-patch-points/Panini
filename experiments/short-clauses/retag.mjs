#!/usr/bin/env node
// retag.mjs <out folder> <UD treebank folder> ... : writes a SEPARATE priors folder (a link to every prior of FOLD_UD_CODECS, and one new file): the English codec with its TAGGER relearned on the
// train trees of the folders given. The parser and lemma list are the shipped ones. The folder named by FOLD_UD_CODECS is only read. A read takes the result as KHORA_PRIORS_DIR and FOLD_UD_CODECS.
import fs from "node:fs"; import path from "node:path"; import zlib from "node:zlib"; import crypto from "node:crypto";
const PR = process.env.FOLD_UD_CODECS, [out, ...dirs] = process.argv.slice(2), NAME = "ud-parser-eng-ewt.json.gz";
const SALT = process.env.SEED_SALT ? `#${process.env.SEED_SALT}` : "";   // SEED_SALT: another order of the same trees, ONLY to measure how far the sets move by the order alone; a codec to use is learned without it
if (!PR || !out || !dirs.length) { console.error("REFUSED: retag.mjs <out folder> <UD treebank folder> ..., with FOLD_UD_CODECS set; nothing was written"); process.exit(2); }
if (path.resolve(out) === path.resolve(PR)) { console.error("REFUSED: the out folder is the priors folder itself"); process.exit(2); }
const P = await import("../../reader/adapters/text/ud-parser.js"), sha = (f) => crypto.createHash("sha256").update(fs.readFileSync(f)).digest("hex");
const trainOf = (d) => path.join(d, fs.readdirSync(d).find((x) => x.endsWith("-ud-train.conllu"))), licenceOf = (d) => { const m = /Attribution(-NonCommercial)?(-ShareAlike)? (\d\.\d)/.exec(fs.readFileSync(path.join(d, "LICENSE.txt"), "utf8").slice(0, 400)); return m ? `CC BY${m[1] ? "-NC" : ""}${m[2] ? "-SA" : ""} ${m[3]}` : "unknown"; };   // regex-ok: a licence file
const rd = (f) => fs.readFileSync(f, "utf8").split(/\n\n+/).map((b) => ({ tokens: b.split("\n").filter((l) => /^\d+\t/.test(l)).map((l) => { const c = l.split("\t"); return { form: c[1], upos: c[3] }; }) })).filter((s) => s.tokens.length);   // regex-ok: CoNLL-U
const files = dirs.map(trainOf), sents = files.flatMap(rd), lex = await P.loadLexiconFile(path.join(PR, "unimorph-eng-pos.json.gz"));
const tg = P.trainTagger(sents, { iterations: 10, seed: "UD_English-EWT#tagger" + SALT, lex }), json = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(PR, NAME))));
json.tagger = tg.toJSON();
json.meta = { ...json.meta, taggerRelearned: { what: "the tagger only, relearned; the parser and lemma list are the shipped ones (the parser was trained on the old tagger's tags)", trees: sents.length, iterations: 10, seedSalt: SALT || null, files: files.map((f, i) => ({ treebank: path.basename(dirs[i]), file: path.basename(f), sha256: sha(f), licence: licenceOf(dirs[i]) })), status: "experiment, not released", from: "Panini experiments/short-clauses" } };
fs.mkdirSync(out, { recursive: true }); for (const f of fs.readdirSync(PR)) if (f !== NAME && !fs.existsSync(path.join(out, f))) fs.symlinkSync(path.join(PR, f), path.join(out, f));
fs.writeFileSync(path.join(out, NAME), zlib.gzipSync(JSON.stringify(json))); console.log("written", path.join(out, NAME), sha(path.join(out, NAME)), json.meta.taggerRelearned.files.map((x) => `${x.treebank} ${x.licence}`).join("; "));
