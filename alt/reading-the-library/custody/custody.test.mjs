import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { documentsIn, headerOf, link, sha256, speakerOf, spanProves, verify } from "./custody.mjs";

const lib = process.env.PHAROS_LIB;
const skip = !lib && "set PHAROS_LIB to pharos's lib/pharos.mjs to run these";
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "custody-"));

test("the header is read as the file states it, and a speaker comes from the first source that exists", () => {
  const h = headerOf('---\ntitle: A\nauthor: "Mabini, Apolinario"\nlicense: public domain\n---\nbody');
  assert.equal(h.author, "Mabini, Apolinario");
  assert.deepEqual(speakerOf(h, "x.txt"), { name: "Mabini, Apolinario", from: "header.author", kind: "person" });
  assert.equal(speakerOf({}, "PRV_se0_ag2_f_01.txt").kind, "code");
  assert.equal(speakerOf({ attribution: "An Archive" }, "y.txt").kind, "institution");
  assert.equal(speakerOf({}, "z.txt").gap, "no_speaker");
});

test("a span proves a being only if the characters there are its surface", () => {
  assert.ok(spanProves({ surface: "Mr Matthews", spans: [[4, 16]] }, "and Mr. Matthews said"));
  assert.ok(!spanProves({ surface: "Mr Matthews", spans: [[0, 3]] }, "and Mr. Matthews said"));
});

test("the chain reaches the document, and a changed document breaks what rests on it", { skip }, async () => {
  const P = await import(pathToFileURL(path.resolve(lib)).href), dir = tmp(), docs = tmp();
  const text = '---\ntitle: T\nauthor: Someone\nlicense: public domain\n---\nCharlie met Mr. Matthews.';
  fs.writeFileSync(path.join(docs, "t.txt"), text);
  const h = P.open("khora", { dir, writer: "reader" });
  for (const [k, c] of [["act", "SIG·Figure"], ["being", "INS·Figure"]]) P.weave(h, { cell: "DEF·Figure", kind: "kind", addr: `kind:${k}`, body: { name: k, cell: c } });
  const sha = sha256(Buffer.from(text));
  P.weave(h, { cell: "SIG·Figure", kind: "act", addr: `sha256:${sha}`, body: { door: "test" } });
  const at = text.indexOf("Charlie");
  P.weave(h, { cell: "INS·Figure", kind: "being", addr: "ref:auto:charlie", body: { surface: "Charlie", surfaces: ["Charlie"], spans: [[at, at + 7]] } });
  const counts = link(P, open1(P, dir), documentsIn(docs));
  assert.equal(counts.beingsScoped, 1);
  assert.equal(counts.beingsUnproved, 0);
  const ok = verify(P, open1(P, dir), documentsIn(docs));
  assert.equal(ok.fallen, 0);
  assert.ok(ok.standing >= 4);
  fs.appendFileSync(path.join(docs, "t.txt"), " x");
  const broken = verify(P, open1(P, dir), documentsIn(docs));
  assert.ok(broken.fallen >= 4 && broken.standing === 0);
});
const open1 = (P, dir) => P.open("khora", { dir, writer: "claude.custody", frame: false });

test("an entry resting on two documents falls when either one changes", { skip }, async () => {
  const P = await import(pathToFileURL(path.resolve(lib)).href), dir = tmp(), docs = tmp();
  const texts = { "a.txt": "---\ntitle: A\nauthor: One\n---\nCharlie spoke.", "b.txt": "---\ntitle: B\nauthor: Two\n---\nMatthews spoke." };
  const h = P.open("khora", { dir, writer: "reader" });
  for (const [k, c] of [["act", "SIG·Figure"], ["being", "INS·Figure"], ["joint", "CON·Figure"]]) P.weave(h, { cell: "DEF·Figure", kind: "kind", addr: `kind:${k}`, body: { name: k, cell: c } });
  const beings = [];
  for (const [file, text] of Object.entries(texts)) {
    fs.writeFileSync(path.join(docs, file), text);
    P.weave(h, { cell: "SIG·Figure", kind: "act", addr: `sha256:${sha256(Buffer.from(text))}`, body: { door: "test" } });
    const name = text.includes("Charlie") ? "Charlie" : "Matthews", at = text.indexOf(name);
    beings.push(P.weave(h, { cell: "INS·Figure", kind: "being", addr: `ref:auto:${name.toLowerCase()}`, body: { surface: name, surfaces: [name], spans: [[at, at + name.length]] } }));
  }
  link(P, open1(P, dir), documentsIn(docs));
  const scoped = P.entries(open1(P, dir)).filter((e) => e.kind === "doc.being");
  P.weave(open1(P, dir), { cell: "CON·Figure", kind: "joint", addr: "joint:both", of: scoped.map((e) => e.id), body: {} });
  const joint = (r) => r.byKind.joint;
  assert.deepEqual(joint(verify(P, open1(P, dir), documentsIn(docs))), { reaches: 1, broken: 0, noDocument: 0 });
  // each document in turn: the entry must fall whichever one changed, not only the one that happens to be found first
  for (const file of Object.keys(texts)) {
    fs.appendFileSync(path.join(docs, file), " x");
    assert.deepEqual(joint(verify(P, open1(P, dir), documentsIn(docs))), { reaches: 0, broken: 1, noDocument: 0 }, `${file} changed`);
    fs.writeFileSync(path.join(docs, file), texts[file]);
  }
});
