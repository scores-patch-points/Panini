#!/usr/bin/env node
// make-commercial.mjs: the Ancient Greek parser from sources that permit commercial use (attribution and share-alike still apply),
// from a folder of pinned files: convert (agdt2ud.mjs --commercial), then train (train-grc.mjs, the same trainer as make-codec.mjs).
//   node make-commercial.mjs --data=<folder: pedalion/ agdt/ euthyphro/ ud/> --out=<folder> [--gorman]
// TRAINS ON: Pedalion treebanks (CC BY-SA 4.0, TREEBANK_LICENSE) and AGDT 2.1 Greek (CC BY-SA 3.0 US). the AGDT
// files whose header names a Gorman as annotator are left out unless --gorman is given. READ BUT NOT LEARNED FROM: the dev and test files of UD Perseus, UD PROIEL and
// UD PTNK and the Euthyphro, only to take held-out text out of training. The converter's structural rules were chosen earlier by
// reading UD Perseus train (see agdt2ud.mjs).
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
const HERE = path.dirname(fileURLToPath(import.meta.url));
const need = (k) => { const v = process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3); if (!v) { console.error(`--${k}=<folder> is required`); process.exit(2); } return path.resolve(v); };
const DATA = need("data"), OUT = need("out"), noGorman = !process.argv.includes("--gorman");   // left out unless asked for: the owner excluded the Gorman trees as a source
const name = noGorman ? "commercial" : "commercial-gorman", train = path.join(DATA, "converted", `${name}-train.conllu`);
const run = (script, args) => { const r = spawnSync(process.execPath, [...process.execArgv, path.join(HERE, script), ...args], { stdio: ["ignore", "inherit", "inherit"] }); if (r.status !== 0) { console.error(`${script} failed`); process.exit(1); } };
const ptnk = ["dev", "test"].map((k) => path.join(DATA, `ud/UD_Ancient_Greek-PTNK/grc_ptnk-ud-${k}.conllu`));
import("node:fs").then((fs) => {
  fs.mkdirSync(path.dirname(train), { recursive: true });
  run("agdt2ud.mjs", ["--commercial", `--data=${DATA}`, `--agdt=${path.join(DATA, "agdt")}`, `--held=${ptnk.join(",")}`, `--out=${train}`, ...(noGorman ? ["--no-gorman"] : [])]);
  run("train-grc.mjs", [`--out=${path.join(OUT, `ud-parser-grc-ancient-greek-${name}.json.gz`)}`, `--name=${name}`, `--seed=grc-cube#${name}`, `--train=Pedalion + AGDT 2.1 (${noGorman ? "without" : "with"} Gorman-annotated files)::${train}`, "--builder=scripts/grc/make-commercial.mjs", "--built-at=2026-12-28T00:00:00.000Z"]);
});
