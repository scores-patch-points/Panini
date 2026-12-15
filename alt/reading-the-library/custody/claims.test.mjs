import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { documentsIn, link, sha256, verify } from "./custody.mjs";
import { claimsOf, linkClaims } from "./claims.mjs";

const lib = process.env.PHAROS_LIB;
const skip = !lib && "set PHAROS_LIB to pharos's lib/pharos.mjs to run these";
const open1 = (P, dir) => P.open("khora", { dir, writer: "claude.custody", frame: false });
// a small full read: one main clause, one conditional, one negated main clause
const read = (sha) => ({ textSha256: `sha256:${sha}`, sentences: [
  { order: 0, offset: 0, clause: [{ id: "c0", relation: "root", marker: null, polarity: "+", subject: "Thou", predicate: "shalt love", object: "thy country" }, { id: "c1", relation: "adverbial", marker: "if", polarity: "+", subject: "he", predicate: "comes", object: null }] },
  { order: 1, offset: 40, clause: [{ id: "c0", relation: "root", marker: null, polarity: "-", subject: "I", predicate: "did not go", object: null }] }] });

test("a clause is asserted only when it is a main clause with no marker", () => {
  const cs = claimsOf(read("x"));
  assert.deepEqual(cs.map((c) => [c.sentence, c.clause, c.asserted]), [[0, "c0", true], [0, "c1", false], [1, "c0", true]]);
  assert.equal(cs[2].polarity, "-");
});

test("claims cite their document's speaker and the document, and fall with the document", { skip }, async () => {
  const P = await import(pathToFileURL(path.resolve(lib)).href), dir = fs.mkdtempSync(path.join(os.tmpdir(), "claims-")), docs = fs.mkdtempSync(path.join(os.tmpdir(), "claims-docs-"));
  const text = "---\ntitle: T\nauthor: Someone\nlicense: public domain\n---\nThou shalt love thy country.";
  fs.writeFileSync(path.join(docs, "t.txt"), text);
  const sha = sha256(Buffer.from(text)), h = P.open("khora", { dir, writer: "reader" });
  P.weave(h, { cell: "DEF·Figure", kind: "kind", addr: "kind:act", body: { name: "act", cell: "SIG·Figure" } });
  P.weave(h, { cell: "SIG·Figure", kind: "act", addr: `sha256:${sha}`, body: { door: "test" } });
  link(P, open1(P, dir), documentsIn(docs));
  const counts = linkClaims(P, open1(P, dir), [read(sha), read("0".repeat(64))]);
  assert.deepEqual([counts.documents, counts.claims, counts.asserted, counts.documentsWithoutCustody], [1, 3, 2, 1], "a read of a document the log has no custody of is counted and skipped");
  const es = P.entries(open1(P, dir)), claims = es.filter((e) => e.kind === "doc.claim"), spk = es.find((e) => e.kind === "doc.speaker");
  assert.equal(claims.length, 3);
  for (const c of claims) { assert.ok(c.of.includes(spk.id)); assert.equal(c.body.speakerScope, "document"); assert.equal(c.body.speakerKind, "person"); }
  assert.equal(verify(P, open1(P, dir), documentsIn(docs)).byKind["doc.claim"].reaches, 3);
  fs.appendFileSync(path.join(docs, "t.txt"), " x");
  assert.deepEqual(verify(P, open1(P, dir), documentsIn(docs)).byKind["doc.claim"], { reaches: 0, broken: 3, noDocument: 0 });
});
