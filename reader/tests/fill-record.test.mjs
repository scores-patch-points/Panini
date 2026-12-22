// fill-record.test.mjs — the gate writes one entry per field of a form, and one work record, to the pharos log (a temporary folder under node --test); nothing when the gate is off.
// Needs PHAROS_HOME (a pharos checkout), handed in as everywhere in this repository; skipped, and said so, without it.
import test from "node:test";
import assert from "node:assert/strict";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

const have = !!process.env.PHAROS_HOME;
const fills = (tag) => ({ form: `f-${tag}`, summary: { fields: 3, filled: 2, gaps: { unresolved_pronoun: 1 } }, fields: [
  { id: "where", question: "Where is X based ?", type: "string", status: "filled", value: "Portland", referent: "ref:auto:portland", said: "Portland", about: [{ role: "patient", referent: "ref:auto:x", said: "X", by: "referent" }], evidence: { sentence: 0, clause: "X is based in Portland.", sentenceAt: { order: 0, at: [0, 23], bytes: [0, 23] }, pred: "base", slot: "adhikaraṇa" } },
  { id: "year", question: "When was X founded ?", type: "integer", status: "filled", value: 1958, referent: null, said: "1958", about: [], evidence: { sentence: 1, address: { at: [40, 44], bytes: [40, 44] } } },
  { id: "born", question: "Where was she born ?", type: "string", status: "gap", reason: "unresolved_pronoun", about: [] },
] });

test("weaveFills writes one entry per field, with the referent and the typed reason, and one work record", { skip: !have && "set PHAROS_HOME to a pharos checkout" }, async () => {
  const { weaveFills } = await import("../the-fold/pharos-gate.mjs");
  const P = await import(pathToFileURL(path.join(process.env.PHAROS_HOME, "lib", "pharos.mjs")).href);
  const tag = `${Date.now()}-${process.pid}`, text = `a text that only this test writes ${tag}`;
  assert.equal(weaveFills({ text, fills: fills(tag) }), 3);
  const h = P.open("khora", { dir: path.join(os.tmpdir(), "khora-test-pharos"), writer: "khora" });
  const all = P.entries(h), mine = all.filter((e) => e.kind === "fill" && e.addr.includes(`:f-${tag}:`));
  assert.equal(mine.length, 3);
  assert.deepEqual(mine.map((e) => e.body.field).sort(), ["born", "where", "year"]);
  assert.equal(mine.find((e) => e.body.field === "where").body.referent, "ref:auto:portland");
  assert.equal(mine.find((e) => e.body.field === "born").body.reason, "unresolved_pronoun");
  assert.ok(!JSON.stringify(mine.map((e) => e.body)).includes("X is based in Portland"), "the document's sentence is not written to the log");
  assert.deepEqual(mine.find((e) => e.body.field === "where").body.evidence.sentenceAt.at, [0, 23], "its address is");
  assert.ok(all.some((e) => e.kind === "kind" && e.addr === "kind:fill"), "the kind is declared in the log");
  assert.ok(all.some((e) => e.kind === "work" && e.body?.what === "form.fill" && e.body.form === `f-${tag}` && e.body.filled === 2));
});

test("with the gate off nothing is written", { skip: !have && "set PHAROS_HOME to a pharos checkout" }, async () => {
  const { weaveFills } = await import("../the-fold/pharos-gate.mjs");
  const was = process.env.KHORA_NO_PHAROS_GATE; process.env.KHORA_NO_PHAROS_GATE = "1";
  try { assert.equal(weaveFills({ text: "x", fills: fills("off") }), 0); } finally { if (was === undefined) delete process.env.KHORA_NO_PHAROS_GATE; else process.env.KHORA_NO_PHAROS_GATE = was; }
});
