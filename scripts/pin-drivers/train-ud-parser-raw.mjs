#!/usr/bin/env node
// train-ud-parser-raw.mjs: the codecs made by khora's ud-parser.js train() and shipped with its train-ud-parser.mjs's prune (each weight with |w| < 1 dropped, kept weights to 3 decimals, gzip 9)
// but with train()'s own meta (no treebank, sha256 or scores), as deu-gsd, fra-gsd, jpn-gsd and spa-ancora were.
//   node train-ud-parser-raw.mjs <trainer native/ folder> <train.conllu> <seed> <unimorph file or -> --out=<folder> --name=<codec file>
import fs from "node:fs"; import path from "node:path"; import zlib from "node:zlib"; import { pathToFileURL } from "node:url";
const [K, trainF, seed, um] = process.argv.slice(2).filter((a) => !a.startsWith("--")), arg = (k) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3);
// the trainer folder is taken from the working folder, or else from the checkout this driver is committed in (scripts/pin-drivers/), as rebuild.mjs runs it
const at = fs.existsSync(K) ? path.resolve(K) : path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..", K);
const load = (f) => import(pathToFileURL(path.join(at, f)).href);
const { parseConllu } = await load("kernel/eot-rich.js"), U = await load("adapters/text/ud-parser.js");
const lex = um && um !== "-" ? U.unimorphLexicon(fs.readFileSync(um, "utf8")) : null;
const sents = parseConllu(fs.readFileSync(trainF, "utf8")).filter((s) => s.tokens.every((t) => Number.isInteger(t.head)));
const json = U.train(sents, { iterations: 10, seed, lex, lexSource: lex ? um : null, log: (m) => console.log("  ", m) });
const prune = (p) => { const w = {}; for (const [f, pairs] of Object.entries(p.w)) { const o = []; for (let i = 0; i < pairs.length; i += 2) if (Math.abs(pairs[i + 1]) >= 1) o.push(pairs[i], Math.round(pairs[i + 1] * 1000) / 1000); if (o.length) w[f] = o; } return { ...p, w }; };
fs.mkdirSync(arg("out"), { recursive: true });
fs.writeFileSync(path.join(arg("out"), arg("name")), zlib.gzipSync(JSON.stringify({ ...json, parser: prune(json.parser), tagger: prune(json.tagger) }), { level: 9 }));
