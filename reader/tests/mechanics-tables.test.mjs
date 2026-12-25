import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs"; import crypto from "node:crypto";
delete process.env.PANINI_SAYING; delete process.env.PANINI_BASIS_RECORD; // the defaults live in tables/
const { sayingVerbs, sayingVerbsLack } = await import("../organs/givers.js"), { basisRecords } = await import("../organs/carry-givers.js");

// THE LIST IS COUNTED OVER PERMITTED TEXTS ONLY (2026-12-25, scripts/saying-sources.py): it ships with the texts it was counted from, each with its licence, and the checksums of both.
const LIST = new URL("../../tables/saying-verbs-eng.json", import.meta.url), SOURCES = new URL("../../tables/saying-verbs-eng.sources.tsv", import.meta.url), SUMS = new URL("../../tables/saying-verbs-eng.sha256", import.meta.url);
const sha = (f) => crypto.createHash("sha256").update(fs.readFileSync(f)).digest("hex");
test("the saying verbs load from tables/ with no environment, and hold the verbs a person says things with", () => {
  const v = sayingVerbs(); assert.ok(v.size >= 100); for (const w of ["say", "reply", "answer", "cry"]) assert.ok(v.has(w), w); assert.ok(!v.has("begin")); assert.equal(sayingVerbsLack(), null);
});
test("the table says where it came from, under what licence, and what it was tested on", () => {
  const t = JSON.parse(fs.readFileSync(LIST, "utf8"));
  assert.equal(t.schema, "PaniniSayingVerbs@1"); assert.ok(t.source && t.attribution); assert.match(t.licence, /^CC BY-NC-SA 4\.0/); assert.equal(t.noncommercial, true); assert.doesNotMatch(t.licence, /UNCHECKED/); assert.match(t.tested_on, /English only/); assert.ok(t.sayers.length > 100);
});
test("every text the list was counted from is named with a permitted licence, and the checksums hold", () => {
  const t = JSON.parse(fs.readFileSync(LIST, "utf8")), rows = fs.readFileSync(SOURCES, "utf8").split("\n").slice(1).filter(Boolean).map((l) => l.split("\t")), PERMITTED = new Set(["public domain", "CC0", "CC BY"]);
  assert.equal(rows.length, t.sources.texts); assert.ok(rows.every((r) => r.length === 2 && PERMITTED.has(r[1])), "only ids and licence names, each licence a permitted one");
  const by = {}; for (const [, l] of rows) by[l] = (by[l] ?? 0) + 1; assert.deepEqual(by, t.sources.by_licence); assert.deepEqual(t.sources.share_alike, []);
  assert.equal(sha(SOURCES), t.sources.sha256);
  const doubted = new Set(fs.readFileSync(new URL("../../scripts/saying-licence-doubts.tsv", import.meta.url), "utf8").split("\n").slice(1).filter(Boolean).map((l) => l.split("\t")[0])); // labels that were checked and not taken
  assert.ok(doubted.size > 0); assert.deepEqual(rows.filter((r) => doubted.has(r[0])), [], "no text whose label was checked and not taken is counted");
  const sums = Object.fromEntries(fs.readFileSync(SUMS, "utf8").split("\n").filter(Boolean).map((l) => l.split("  ").reverse())); assert.equal(sums["saying-verbs-eng.json"], sha(LIST)); assert.equal(sums["saying-verbs-eng.sources.tsv"], sha(SOURCES));
});
test("the first list is not in the repository: git still ignores its path", () => {
  assert.ok(fs.readFileSync(new URL("../../.gitignore", import.meta.url), "utf8").split("\n").includes("tables/ud-saying-verbs.json"));
});
test("the cue record holds each cue's measured right/of, never a typed rate", () => {
  const r = basisRecords(); const cues = Object.keys(r).filter((k) => !k.startsWith("_") && k !== "schema"); assert.ok(cues.length >= 5);
  for (const c of cues) for (const m of r[c]) { assert.ok(Number.isInteger(m.right) && Number.isInteger(m.of) && m.of >= m.right && m.of > 0, c); assert.ok(m.cond && m.source, c); }
});
test('"off" is a stated gap: no list, no record', () => {
  process.env.PANINI_SAYING = "off"; assert.equal(sayingVerbs(), null); assert.equal(sayingVerbsLack().why, "off"); process.env.PANINI_BASIS_RECORD = "off"; assert.equal(basisRecords(), null);
});
