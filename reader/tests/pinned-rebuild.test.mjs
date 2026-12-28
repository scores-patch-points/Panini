// pinned-rebuild.test.mjs — a released codec is made again from its pin alone, and anything that does not match its pin is refused, never replaced (scripts/rebuild.mjs, scripts/codec-hash.mjs, bank/pins/).
import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import crypto from "node:crypto"; import { spawnSync } from "node:child_process"; import { fileURLToPath } from "node:url";
import { holes, obtain, rebuild } from "../../scripts/rebuild.mjs"; import { codecHash } from "../../scripts/codec-hash.mjs";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../.."), PINS = path.join(ROOT, "bank/pins");
const sha = (b) => crypto.createHash("sha256").update(b).digest("hex"), tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "pin-"));
const codec = (words, meta = {}) => ({ schema: "UDParser@1", labels: ["root"], meta: { seed: "s", ...meta }, tagger: { classes: ["X"], w: words }, parser: { classes: ["SHIFT"], w: {} }, lexicon: { form: {} } });

test("the content hash ignores the build's date and what the release scrub touches, and nothing else", () => {
  const a = codecHash(codec({ "w\u0001dog": [0, 1], "s0w.d\u0001www.example.org": [0, 2] }, { builtAt: "one" })), b = codecHash(codec({ "w\u0001dog": [0, 1], "s0w.d\u0001<URL_7>": [0, 2] }, { builtAt: "two" }));
  assert.equal(a.sha256, b.sha256); assert.equal(a.leftOut, 1);
  const long = codecHash(codec({ "w\u0001dog": [0, -0.6802, 1, 12.34567] })); assert.equal(long.leftOut, 0); assert.notEqual(long.sha256, codecHash(codec({ "w\u0001dog": [0, -0.6803, 1, 12.34567] })).sha256);   // weights are never judged as addresses
  assert.notEqual(a.sha256, codecHash(codec({ "w\u0001dog": [0, 3] })).sha256); assert.notEqual(a.sha256, codecHash(codec({ "w\u0001dog": [0, 1] }, { seed: "t" })).sha256);
});
test("an input is taken only by its hash: a later place serves when an earlier one holds other bytes, and none serving is a refusal", async () => {
  const d = tmp(); try {
    fs.writeFileSync(path.join(d, "old"), "other"); fs.writeFileSync(path.join(d, "good"), "wanted"); const i = { path: "data/x", sha256: sha("wanted"), from: [path.join(d, "old"), path.join(d, "good")] };
    assert.equal(String(await obtain(i)), "wanted"); await assert.rejects(obtain({ ...i, from: [path.join(d, "old"), path.join(d, "gone")] }), /no place gave/);   // regex-ok: our own message
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
});
test("a pin with a gap, and a commit that is not held, are refused", async () => {
  const d = tmp(); try {
    fs.writeFileSync(path.join(d, "in"), "x"); const pin = { schema: "CodecPin@1", codec: "c.json.gz", trainer: { commit: "0".repeat(40) }, command: ["t.mjs"], expected: { contentHash: "0".repeat(64) }, inputs: [{ path: "data/x", sha256: sha("x"), from: [path.join(d, "in")] }] };
    assert.deepEqual(holes(pin), []); assert.ok(holes({ ...pin, trainer: { commit: "main" } }).length); assert.ok(holes({ ...pin, inputs: [{ path: "../x", sha256: null, from: [] }] }).length);
    await assert.rejects(rebuild({ ...pin, gaps: ["a hole"] }, { out: path.join(d, "a"), say: () => {} }), /not pinned: a hole/);
    await assert.rejects(rebuild(pin, { out: path.join(d, "b"), say: () => {} }), /is not held/);   // regex-ok: our own message
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
});
test("every filed pin either can be followed or says what it lacks", () => {
  const files = fs.readdirSync(PINS); assert.ok(files.length > 70);
  for (const f of files) { const p = JSON.parse(fs.readFileSync(path.join(PINS, f), "utf8")); assert.equal(f, p.codec.replace(".json.gz", ".json")); if (!p.gaps?.length) assert.deepEqual(holes(p), [], f); }
});
test("an input joined from parts, and one inside an archive, are taken by the hash of what comes out", async () => {
  const d = tmp(); try {
    fs.writeFileSync(path.join(d, "a"), "one "); fs.writeFileSync(path.join(d, "b"), "two"); const joined = { path: "data/x", sha256: sha("one two"), from: [], concat: [{ from: [path.join(d, "a")] }, { from: [path.join(d, "b")] }] };
    assert.equal(String(await obtain(joined)), "one two"); await assert.rejects(obtain({ ...joined, concat: [...joined.concat].reverse() }), /parts joined/);   // regex-ok: our own message
    assert.equal(spawnSync("tar", ["-czf", path.join(d, "t.tar.gz"), "-C", d, "b"]).status, 0); assert.equal(String(await obtain({ path: "data/y", sha256: sha("two"), from: [{ archive: path.join(d, "t.tar.gz"), member: "b" }] })), "two");
  } finally { fs.rmSync(d, { recursive: true, force: true }); }
});
