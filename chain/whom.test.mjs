// the reader's step for a text's pointing words: one entry of its own, a rerun adds nothing, a changed reading rests on the one before, a gap is written as a gap
import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import { pathToFileURL } from "node:url";
import { writeWhom, KIND } from "./whom.mjs";
const pharos = process.env.PHAROS_REPO, read = (belief) => ({ whom: { words: [{ word: "She", at: [40, 43], kind: "Fem", possible: [{ id: "at:0", word: "Emma", belief }], say: undefined }] }, gaps: [] });
test("one entry a reading, resting on the one before; a read that could not be made is a gap on the log", { skip: !pharos && "PHAROS_REPO not set" }, async () => {
  const P = await import(pathToFileURL(path.join(pharos, "lib/pharos.mjs")).href), dir = fs.mkdtempSync(path.join(os.tmpdir(), "whom-")), at = { P, dir, doc: "d" };
  try { const a = writeWhom(at, read(0.6)); assert.equal(a.kind, KIND); assert.equal(writeWhom(at, read(0.6)), null); await new Promise((r) => setTimeout(r, 5));
    const b = writeWhom(at, read(0.9)); assert.deepEqual(b.of, [a.id]); await new Promise((r) => setTimeout(r, 5)); const c = writeWhom(at, { gaps: [{ gap: "hyperlexicon_unanswered" }] }); assert.deepEqual([c.body.words, c.body.gaps, c.of], [null, ["hyperlexicon_unanswered"], [b.id]]);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
