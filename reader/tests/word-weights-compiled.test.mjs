// The compiled copy of a language's counts answers exactly as the counting does: one process counts and writes it, the next only reads it.
import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import { spawnSync } from "node:child_process";
const mod = new URL("../organs/word-weights.mjs", import.meta.url).href;
test("counted and read back give the same weights, and the second process writes nothing", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ww-")), priors = path.join(dir, "priors"), compiled = path.join(dir, "compiled"); fs.mkdirSync(priors);
  for (const [s, forms] of [["aaa", { ba: { NOUN: 3 }, Bako: { PROPN: 1 }, constructor: { X: 1 } }], ["bbb", { ŝu: { VERB: 2 }, ŝuta: { ADJ: 5 } }]]) fs.writeFileSync(path.join(priors, `pos-${s}.json`), JSON.stringify({ forms }));
  const run = () => { const r = spawnSync(process.execPath, ["--input-type=module", "-e", `const { weighWords } = await import(${JSON.stringify(mod)}); console.log(JSON.stringify(weighWords("ba bako ŝuta zzz __proto__", { stems: ["aaa", "bbb"] })));`], { encoding: "utf8", env: { ...process.env, KHORA_PRIORS_DIR: priors, KHORA_COMPILED_DIR: compiled, FOLD_LIBRARY: path.join(dir, "none") } }); assert.equal(r.status, 0, r.stderr); return r.stdout; };
  const first = run(), held = fs.readdirSync(compiled).sort(), second = run();
  assert.equal(second, first); assert.ok(held.some((f) => f.startsWith("word-weights.aaa."))); assert.deepEqual(fs.readdirSync(compiled).sort(), held);
  fs.rmSync(dir, { recursive: true, force: true });
});
