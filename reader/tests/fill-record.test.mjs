// fill-record.test.mjs — the gate writes one entry per field of a form, and one work record, to the pharos log (a temporary folder under node --test); nothing when the gate is off.
// Needs PHAROS_HOME (a pharos checkout), handed in as everywhere in this repository; skipped, and said so, without it.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { pathToFileURL } from "node:url";

const have = !!process.env.PHAROS_HOME;
// EVERY RUN HAS ITS OWN LOG: PHAROS (and PHAROS_CHATTER) are pointed at a fresh temp folder for this process only, so what the test asserts (a kind declared, a cell) was written by THIS run, never left by an earlier one,
// and an exported PHAROS can never be written to by a test. node --test runs each file in its own process.
const logRoot = fs.mkdtempSync(path.join(os.tmpdir(), "fill-record-"));
if (have) { process.env.PHAROS = path.join(logRoot, "log"); process.env.PHAROS_CHATTER = path.join(logRoot, "chat"); }
test.after(() => fs.rmSync(logRoot, { recursive: true, force: true }));
const logDir = () => undefined;   // the gate writes where PHAROS says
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
  const h = P.open("khora", { dir: logDir(), writer: "khora" });
  const all = P.entries(h), mine = all.filter((e) => e.kind === "fill" && e.addr.includes(`:f-${tag}:`));
  assert.equal(mine.length, 3);
  assert.deepEqual(mine.map((e) => e.body.field).sort(), ["born", "where", "year"]);
  assert.equal(mine.find((e) => e.body.field === "where").body.referent, "ref:auto:portland");
  assert.equal(mine.find((e) => e.body.field === "born").body.reason, "unresolved_pronoun");
  assert.ok(!JSON.stringify(mine.map((e) => e.body)).includes("X is based in Portland"), "the document's sentence is not written to the log");
  assert.deepEqual(mine.find((e) => e.body.field === "where").body.evidence.sentenceAt.at, [0, 23], "its address is");
  const decl = all.find((e) => e.kind === "kind" && e.addr === "kind:fill");
  assert.ok(decl, "the kind is declared in the log, by this run"); assert.equal(decl.cell, "DEF·Figure"); assert.equal(decl.body.cell, "INS·Figure"); assert.match(decl.body.why, /provisional/); assert.equal(decl.body.schema.latest, "at");
  assert.ok(mine.every((e) => e.cell === "INS·Figure"));
  assert.ok(all.some((e) => e.kind === "work" && e.body?.addr === `sha256:${crypto.createHash("sha256").update(text).digest("hex")}`), "the work record carries the read's own address (sha256:<hash>), so it joins the act exactly");
  assert.ok(all.some((e) => e.kind === "work" && e.body?.what === "form.fill" && e.body.form === `f-${tag}` && e.body.filled === 2));
});

test("with the gate off nothing is written", { skip: !have && "set PHAROS_HOME to a pharos checkout" }, async () => {
  const { weaveFills } = await import("../the-fold/pharos-gate.mjs");
  const was = process.env.KHORA_NO_PHAROS_GATE; process.env.KHORA_NO_PHAROS_GATE = "1";
  try { assert.equal(weaveFills({ text: "x", fills: fills("off") }), 0); } finally { if (was === undefined) delete process.env.KHORA_NO_PHAROS_GATE; else process.env.KHORA_NO_PHAROS_GATE = was; }
});

// ---- the clause frames: woven once per document, read back by address, superseded by a re-read
const framesBase = (marker) => ({ chars: 40, crlf: false, sentences: [{ order: 0, at: [0, 40], bytes: [0, 40] }], cast: [{ ref: "ref:auto:x", surface: "X", allSurfaces: ["X"] }],
  frames: [{ pred: marker, denied: false, held: null, hole: null, slot: null, asked: false, order: 0, roles: { agent: { key: "x", ref: "ref:auto:x", said: "X", pron: false, address: { order: 0, at: [0, 1], bytes: [0, 1] } }, patient: null } }] });

test("weaveClauses writes ONE entry per document; framesFromLog reads back the same frames; a re-weave supersedes; no sentence of the document is in it", { skip: !have && "set PHAROS_HOME to a pharos checkout" }, async () => {
  const { weaveClauses, framesFromLog } = await import("../the-fold/pharos-gate.mjs");
  const P = await import(pathToFileURL(path.join(process.env.PHAROS_HOME, "lib", "pharos.mjs")).href);
  const tag = `${Date.now()}-${process.pid}`, text = `X founded the garden at the corner of nowhere and elsewhere ${tag}.`;
  assert.deepEqual(framesFromLog({ text }), { gap: "not_in_log" }, "a document never woven is a typed gap, not an empty answer");
  const first = weaveClauses({ text, base: framesBase("found") }); assert.equal(first.woven, 1); assert.ok(first.bytes > 0);
  const got = framesFromLog({ text }); assert.deepEqual(got.base, JSON.parse(JSON.stringify(framesBase("found"))));
  await new Promise((r) => setTimeout(r, 15));
  assert.equal(weaveClauses({ text, base: framesBase("plant") }).woven, 1);
  assert.equal(framesFromLog({ text }).base.frames[0].pred, "plant", "the later weave is the current one");
  assert.equal(framesFromLog({ doc: got.doc }).base.frames[0].pred, "plant", "found by the document's hash alone");
  const h = P.open("khora", { dir: logDir(), writer: "khora" });
  const mine = P.entries(h).filter((e) => e.kind === "clauses" && e.addr === got.doc); assert.equal(mine.length, 2, "both are in the log (append-only); the later is current");
  assert.ok(!JSON.stringify(mine.map((e) => e.body)).includes("founded the garden"), "the document's words are not in the entry");
  assert.deepEqual(P.latestRuleOf(h, "clauses"), { ...P.latestRuleOf(h, "clauses"), rule: "at" });
});

test("a frames entry too large to weave is a typed gap, and with the gate off nothing is written or read", { skip: !have && "set PHAROS_HOME to a pharos checkout" }, async () => {
  const { weaveClauses, framesFromLog } = await import("../the-fold/pharos-gate.mjs");
  const big = framesBase("big"); big.frames = Array.from({ length: 16000 }, () => big.frames[0]).map((x, i) => ({ ...x, order: i, roles: { agent: { ...x.roles.agent, said: "y".repeat(80) }, patient: null } }));
  assert.equal(weaveClauses({ text: "huge", base: big }).gap, "frames_too_large");
  const was = process.env.KHORA_NO_PHAROS_GATE; process.env.KHORA_NO_PHAROS_GATE = "1";
  try { assert.deepEqual(weaveClauses({ text: "x", base: framesBase("off") }), { woven: 0 }); assert.deepEqual(framesFromLog({ text: "x" }), { gap: "no_log" }); } finally { if (was === undefined) delete process.env.KHORA_NO_PHAROS_GATE; else process.env.KHORA_NO_PHAROS_GATE = was; }
});

test("a repeated fill leaves one current entry per field; ids with ':' cannot make two forms collide; an unnamed form is named by its questions", { skip: !have && "set PHAROS_HOME to a pharos checkout" }, async () => {
  const { weaveFills } = await import("../the-fold/pharos-gate.mjs");
  const P = await import(pathToFileURL(path.join(process.env.PHAROS_HOME, "lib", "pharos.mjs")).href);
  const text = `a text for the repeat test ${Date.now()}`, h = () => P.open("khora", { dir: logDir(), writer: "khora" });
  const one = (form, id) => ({ form, summary: { fields: 1, filled: 0, gaps: {} }, fields: [{ id, question: "q ?", type: "string", status: "gap", reason: "no_clause" }] });
  assert.equal(weaveFills({ text, fills: one("a:b", "c") }), 1); assert.equal(weaveFills({ text, fills: one("a", "b:c") }), 1);
  const cur = P.current(h(), { kind: "fill" }).filter((e) => e.addr.startsWith(P.canonical ? "" : ""));   // both forms are current: their addresses differ
  const addrs = new Set(P.entries(h()).filter((e) => e.kind === "fill" && (e.body.form === "a:b" || e.body.form === "a")).map((e) => e.addr)); assert.equal(addrs.size, 2, "'a:b'+'c' and 'a'+'b:c' are two addresses");
  weaveFills({ text, fills: one("a", "b:c") });   // the same fill again
  assert.equal(P.current(h(), { kind: "fill" }).filter((e) => e.body.form === "a").length, 1, "re-filling the same text and form leaves ONE current entry");
  const two = { form: "rep", summary: { fields: 2, filled: 0, gaps: {} }, fields: [{ id: "x", question: "q ?", type: "string", status: "gap", reason: "a" }, { id: "x", question: "q ?", type: "string", status: "gap", reason: "b" }] };
  assert.equal(weaveFills({ text, fills: two }), 1, "a repeated id in one result is one entry (the last), and the count says so");
});
