// as-trained/ must stay the reader files of the commit the released codec was trained with: their git blob ids. Run: node --test scripts/grc/as-trained.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import crypto from "node:crypto";

const BLOBS = {
  "adapters/text/ud-parser.js": "9b1cbc669fdcc93b28dc845817ef8fc8289954f2",
  "adapters/text/english-parser.js": "cadd6f011fc72781825a82090efc93c589dad650",
  "kernel/eot-rich.js": "fe27c04cd52cf7ce6e8023d89830205ff1868b2e",
  "kernel/universal-grammar.js": "d618b82c42d46a5c841c1ac0cddb784c70616b26",
  "kernel/cube.js": "8791f16524c8ac2113133e7ec2af38e5d4276bee",
};

test("the copies are byte for byte", () => {
  for (const [file, want] of Object.entries(BLOBS)) {
    const b = fs.readFileSync(new URL(`./as-trained/${file}`, import.meta.url));
    assert.equal(crypto.createHash("sha1").update(`blob ${b.length}\0`).update(b).digest("hex"), want, file);
  }
});

test("the copies load on their own", async () => {
  const { train } = await import("./as-trained/adapters/text/ud-parser.js"), { parseConllu } = await import("./as-trained/kernel/eot-rich.js");
  assert.equal(typeof train, "function"); assert.equal(typeof parseConllu, "function");
});
