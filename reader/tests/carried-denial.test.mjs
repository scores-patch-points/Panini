// a denial with no denying word is proposed only where smell and the dictionary agree, and is written to the hub with its reason
import { clauseOf } from "../adapters/text/carried-denial.mjs"; import { rowsOfFor } from "../reading.js"; import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import { pathToFileURL } from "node:url";
const repo = process.env.PHAROS_REPO, YES = "Smith declined to paint the mural.", NO = "Smith agreed to paint the mural.";
test("smell nominates, the dictionary decides, the hub holds it", { skip: repo ? false : "set PHAROS_REPO" }, async () => {
  const P = await import(pathToFileURL(path.join(repo, "lib/pharos.mjs")).href), { readingSpoke } = await import("../spoke.mjs");
  const on = async (smellFor) => { const h = P.open("hub", { dir: fs.mkdtempSync(path.join(os.tmpdir(), "hub-")), writer: "panini" }), s = readingSpoke({ P, h, reader: "ours", smellFor }); await s.ready("eng"); return { h, s, held: () => P.entries(h).filter((e) => e.kind === "panini.denial_proposed") }; };
  const all = await on(async () => ({ of: async (t) => t.map(() => true) })), got = await all.s.carried([YES, NO, "Smith never painted the mural."], "paint");
  assert.deepEqual([...got.found.keys()], [YES], "everything smells denied: the dictionary still refuses 'agreed'"); assert.equal(all.held().length, 1); assert.equal(all.held()[0].body.standing, "proposed"); assert.match(all.held()[0].body.places[0].because, /^decline/); // regex-ok: our own message
  const none = await on(async () => ({ of: async (t) => t.map(() => false) })); assert.equal((await none.s.carried([YES], "paint")).found.size, 0, "lesion: with no smell, nothing"); assert.equal(none.held().length, 0);
  const out = await on(async () => ({ gap: "no model" })), g = await out.s.carried([YES], "paint"); assert.equal(g.gap, "no model"); assert.equal(g.found.size, 0);
});

test("smell is given the denying word's clause and nothing else", async () => {
  const p = await rowsOfFor("eng", { reader: "ours" }), t = "He wanted to add a preface that explained how the government had failed to support the project.", rows = p.rowsOf(t), at = (w) => rows.find((r) => r.form === w).id;
  assert.equal(clauseOf(t, rows, at("wanted")), "He wanted to add a preface.", "the failure is somebody else's"); assert.match(clauseOf(t, rows, at("failed")), /the government had failed to support the project\.$/); // regex-ok: our own message
  assert.equal(clauseOf("xx", rows, at("wanted")), "He wanted to add a preface.", "offsets that do not fit the text: the words themselves");
});
