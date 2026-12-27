import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs"; import os from "node:os"; import path from "node:path";
import { bound, countsFamily, indexFamily } from "./cache-bound.mjs";
test("only the newest of a family stay, and nothing else in the folder is touched", () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "bound-")), put = (f, at) => { fs.writeFileSync(path.join(d, f), "x"); fs.utimesSync(path.join(d, f), at, at); };
  const counts = [1, 2, 3, 4, 5, 6].map((n) => `language-loop-counts-1.${String(n).repeat(24)}.bin`); counts.forEach((f, i) => put(f, 1000 + i));
  const ix = ["a.json.gz.1-1.ud-index-1.bin", "a.json.gz.1-2.ud-index-2.bin", "a.json.gz.1-3.ud-index-2.bin", "a.json.gz.1-3.ud-index-2.tagger.bin", "b.json.gz.1-1.ud-index-2.bin"]; ix.forEach((f, i) => put(f, 1000 + i));
  put("notes.txt", 1); put("language-loop-counts-1.txt", 1);
  bound(fs, path, d, countsFamily("language-loop-counts-1"), 4); bound(fs, path, d, indexFamily("a.json.gz", false), 2);
  assert.deepEqual(fs.readdirSync(d).sort(), [...counts.slice(2), ...ix.slice(1), "notes.txt", "language-loop-counts-1.txt"].sort());
  fs.rmSync(d, { recursive: true });
});
