// mode.test.mjs: COMMERCIAL OR NON-COMMERCIAL (reader/the-fold/mode.mjs). The owner, 2026-12-29: non-commercial things may be published "as long as we have different modes that include it or don't include it".
import test from "node:test"; import assert from "node:assert/strict"; import { spawnSync } from "node:child_process"; import { readFileSync, readdirSync } from "node:fs"; import { fileURLToPath } from "node:url";
const HERE = fileURLToPath(new URL(".", import.meta.url)), run = (code, PANINI_MODE) => spawnSync(process.execPath, ["--input-type=module", "-e", code], { cwd: HERE, encoding: "utf8", env: { ...process.env, ...(PANINI_MODE == null ? {} : { PANINI_MODE }) } });
const ask = `const { mode, nonCommercial } = await import("../the-fold/mode.mjs"), { whomTable } = await import("../adapters/text/whom.js"); console.log(JSON.stringify({ mode: mode(), nc: nonCommercial(), whom: !!whomTable() }));`;
test("the default is non-commercial; commercial is asked for by name; any other word is refused", () => {
  delete process.env.PANINI_MODE; assert.deepEqual(JSON.parse(run(ask, null).stdout), { mode: "noncommercial", nc: true, whom: true });
  assert.deepEqual(JSON.parse(run(ask, "commercial").stdout), { mode: "commercial", nc: false, whom: false }, "a table that says it is non-commercial is not read in commercial mode");
  const bad = run(ask, "free"); assert.notEqual(bad.status, 0); assert.match(bad.stderr, /"noncommercial" \(the default\) or "commercial"/); // regex-ok: our own message
});
test("every table under tables/nc/ says in its header that it is non-commercial, under which licence, and is entered so in the manifest", () => {
  const dir = new URL("../../tables/nc/", import.meta.url), manifest = JSON.parse(readFileSync(new URL("../../MANIFEST.json", import.meta.url), "utf8")); let names = []; try { names = readdirSync(dir).filter((f) => f.endsWith(".json")); } catch { names = []; }
  for (const f of names) { const t = JSON.parse(readFileSync(new URL(f, dir), "utf8")), e = manifest.find((x) => x.file === `nc/${f}`); assert.equal(t.noncommercial, true, f); assert.match(t.licence, /^CC BY-NC/, f); assert.ok(t.label, f); assert.ok(e && e.noncommercial === true, `${f} is not entered as non-commercial`);   // regex-ok: a licence tag
    for (const [stem, l] of Object.entries(t.languages)) assert.match(l.licence, /^CC BY-NC/, `${f} ${stem}: a language whose trees may be released belongs in the released table`); }   // regex-ok: a licence tag
});
const codec = `const R = await import("../reading.js"); let p = null; try { p = await R.rowsOfFor("est"); } catch { p = null; } console.log(JSON.stringify({ held: !!p?.grammar?.model, endings: !!p?.grammar?.model?.longEndings?.endings }));`;
test("a language whose endings were counted from non-commercial trees reads by them in non-commercial mode and without them in commercial mode", () => {
  const nc = JSON.parse(run(codec, null).stdout.trim().split("\n").at(-1)); if (!nc.held) return;   // the Estonian codec is not on this machine: nothing to tell apart
  assert.equal(nc.endings, true); assert.equal(JSON.parse(run(codec, "commercial").stdout.trim().split("\n").at(-1)).endings, false);
});
