import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs";
delete process.env.PANINI_SAYING; delete process.env.PANINI_BASIS_RECORD; // the defaults live in tables/
const { sayingVerbs, sayingVerbsLack } = await import("../organs/givers.js"), { basisRecords } = await import("../organs/carry-givers.js");

// THE LIST IS NOT SHIPPED (2026-12-24): it was counted over a library of mixed licence, so only its recipe is in the repository (scripts/learn-saying.py). A machine that has built one keeps it in tables/.
const LIST = new URL("../../tables/ud-saying-verbs.json", import.meta.url), HAVE = fs.existsSync(LIST), NONE = "the learned verbs of saying are not on this machine (not shipped: see givers.js sayingVerbs)";
test("the saying verbs load from tables/ with no environment, and hold the verbs a person says things with", { skip: HAVE ? false : NONE }, () => {
  const v = sayingVerbs(); assert.ok(v.size >= 300); for (const w of ["say", "reply", "answer", "cry"]) assert.ok(v.has(w), w); assert.ok(!v.has("begin")); assert.equal(sayingVerbsLack(), null);
});
test("the table says where it came from and what it was tested on", { skip: HAVE ? false : NONE }, () => {
  const t = JSON.parse(fs.readFileSync(LIST, "utf8"));
  assert.equal(t.schema, "PaniniSayingVerbs@1"); assert.ok(t.source && t.licence); assert.match(t.tested_on, /English only/); assert.ok(t.sayers.length > 100);
});
test("with no list in tables/ and none named, there is no list and the reader says it is absent (a stated gap, never a throw)", { skip: HAVE ? "this machine has a list of its own" : false }, () => {
  assert.equal(sayingVerbs(), null); const lack = sayingVerbsLack(); assert.equal(lack.gap, "no_saying_verbs"); assert.equal(lack.why, "absent"); assert.match(lack.detail, /not shipped/);
});
test("the list is not in the repository: git does not hold it", () => {
  assert.match(fs.readFileSync(new URL("../../.gitignore", import.meta.url), "utf8"), /^tables\/ud-saying-verbs\.json$/m);
});
test("the cue record holds each cue's measured right/of, never a typed rate", () => {
  const r = basisRecords(); const cues = Object.keys(r).filter((k) => !k.startsWith("_") && k !== "schema"); assert.ok(cues.length >= 5);
  for (const c of cues) for (const m of r[c]) { assert.ok(Number.isInteger(m.right) && Number.isInteger(m.of) && m.of >= m.right && m.of > 0, c); assert.ok(m.cond && m.source, c); }
});
test('"off" is a stated gap: no list, no record', () => {
  process.env.PANINI_SAYING = "off"; assert.equal(sayingVerbs(), null); assert.equal(sayingVerbsLack().why, "off"); process.env.PANINI_BASIS_RECORD = "off"; assert.equal(basisRecords(), null);
});
