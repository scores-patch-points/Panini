// compiled-index-damage.test.mjs — a compiled index damaged in its header or its data is not read: the model file is read again and the copy rewritten.
import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import { spawnSync } from "node:child_process";
import * as U from "../adapters/text/ud-parser.js";

const S = (...toks) => ({ tokens: toks.map(([form, upos, head, deprel], i) => ({ id: i + 1, form, lemma: form, upos, head, deprel, feats: "_" })) });
const toy = [S(["dogs", "NOUN", 2, "nsubj"], ["bark", "VERB", 0, "root"]), S(["cats", "NOUN", 2, "nsubj"], ["see", "VERB", 0, "root"], ["birds", "NOUN", 2, "obj"])];
const PARSER = new URL("../adapters/text/ud-parser.js", import.meta.url).href;
// a process of its own each time: inside one process an opened model is held and the file is not read again
function arrays(model, cache) {
  const code = `const { openModelSync } = await import(${JSON.stringify(PARSER)}); const m = openModelSync(process.argv[1]).load();
    console.log(JSON.stringify([m.parser, m.tagger].map((p) => ["idsStart", "idsPool", "nzStart", "nzIdx", "nzVal", "next", "heads"].map((k) => Array.from(p.fx[k])))));`;
  const p = spawnSync(process.execPath, ["--input-type=module", "-e", code, model], { env: { ...process.env, KHORA_COMPILED_DIR: cache, KHORA_PARSER_STRINGS: "" }, encoding: "utf8", maxBuffer: 1 << 26 });
  assert.equal(p.status, 0, p.stderr); return p.stdout;
}
const dataAt = (buf) => { const hl = buf.readUInt32LE(8); return 48 + hl + ((8 - ((16 + hl) % 8)) % 8); };
// one digit of a named number in the header: the file still parses, and says something else
const digit = (b, name) => { const c = Buffer.from(b), at = c.indexOf(`"${name}":`) + name.length + 3; assert.ok(at > name.length + 3 && c[at] >= 48 && c[at] <= 57, name); c[at] = c[at] === 57 ? 56 : c[at] + 1; return c; };
const damage = {
  "a changed mask in the header": (b) => digit(b, "mask"),
  "a changed offset in the header": (b) => digit(b, "offset"),
  "a zeroed stretch": (b) => { const c = Buffer.from(b), at = dataAt(c); c.fill(0, at + Math.floor((c.length - at) / 4), at + Math.floor((c.length - at) * 3 / 4)); return c; },
  "a truncated end": (b) => b.subarray(0, dataAt(b) + Math.floor((b.length - dataAt(b)) / 2)),
  "one changed byte": (b) => { const c = Buffer.from(b); c[dataAt(c) + 5] ^= 1; return c; },
};

test("a damaged compiled index is built again, never read as it stands", () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "ix-damage-")), model = path.join(d, "ud-parser-toy.json"), cache = path.join(d, "cache");
  try {
    fs.writeFileSync(model, JSON.stringify(U.train(Array(10).fill(toy).flat(), { iterations: 3, folds: 2, tagIterations: 3, seed: "toy" })));
    const good = arrays(model, cache), files = fs.readdirSync(cache).sort();
    assert.equal(files.length, 2);
    for (const f of files) for (const [what, hurt] of Object.entries(damage)) {
      const at = path.join(cache, f), whole = fs.readFileSync(at), hurtBytes = hurt(whole);
      assert.ok(!hurtBytes.equals(whole), `${what} changes ${f}`);
      fs.writeFileSync(at, hurtBytes);
      assert.equal(arrays(model, cache), good, `${f} with ${what} was read as it stood`);
      assert.ok(fs.readFileSync(at).equals(whole), `${f} with ${what} was not written again`);
    }
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
});

// the language counts kept beside them: a damaged copy that still deserializes is counted again too
test("kept language counts that were written over are counted again, never read as they stand", () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "counts-damage-")), priors = path.join(d, "priors"), cache = path.join(d, "cache"), LOOP = new URL("../the-fold/language-loop.mjs", import.meta.url).href;
  const run = () => {
    const code = `const { models } = await import(${JSON.stringify(LOOP)}); console.log(JSON.stringify(models().map((m) => [m.code, m.bits("chien"), m.bits("dog"), m.knows("chien")])));`;
    const p = spawnSync(process.execPath, ["--input-type=module", "-e", code], { env: { ...process.env, KHORA_PRIORS_DIR: priors, KHORA_COMPILED_DIR: cache }, encoding: "utf8" });
    assert.equal(p.status, 0, p.stderr); return p.stdout;
  };
  try {
    fs.mkdirSync(priors);
    for (const [c, forms] of [["eng", { dog: { NOUN: 3 }, the: { DET: 9 } }], ["fra", { chien: { NOUN: 3 }, le: { DET: 9 } }]]) fs.writeFileSync(path.join(priors, `pos-${c}.json`), JSON.stringify({ forms }));
    const good = run(), files = fs.readdirSync(cache);
    assert.equal(files.length, 1);
    const at = path.join(cache, files[0]), whole = fs.readFileSync(at), hurt = Buffer.from(whole), word = hurt.indexOf("chien");
    assert.ok(word > 0); hurt.write("x", word + 4); fs.writeFileSync(at, hurt);
    assert.equal(run(), good, "a written-over copy was read as it stood");
    assert.ok(fs.readFileSync(at).equals(whole), "the copy was not written again");
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
});
