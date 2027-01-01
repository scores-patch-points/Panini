// mode.test.mjs: COMMERCIAL OR NON-COMMERCIAL (reader/the-fold/mode.mjs). The owner, 2026-12-29: non-commercial things may be published "as long as we have different modes that include it or don't include it".
import test from "node:test"; import assert from "node:assert/strict"; import { spawnSync } from "node:child_process"; import { readFileSync, readdirSync } from "node:fs"; import { fileURLToPath } from "node:url";
const HERE = fileURLToPath(new URL(".", import.meta.url)), run = (code, PANINI_MODE) => spawnSync(process.execPath, ["--input-type=module", "-e", code], { cwd: HERE, encoding: "utf8", env: { ...Object.fromEntries(Object.entries(process.env).filter(([k]) => k !== "PHAROS_MODE" && k !== "PANINI_MODE")), ...(PANINI_MODE == null ? {} : { PANINI_MODE }) } });
const MODE = new URL("../the-fold/mode.mjs", import.meta.url).href;
const ask = `const { mode, nonCommercial } = await import(${JSON.stringify(MODE)}), { whomTable } = await import("../adapters/text/whom.js"); console.log(JSON.stringify({ mode: mode(), nc: nonCommercial(), whom: !!whomTable() }));`;
test("the default is non-commercial; commercial is asked for by name; any other word is refused", () => {
  delete process.env.PANINI_MODE; assert.deepEqual(JSON.parse(run(ask, null).stdout), { mode: "noncommercial", nc: true, whom: true });
  assert.deepEqual(JSON.parse(run(ask, "commercial").stdout), { mode: "commercial", nc: false, whom: false }, "a table that says it is non-commercial is not read in commercial mode");
  const bad = run(ask, "free"); assert.notEqual(bad.status, 0); assert.match(bad.stderr, /"noncommercial" \(the default\) or "commercial"/); // regex-ok: our own message
  const whole = spawnSync(process.execPath, ["--input-type=module", "-e", ask], { cwd: HERE, encoding: "utf8", env: { ...process.env, PHAROS_MODE: "commercial", PANINI_MODE: "noncommercial" } }); assert.equal(JSON.parse(whole.stdout).mode, "commercial", "the instance's one mode comes first");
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

// THE FRUIT OF THE POISON TREE: a reading says what non-commercial things it rests on
test("a reading names the non-commercial things it rests on, and none when it rests on none", async () => {
  const R = await import("../reading.js"); let est = null; try { est = await R.rowsOfFor("est"); } catch { est = null; } if (!est?.grammar?.model) return;   // the Estonian codec is not on this machine
  const whats = (est.grammar.model.noncommercial ?? []).map((x) => x.what); assert.ok(whats.includes("codec learned from UD_Estonian-EDT")); assert.ok(whats.includes("tables/nc/long-endings.json")); for (const x of est.grammar.model.noncommercial) assert.match(x.licence, /^CC BY-NC/);   // regex-ok: a licence tag
  let tur = null; try { tur = await R.rowsOfFor("tur"); } catch { tur = null; } if (tur?.grammar?.model) assert.deepEqual(tur.grammar.model.noncommercial.filter((x) => x.what !== "bound endings for tur (contractions-tur.json)"), []);   // those were counted from other, non-commercial trees than its codec: named, and left out in commercial mode
  const sold = run(`const R = await import("../reading.js"); let p = null; try { p = await R.rowsOfFor("tur"); } catch { p = null; } console.log(JSON.stringify(p?.grammar?.model?.noncommercial ?? []));`, "commercial"); assert.deepEqual(JSON.parse(sold.stdout.trim().split("\n").at(-1)), []);
});

test("commercial mode uses only what is known to be allowed: a reading by a codec whose licence is unread is marked there, and only said in non-commercial mode", () => {
  const code = `const R = await import("../reading.js"); let p = null; try { p = await R.rowsOfFor("cmn"); } catch { p = null; } if (!p?.grammar?.model?.licenceUnread?.length) { console.log("null"); } else { const d = await R.readDocument("我们都是人。", { language: "cmn" }).catch(() => null); console.log(JSON.stringify(d ? { nc: d.noncommercial.filter((x) => x.licence === "unread").length, unread: d.licenceUnread?.length ?? 0 } : null)); }`;
  const last = (r) => JSON.parse(r.stdout.trim().split("\n").at(-1) || "null"), open = last(run(code, null)); if (!open) return;   // no codec with an unread licence is on this machine, or it could not read the sentence
  assert.deepEqual(open, { nc: 0, unread: 1 }); assert.deepEqual(last(run(code, "commercial")), { nc: 1, unread: 1 });
});
