#!/usr/bin/env node
// train-ud-parser-ewt.mjs: the released ud-parser-eng-ewt: ud-parser.js train() on EWT's train split with the UniMorphPOS lexicon, pruned as train-ud-parser.mjs prunes, with the meta that codec states.
// (Made before train()'s meta had `beam`; the baseline figures are the codec's own statement about another model and are copied, not measured here.)
//   node train-ud-parser-ewt.mjs <trainer native/ folder> <en_ewt train> <en_ewt test> <unimorph-eng-pos.json.gz> --out=<folder>
import fs from "node:fs"; import path from "node:path"; import zlib from "node:zlib"; import crypto from "node:crypto"; import { pathToFileURL } from "node:url";
const [K, trainF, testF, lexF] = process.argv.slice(2).filter((a) => !a.startsWith("--")), arg = (k) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3);
// the trainer folder is taken from the working folder, or else from the checkout this driver is committed in (scripts/pin-drivers/), as rebuild.mjs runs it
const at = fs.existsSync(K) ? path.resolve(K) : path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..", K);
const load = (f) => import(pathToFileURL(path.join(at, f)).href);
const { parseConllu } = await load("kernel/eot-rich.js"), U = await load("adapters/text/ud-parser.js");
const lex = await U.loadLexiconFile(path.resolve(lexF));
const sents = parseConllu(fs.readFileSync(trainF, "utf8")).filter((s) => s.tokens.every((t) => Number.isInteger(t.head)));
const json = U.train(sents, { iterations: 10, seed: "UD_English-EWT", lex, lexSource: "priors/unimorph-eng-pos.json.gz", log: (m) => console.log("  ", m) });
const { beam, clusters, ...m } = json.meta;
json.meta = { ...m, treebank: "UD_English-EWT", file: path.basename(trainF), sha256: crypto.createHash("sha256").update(fs.readFileSync(trainF)).digest("hex"), giver: "Universal Dependencies UD_English-EWT (github.com/UniversalDependencies/UD_English-EWT), CC BY-SA 4.0" };
const prune = (p) => { const w = {}; for (const [f, pairs] of Object.entries(p.w)) { const o = []; for (let i = 0; i < pairs.length; i += 2) if (Math.abs(pairs[i + 1]) >= 1) o.push(pairs[i], Math.round(pairs[i + 1] * 1000) / 1000); if (o.length) w[f] = o; } return { ...p, w }; };
const shipped = { ...json, parser: prune(json.parser), tagger: prune(json.tagger) };
const model = U.loadModel(shipped, { lex }), test = parseConllu(fs.readFileSync(testF, "utf8"));
let n = 0, up = 0, uas = 0, las = 0;
for (const s of test) { const rows = U.analyse(model, s.tokens.map((t) => t.form)); s.tokens.forEach((g, k) => { if (g.upos === "PUNCT") return; n++; const r = rows[k]; if (r.upos === g.upos) up++; if (r.head === g.head) { uas++; if (r.deprel.split(":")[0] === g.deprel.split(":")[0]) las++; } }); }
shipped.meta.prune = 1;
shipped.meta.scores = { test: path.basename(testF), sentences: test.length, words: n, upos: +(100 * up / n).toFixed(1), uas: +(100 * uas / n).toFixed(1), las: +(100 * las / n).toFixed(1), punct: "excluded", baseline: { model: "priors/parser-eng-ewt.json (english-parser.js)", upos: 93.0, uas: 81.2, las: 76.8 } };
fs.mkdirSync(arg("out"), { recursive: true });
fs.writeFileSync(path.join(arg("out"), "ud-parser-eng-ewt.json.gz"), zlib.gzipSync(JSON.stringify(shipped), { level: 9 }));
console.log(JSON.stringify(shipped.meta.scores));
