// The trainer on a few invented sentences: it runs, and the same inputs give the same bytes. Run: node --test scripts/grc/train-grc.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const row = (id, form, upos, head, rel) => [id, form, form, upos, "_", "_", head, rel, "_", "_"].join("\t");
const sentence = (a, v, b) => [row(1, a, "NOUN", 2, "nsubj"), row(2, v, "VERB", 0, "root"), row(3, b, "NOUN", 2, "obj")].join("\n") + "\n\n";

test("same inputs, same bytes", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "grc-"));
  try {
    const conllu = path.join(dir, "t.conllu");
    fs.writeFileSync(conllu, ["ab", "cd", "ef", "gh", "ij", "kl", "mn", "op"].map((n) => sentence(n, "vrb", n + "n")).join(""));
    const build = (to) => {
      const r = spawnSync(process.execPath, [path.join(HERE, "train-grc.mjs"), `--lib=${path.resolve(HERE, "../../reader")}`, `--out=${to}`, "--name=t", "--seed=t", "--built-at=2000-01-01T00:00:00.000Z", `--train=toy::${conllu}`, `--score=toy::${conllu}::4`], { encoding: "utf8" });
      assert.equal(r.status, 0, r.stderr);
      return fs.readFileSync(to);
    };
    const a = build(path.join(dir, "a.json.gz")), b = build(path.join(dir, "b.json.gz"));
    assert.ok(a.equals(b));
    const meta = JSON.parse(zlib.gunzipSync(a)).meta;
    assert.deepEqual(meta.treebanks, ["toy (8 sentences)"]);
    assert.equal(meta.scores.toy.sentences, 4);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
