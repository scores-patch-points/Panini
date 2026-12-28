#!/usr/bin/env node
// make-codec.mjs — the whole rebuild of ud-parser-grc-ancient-greek-combined from a folder of pinned files: convert, check, train.
//   node make-codec.mjs --data=<folder fetch.mjs filled, or holding the same layout> --out=<folder to write the codec into>
// The trainer's library is as-trained/: the four reader files the released codec was trained with, byte for byte as they stood at commit
// 50461f2163d2ce100a5ae404d2827fc65d67914c. Today's reader has a train() that has moved on; do not edit these copies.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const need = (k) => { const v = process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3); if (!v) { console.error(`--${k}=<folder> is required`); process.exit(2); } return path.resolve(v); };
const DATA = need("data"), OUT = need("out");
const run = (script, args) => { const r = spawnSync(process.execPath, [...process.execArgv, path.join(HERE, script), ...args], { stdio: ["ignore", "inherit", "inherit"] }); if (r.status !== 0) { console.error(`${script} failed`); process.exit(1); } };

run("agdt2ud.mjs", [`--data=${DATA}`]);
for (const [name, want] of Object.entries(JSON.parse(fs.readFileSync(path.join(HERE, "sources.json"), "utf8")).expectedOutputs)) {
  const got = crypto.createHash("sha256").update(fs.readFileSync(path.join(DATA, "converted", name))).digest("hex");
  if (got !== want) { console.error(`${name}: sha256 ${got}, recorded ${want}`); process.exit(1); }
}
const proiel = path.join(DATA, "ud/UD_Ancient_Greek-PROIEL/grc_proiel-ud-"), perseus = path.join(DATA, "ud/UD_Ancient_Greek-Perseus/grc_perseus-ud-");
run("train-grc.mjs", [
  `--lib=${path.join(HERE, "as-trained")}`, `--out=${path.join(OUT, "ud-parser-grc-ancient-greek-combined.json.gz")}`,
  "--name=pedalion-all", "--seed=grc-cube#pedalion-all", "--builder=grc-cube/train-grc.mjs", "--built-at=2026-12-01T01:38:34.779Z",
  `--train=UD_Ancient_Greek-PROIEL train::${proiel}train.conllu`,
  `--train=UD Ancient Greek Perseus train::${perseus}train.conllu`,
  `--train=pedalion-train.conllu::${path.join(DATA, "converted", "pedalion-train.conllu")}`,
  `--score=PROIEL dev::${proiel}dev.conllu::1000`,
  `--score=Perseus dev prose::${perseus}dev.conllu`,
]);
