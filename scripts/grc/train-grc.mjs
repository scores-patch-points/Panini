#!/usr/bin/env node
// train-grc.mjs — the trainer of the Ancient Greek parser (ud-parser-grc-ancient-greek-combined): the reader's own train(), over several
// treebanks in a stated order, pruned, scored on held-out sets, written as one gzipped codec. Every path is an argument.
//   node train-grc.mjs --lib=<reader folder> --out=<file.json.gz> --name=pedalion-all --seed=grc-cube#pedalion-all
//        --train=<label>::<conllu> [--train=...]     training files, in this order (the order changes the weights)
//        --score=<label>::<conllu>[::<first N>]      held-out files the scores in meta are measured on
//        [--iterations=10] [--builder=<text>] [--built-at=<ISO date>]
// The released codec (built 2026-12-01T01:38:34.779Z) is reproduced by --lib = the reader/ folder of this repo at commit
// 50461f2163d2ce100a5ae404d2827fc65d67914c (git archive <commit> reader), not by today's reader, whose train() has moved on, and:
//   --name=pedalion-all --seed=grc-cube#pedalion-all --builder=grc-cube/train-grc.mjs --built-at=2026-12-01T01:38:34.779Z
//   --train="UD_Ancient_Greek-PROIEL train::D/ud/UD_Ancient_Greek-PROIEL/grc_proiel-ud-train.conllu"
//   --train="UD Ancient Greek Perseus train::D/ud/UD_Ancient_Greek-Perseus/grc_perseus-ud-train.conllu"
//   --train="pedalion-train.conllu::D/converted/pedalion-train.conllu"
//   --score="PROIEL dev::D/ud/UD_Ancient_Greek-PROIEL/grc_proiel-ud-dev.conllu::1000"
//   --score="Perseus dev prose::D/ud/UD_Ancient_Greek-Perseus/grc_perseus-ud-dev.conllu"
// (D = the folder fetch.mjs and agdt2ud.mjs filled.) The result holds non-commercial treebank material: it is not to be published.
// Training takes about 16 minutes and needs node --max-old-space-size=8192.
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { pathToFileURL } from "node:url";

const all = (k) => process.argv.filter((a) => a.startsWith(`--${k}=`)).map((a) => a.slice(k.length + 3));
const arg = (k, d) => all(k)[0] ?? d;
const need = (k) => { const v = arg(k, null); if (!v) { console.error(`--${k}= is required`); process.exit(2); } return v; };
const lib = path.resolve(need("lib")), out = path.resolve(need("out")), name = need("name"), seed = need("seed");
const { parseConllu } = await import(pathToFileURL(path.join(lib, "kernel", "eot-rich.js")));
const { train, loadModel, analyse } = await import(pathToFileURL(path.join(lib, "adapters", "text", "ud-parser.js")));
const read = (f) => parseConllu(fs.readFileSync(f, "utf8")).filter((s) => s.tokens.length && s.tokens.every((t) => t.head !== null));
const spec = (v) => { const [label, file, first] = v.split("::"); if (!file) { console.error(`expected <label>::<file>, got ${v}`); process.exit(2); } const sents = read(file); return { label, sents: first ? sents.slice(0, Number(first)) : sents }; };

const parts = all("train").map(spec), held = all("score").map(spec);
const trainSet = parts.flatMap((p) => p.sents);
if (!trainSet.length) { console.error("nothing to train on"); process.exit(2); }
console.log(name, "training on", trainSet.length, "sentences:", parts.map((p) => `${p.label} ${p.sents.length}`).join(" + "));
const t0 = Date.now();
const json = train(trainSet, { iterations: Number(arg("iterations", "10")), seed, lex: null, lexSource: null, clusters: null, clustersSource: null, log: () => {} });
// weights that never reach 1 in any class are dropped
const prune = (p) => { const w = {}; for (const [f, arr] of Object.entries(p.w)) { let mx = 0; for (let i = 1; i < arr.length; i += 2) mx = Math.max(mx, Math.abs(arr[i])); if (mx >= 1) w[f] = arr; } return { ...p, w }; };
json.tagger = prune(json.tagger); json.parser = prune(json.parser);
console.log("trained in", ((Date.now() - t0) / 1000).toFixed(0), "s");

const model = loadModel(json, { lex: null, clusters: null }), scores = {};
for (const { label, sents } of held) {
  let n = 0, upos = 0, uas = 0, las = 0, whole = 0;
  for (const s of sents) {
    const rows = analyse(model, s.tokens.map((t) => t.form)); let ok = true;
    s.tokens.forEach((g, k) => { const r = rows[k]; if (g.upos === "PUNCT") return; n++; if (r.upos === g.upos) upos++; if (r.head === g.head) { uas++; if (r.deprel === g.deprel) las++; } else ok = false; });
    if (ok) whole++;
  }
  scores[label] = { sentences: sents.length, words: n, upos: +(100 * upos / n).toFixed(1), uas: +(100 * uas / n).toFixed(1), las: +(100 * las / n).toFixed(1), wholeSentenceRight: +(100 * whole / sents.length).toFixed(1) };
}
console.log(name, JSON.stringify(scores));
json.meta = { ...json.meta, scores, name, builtAt: arg("built-at", new Date().toISOString()), builder: arg("builder", "scripts/grc/train-grc.mjs"), lexicon: null, clusters: null, treebanks: parts.map((p) => `${p.label} (${p.sents.length} sentences)`) };
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, zlib.gzipSync(JSON.stringify(json)));
console.log("wrote", out);
process.exit(0);
