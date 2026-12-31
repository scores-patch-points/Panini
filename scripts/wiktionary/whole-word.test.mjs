// a page read, packed and asked for again gives its facts in their terrains, through the same door every other reading goes through
import { test } from "node:test"; import assert from "node:assert/strict"; import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs"; import { join } from "node:path"; import { tmpdir } from "node:os"; import { createHash } from "node:crypto"; import { brotliCompressSync } from "node:zlib";
import { readPage } from "./fast-read.mjs"; import { terrainsOf } from "./terrains.mjs"; import { openSlim } from "../../reader/organs/wikt-slim.js";
test("a word asked for whole gives every terrain it has facts in, and its labels sorted by the dictionary's own tables", () => {
  const T = mkdtempSync(join(tmpdir(), "whole-")); try {
    const page = "==English==\n\n===Etymology===\nFrom {{inh|en|enm|wat}}.\n\n===Noun===\n{{en-noun}}\n\n# {{lb|en|slang}} A thing.\n#* {{quote-book|en|year=1901|author=A. Writer|title=A Book|passage=The wat was here.}}\n\n====Synonyms====\n* {{l|en|thing}}\n";
    const E = readPage("wat", page).map((e) => ({ ...e, c: "en" })); mkdirSync(join(T, "chunks")); const z = brotliCompressSync(Buffer.from(JSON.stringify({ w: "wat", e: E }) + "\n")), id = createHash("sha256").update(z).digest("hex"); writeFileSync(join(T, "chunks", id + ".br"), z);
    const pack = (labels) => { writeFileSync(join(T, "manifest.json"), JSON.stringify({ chunks: [{ first: "wat", last: "wat", sha256: id, bytes: z.length }], ...labels })); return openSlim(T, { remember: false }); };
    const D = pack({ labels: { slang: ["usage"] } }), F = D.whole("en", "wat").flatMap((e) => terrainsOf(e, D.labels)), of = (t) => F.filter((f) => f[0] === t);
    assert.ok(of("Lens").some((f) => f[1] === "meaning")); assert.ok(of("Atmosphere").some((f) => f[2] === "slang")); assert.ok(of("Link").some((f) => f[1] === "inherited")); const u = of("Entity").find((f) => f[1] === "used"); assert.match(u[4], /Writer/); assert.equal(u[5], "1901");
    assert.deepEqual(D.whole("en", "nothing"), []); assert.deepEqual(D.whole("de", "wat"), []); assert.equal(pack({}).labels.size, 0);
  } finally { rmSync(T, { recursive: true }); } });
