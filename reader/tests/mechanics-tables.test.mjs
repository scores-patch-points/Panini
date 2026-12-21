import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs";
delete process.env.PANINI_SAYING; delete process.env.PANINI_BASIS_RECORD; // the defaults live in tables/
const { sayingVerbs } = await import("../organs/givers.js"), { basisRecords } = await import("../organs/carry-givers.js");

test("the saying verbs load from tables/ with no environment, and hold the verbs a person says things with", () => {
  const v = sayingVerbs(); assert.ok(v.size >= 300); for (const w of ["say", "reply", "answer", "cry"]) assert.ok(v.has(w), w); assert.ok(!v.has("begin"));
});
test("the table says where it came from and that its licence is unchecked", () => {
  const t = JSON.parse(fs.readFileSync(new URL("../../tables/ud-saying-verbs.json", import.meta.url), "utf8"));
  assert.equal(t.schema, "PaniniSayingVerbs@1"); assert.match(t.licence, /UNCHECKED/); assert.match(t.tested_on, /English only/); assert.ok(t.sayers.length > 100);
});
test("the cue record holds each cue's measured right/of, never a typed rate", () => {
  const r = basisRecords(); const cues = Object.keys(r).filter((k) => !k.startsWith("_") && k !== "schema"); assert.ok(cues.length >= 5);
  for (const c of cues) for (const m of r[c]) { assert.ok(Number.isInteger(m.right) && Number.isInteger(m.of) && m.of >= m.right && m.of > 0, c); assert.ok(m.cond && m.source, c); }
});
test('"off" is a stated gap: no list, no record', () => {
  process.env.PANINI_SAYING = "off"; assert.equal(sayingVerbs(), null); process.env.PANINI_BASIS_RECORD = "off"; assert.equal(basisRecords(), null);
});
