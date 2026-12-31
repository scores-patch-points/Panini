// a question answered from the dictionary's reading is not read whole; one that nobody looks up, or that is not found, is
import { test } from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import { pathToFileURL } from "node:url"; import { answeredFirst, awaited } from "../../chain/saying-read.mjs";
const at = process.env.PHAROS_LIB ?? (process.env.PHAROS_REPO ? path.join(process.env.PHAROS_REPO, "lib/pharos.mjs") : null), skip = at ? false : "PHAROS_LIB or PHAROS_REPO is not set", lib = at && (at.startsWith("file:") ? at : pathToFileURL(at).href); // the installer gives an address, a person a path
const put = (P, dir, kind, body) => { const h = P.open("reading", { dir, writer: "elinor" }); if (!P.hasKind(h, kind)) P.weave(h, { cell: "DEF·Figure", kind: "kind", addr: `kind:${kind}`, body: { name: kind, cell: "SIG·Ground" } }); P.weave(h, { cell: "SIG·Ground", kind, addr: `${kind}:${body.saying}`, body }); };
test("the reader waits only for one who says it is looking", { skip }, async () => {
  const P = await import(lib), dir = fs.mkdtempSync(path.join(os.tmpdir(), "answered-")); try {
    let t = Date.now(); assert.equal(await answeredFirst({ P, dir, saying: "a", begins: 300 }), false); assert.ok(Date.now() - t < 2000, "nobody was looking: it goes on at once");
    put(P, dir, "answer.looking", { saying: "b" }); setTimeout(() => put(P, dir, "answer.looked", { saying: "b", found: true }), 500); assert.equal(await answeredFirst({ P, dir, saying: "b", begins: 300 }), true, "found, after more than `begins`");
    put(P, dir, "answer.looking", { saying: "c" }); put(P, dir, "answer.looked", { saying: "c", found: false }); assert.equal(await answeredFirst({ P, dir, saying: "c" }), false);
    put(P, dir, "answer.looking", { saying: "d" }); t = Date.now(); assert.equal(await answeredFirst({ P, dir, saying: "d", begins: 200, most: 700 }), false, "one who never comes back is not waited for for ever"); assert.ok(Date.now() - t < 3000);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); } });
test("what a saying waits for does not give way to that saying; everything else does", { skip }, async () => {
  const P = await import(lib), { openStep } = await import("../../chain/asked-read.mjs"), dir = fs.mkdtempSync(path.join(os.tmpdir(), "awaited-")), talk = path.join(dir, "talk"); if (!P.speaking || !P.giveWay) return; try {
    assert.equal(awaited({ P, dir }), false, "nobody has talked here"); fs.mkdirSync(talk);
    const step = openStep({ P, dir, is: { stamp: "r", files: 0 }, running: true }), h = P.open("asked", { dir, writer: "tekne", members: false }), kind = "tekne.to_read"; P.weave(h, { cell: "DEF·Figure", kind: "kind", addr: `kind:${kind}`, body: { name: kind, cell: "INS·Figure" } });
    const ask = (t) => P.weave(h, { cell: "INS·Figure", kind, addr: `to_read:${t}`, body: { as: "cells", n: 1, texts: P.putBlob(h, Buffer.from(JSON.stringify([t]))) } }), over = P.speaking(dir); let n = null;
    ask("places"); const first = step.answerAll().then((x) => { n = x; }); await new Promise((r) => setTimeout(r, 500)); assert.equal(n, null, "somebody is speaking and does not wait for this: they go first");
    put(P, talk, "answer.looking", { saying: "a" }); assert.equal(awaited({ P, dir }), true); await Promise.race([first, new Promise((r) => setTimeout(r, 3000))]); assert.equal(n, 1, "it is this that they wait for: it is read while they speak");
    put(P, talk, "answer.looked", { saying: "a", found: true }); assert.equal(awaited({ P, dir }), false); over();
  } finally { fs.rmSync(dir, { recursive: true, force: true }); } });
