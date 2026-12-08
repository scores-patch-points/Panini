#!/usr/bin/env node
// eval/reading-baseline/record.mjs — the sha256 of every reading-critical file held here, so a reading change cannot land silently.
//   node eval/reading-baseline/record.mjs --note "why the reading changed and what was measured"
// The measured scores stay with Zenodotus' baseline until the front door moves here (stage 2): a change here that can move them is measured there.
import fs from "node:fs"; import path from "node:path"; import crypto from "node:crypto"; import { fileURLToPath } from "node:url";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", ".."); const FILE = path.join(ROOT, "eval/reading-baseline/BASELINE.json");
export const READING_FILES = [
  "reader/the-fold/language-grammar.js",
  "reader/the-fold/language-names.js",
  "reader/the-fold/language-names.data.js",
  "reader/the-fold/prior-source.mjs",
  "reader/priors-shipped/frame-san.json",
  "reader/adapters/text/karaka-total.mjs",
  "reader/priors-shipped/language-aliases.json",
  "reader/priors-shipped/truecase-eng.json",
  "reader/adapters/text/panini-roles.mjs",
  "reader/priors-shipped/noun-class-en.json"
];
export const sha = (f) => crypto.createHash("sha256").update(fs.readFileSync(path.join(ROOT, f))).digest("hex");
if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) {
  const i = process.argv.indexOf("--note"); const note = i > 0 ? process.argv[i + 1] : null; if (!note) { console.error('a note is required: --note "why the reading changed"'); process.exit(2); }
  const b = JSON.parse(fs.readFileSync(FILE, "utf8")); const before = b.files ?? {}; b.files = Object.fromEntries(READING_FILES.map((f) => [f, sha(f)])); b.recorded = new Date().toISOString().slice(0, 10);
  const changed = READING_FILES.filter((f) => before[f] !== b.files[f]); fs.writeFileSync(FILE, JSON.stringify(b, null, 1) + "\n");
  fs.appendFileSync(path.join(ROOT, "eval/reading-baseline/CHANGES.md"), `\n## ${b.recorded}: ${note}\nfiles changed since the last record: ${changed.length ? changed.join(", ") : "(none)"}\n`);
  console.log(`recorded ${READING_FILES.length} files, ${changed.length} changed; note appended to CHANGES.md`);
}
