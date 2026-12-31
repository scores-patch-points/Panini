// a question answered from the dictionary's reading is not read whole; one that nobody looks up, or that is not found, is
import { test } from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import { pathToFileURL } from "node:url"; import { answeredFirst } from "../../chain/saying-read.mjs";
const at = process.env.PHAROS_LIB ?? (process.env.PHAROS_REPO ? path.join(process.env.PHAROS_REPO, "lib/pharos.mjs") : null), skip = at ? false : "PHAROS_LIB or PHAROS_REPO is not set";
const put = (P, dir, kind, body) => { const h = P.open("reading", { dir, writer: "elinor" }); if (!P.hasKind(h, kind)) P.weave(h, { cell: "DEF·Figure", kind: "kind", addr: `kind:${kind}`, body: { name: kind, cell: "SIG·Ground" } }); P.weave(h, { cell: "SIG·Ground", kind, addr: `${kind}:${body.saying}`, body }); };
test("the reader waits only for one who says it is looking", { skip }, async () => {
  const P = await import(pathToFileURL(at).href), dir = fs.mkdtempSync(path.join(os.tmpdir(), "answered-")); try {
    let t = Date.now(); assert.equal(await answeredFirst({ P, dir, saying: "a", begins: 300 }), false); assert.ok(Date.now() - t < 2000, "nobody was looking: it goes on at once");
    put(P, dir, "answer.looking", { saying: "b" }); setTimeout(() => put(P, dir, "answer.looked", { saying: "b", found: true }), 500); assert.equal(await answeredFirst({ P, dir, saying: "b", begins: 300 }), true, "found, after more than `begins`");
    put(P, dir, "answer.looking", { saying: "c" }); put(P, dir, "answer.looked", { saying: "c", found: false }); assert.equal(await answeredFirst({ P, dir, saying: "c" }), false);
    put(P, dir, "answer.looking", { saying: "d" }); t = Date.now(); assert.equal(await answeredFirst({ P, dir, saying: "d", begins: 200, most: 700 }), false, "one who never comes back is not waited for for ever"); assert.ok(Date.now() - t < 3000);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); } });
