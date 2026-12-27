// language-mark.test.mjs: THE LANGUAGE MARK OF A READ IS THE SAME WHENEVER AND AFTER WHATEVER IT IS READ (owner: same question, library, reader and seed give the same answer word for word; no clocks, races or
// carry-over). Until 2026-12-27 each read started from the expectation the last read had left in the log, weighed by the seconds since. A carried state counts only where it is handed in with its time, and is
// then written in the answer. The first test needs nothing; the second goes through the reader's own gate and needs priors (KHORA_PRIORS_DIR) and pharos (PHAROS_HOME).
import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs"; import os from "node:os"; import path from "node:path";
import { languageLoop } from "../the-fold/language-loop.mjs";

const model = (code, known) => ({ code, unseen: 8, knows: (x) => known.includes(x), bits: (x) => (known.includes(x) ? 3 : 9) });
const held = [model("eng", ["the", "dog"]), model("fra", ["le", "chien"])];

test("a carried expectation is weighed at a time that is handed in, never at the clock's, and is written in the answer", (t) => {
  const from = { shares: { eng: 0.05, fra: 0.95 }, switches: 0, seen: 20, at: 1000, id: "before" }, read = (at, more) => { t.mock.method(Date, "now", () => at); return languageLoop(["le chien"], { assumed: "eng", held, from, ...more }); };
  assert.deepEqual(read(2000), read(9e9), "no time handed in: the clock must not stand in for it");
  assert.equal(read(2000).gap?.gap, "language_loop_time_not_given");
  const a = read(2000, { now: 1000 }); assert.deepEqual(read(9e9, { now: 1000 }), a);
  assert.deepEqual(a.expected.carried, { shares: from.shares, switches: 0, seen: 20, at: 1000, now: 1000 });
});

const need = !process.env.KHORA_PRIORS_DIR ? "no priors handed in (KHORA_PRIORS_DIR)" : !process.env.PHAROS_HOME ? "no pharos handed in (PHAROS_HOME)" : false;
test("through the reader's gate: a text is marked the same on an empty log, after another read, and at any later time", { skip: need }, async (t) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "language-mark-"));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  process.env.PHAROS_CHATTER = path.join(tmp, "chatter"); process.env.KHORA_NO_FOLD = "1"; delete process.env.KHORA_NO_PHAROS_GATE; delete process.env.KHORA_NO_LANGUAGE_LOOP;
  const { recordRead } = await import("../the-fold/pharos-gate.mjs");
  const real = Date.now.bind(Date); let ahead = 0; t.mock.method(Date, "now", () => real() + ahead);
  const read = (log, text) => { process.env.PHAROS = path.join(tmp, log); const w = { sentences: [{ text }], language: { stem: "eng" }, gaps: [] }; recordRead(w, text, { door: "test:language-mark", allowDegraded: true }); return { loop: w.languageLoop, gaps: w.gaps }; };
  const other = "helicóptero pfizer difundido contando.";
  for (const [i, text] of ["for maintaining onderstreepten thema.", "browden grevel smeik aikerit gads.", "definen herencia.", "The clerk signed the form."].entries()) {
    const alone = read(`alone-${i}`, text); assert.ok(alone.loop && !alone.loop.gap, JSON.stringify(alone.gaps));
    read(`after-${i}`, other);
    for (ahead of [0, 30_000, 3_600_000]) assert.deepEqual(read(`after-${i}`, text), alone, `${text} (${ahead / 1000} s later)`);
    ahead = 0;
  }
});
