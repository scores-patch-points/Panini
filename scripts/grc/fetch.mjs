#!/usr/bin/env node
// fetch.mjs — the Ancient Greek codec's inputs, each at its pinned commit, hash-checked (sources.json). No treebank data is kept in this repo:
// the licences differ and two of them are non-commercial, so it is fetched into a folder you name.
//   node fetch.mjs --data=<dir>                 fetch what is missing and check every file
//   node fetch.mjs --data=<dir> --converted     check the converter's outputs (<dir>/converted) against the recorded hashes
// Order of a rebuild: fetch.mjs --data=D ; agdt2ud.mjs --data=D ; fetch.mjs --data=D --converted ; train-grc.mjs (its header has the command).
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DATA = process.argv.find((a) => a.startsWith("--data="))?.slice(7);
if (!DATA) { console.error("--data=<folder> is required"); process.exit(2); }
const spec = JSON.parse(fs.readFileSync(path.join(HERE, "sources.json"), "utf8"));
const sha = (b) => crypto.createHash("sha256").update(b).digest("hex");
let bad = 0;
const check = (file, got, want) => { if (got !== want) { bad++; console.error(`${file}: sha256 ${got}, pinned ${want}`); } };

if (process.argv.includes("--converted")) {
  for (const [name, want] of Object.entries(spec.expectedOutputs)) check(name, sha(fs.readFileSync(path.join(DATA, "converted", name))), want);
} else {
  for (const s of spec.sources) {
    const dir = path.join(DATA, s.dir); fs.mkdirSync(dir, { recursive: true });
    for (const f of s.files) {
      const to = path.join(dir, f.name);
      if (!fs.existsSync(to)) {
        const url = `https://raw.githubusercontent.com/${s.repo}/${s.ref}/${f.path}`;
        const r = await fetch(url);
        if (!r.ok) { console.error(`${url}: HTTP ${r.status}`); process.exit(1); }
        fs.writeFileSync(to, Buffer.from(await r.arrayBuffer()));
      }
      check(f.name, sha(fs.readFileSync(to)), f.sha256);
    }
  }
}
console.log(bad ? `${bad} file(s) differ from the pins` : "all files match the pins");
process.exit(bad ? 1 : 0);
