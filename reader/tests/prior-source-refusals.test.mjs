// One door, named refusals: a need that is absent is refused BY NAME (what, where it looked, how to get it), never read as thin output; the homes are reported with how each was chosen.
import test from "node:test"; import { fileURLToPath } from "node:url"; import assert from "node:assert/strict"; import { mkdtempSync, writeFileSync, mkdirSync } from "node:fs"; import { join } from "node:path"; import { tmpdir } from "node:os";
const empty = mkdtempSync(join(tmpdir(), "priors-")), full = mkdtempSync(join(tmpdir(), "priors-")); writeFileSync(join(full, "pos-eng.json"), "{\"ok\":1}");
const tables = mkdtempSync(join(tmpdir(), "tables-")); writeFileSync(join(tables, "ud-featctx-eng.json.gz"), "x");
const load = async (env) => { for (const k of ["KHORA_PRIORS_DIR", "FOLD_FEATCTX_DIR", "FOLD_UD_CODECS"]) delete process.env[k]; Object.assign(process.env, env); return import(`../the-fold/prior-source.mjs?${Math.random()}`); };
test("an absent need is refused by name: the file, every place looked, how to get it", async () => {
  const m = await load({ KHORA_PRIORS_DIR: empty });
  assert.throws(() => m.needPrior("pos-eng.json", { how: "set KHORA_PRIORS_DIR to a folder that holds it" }), (e) => e.code === "PRIOR_MISSING" && e.message.includes("pos-eng.json") && e.message.includes(empty) && e.message.includes("set KHORA_PRIORS_DIR"));
});
test("a held need is returned", async () => { const m = await load({ KHORA_PRIORS_DIR: full }); assert.deepEqual(m.needPrior("pos-eng.json"), { ok: 1 }); });
test("the table homes are one list, in one order: the named directory first, then this repository's tables, then the priors home", async () => {
  const m = await load({ KHORA_PRIORS_DIR: full, FOLD_FEATCTX_DIR: tables }); const d = m.featctxDirs();
  assert.equal(d[0], tables); assert.ok(d.includes(full)); const own = fileURLToPath(new URL("../../tables", import.meta.url)); assert.ok(d.indexOf(own) > 0 && d.indexOf(own) < d.indexOf(full));
});
test("homes are reported with how each was chosen", async () => {
  const m = await load({ KHORA_PRIORS_DIR: full, FOLD_FEATCTX_DIR: tables }); const r = m.homesReport();
  assert.equal(r.priors.dir, full); assert.equal(r.priors.chose, "env KHORA_PRIORS_DIR"); assert.equal(r.priors.held, true);
  assert.equal(r.tables.dirs[0].chose, "env FOLD_FEATCTX_DIR"); assert.equal(r.tables.dirs[0].held, true);
});
test("an unset, empty home is reported as not held, with the way to get it", async () => {
  const m = await load({ KHORA_PRIORS_DIR: empty }); const r = m.homesReport();
  assert.equal(r.priors.held, false); assert.match(r.priors.how, /KHORA_PRIORS_DIR/);
});
