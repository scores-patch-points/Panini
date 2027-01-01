// The link data of a reading stands on the log once, however often the text is read and by whichever process; taken back, it may be written again. Needs PHAROS_REPO (the log library).
import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import { pathToFileURL } from "node:url";
const at = process.env.PHAROS_REPO ?? process.env.PHAROS_HOME ?? null, skip = at ? false : "no log library handed in";
test("the same link data is written once, by this process or a later one, and again when it was taken back", { skip }, async () => {
  const P = await import(pathToFileURL(path.join(at, "lib", "pharos.mjs")).href), dir = fs.mkdtempSync(path.join(os.tmpdir(), "link-data-")), gate = async (n) => (await import(`../the-fold/pharos-gate.mjs?process=${n}`)).linkDataToLog; // a module loaded anew remembers nothing, as a new process does
  const a = { doc: "d1", karaka: [{ head: "show", role: "kartṛ", arg: "Smith" }], bindings: [] }, b = { ...a, doc: "d2" }, there = () => P.entries(P.open("khora", { dir, writer: "looker", members: false })).filter((e) => e.kind === "panini.link_data");
  try { const one = await gate(1), two = await gate(2); one(dir, a); one(dir, a); two(dir, a); assert.equal(there().length, 1); two(dir, b); one(dir, b); assert.equal(there().length, 2, "another text with the same links is its own");
    P.weave(P.open("khora", { dir, writer: "panini", members: false }), { cell: "NUL·Figure", kind: "retract", addr: "retract:1", body: null, of: [there()[0].id] }); one(dir, there()[0].body); assert.equal(there().length, 3);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); } });
