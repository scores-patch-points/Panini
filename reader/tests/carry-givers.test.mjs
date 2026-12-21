import { execFileSync } from "node:child_process"; import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs"; import os from "node:os"; import path from "node:path";
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "basis-")), file = path.join(dir, "record.json");
fs.writeFileSync(file, JSON.stringify({ "tag after": [{ cond: "test", right: 3, of: 4 }] }));
process.env.PANINI_BASIS_RECORD = file;
const { carryGivers } = await import("../organs/carry-givers.js");

const text = '"Come," said Tom.', w = { eot: [{ offset: 0 }], cast: [{ ref: "ref:auto:tom", mentionSpans: [[13, 16]] }], givers: [{ ladder: [{ rung: 0, who: "the text", basis: "it is written here" }] }] };

test("a quotation's speaker is added as a possibility, with the measured record of its cue, and nothing is overwritten", () => {
  const [g] = carryGivers(text, w), top = g.ladder.at(-1);
  assert.equal(g.ladder.length, 2); assert.equal(g.ladder[0].who, "the text");
  assert.equal(top.who, "tom"); assert.equal(top.possible, true); assert.equal(top.carried, true);
  assert.deepEqual(top.record, [{ cond: "test", right: 3, of: 4 }]);
});
test("with no record handed in, the name is still offered as a possibility and its record is a stated gap (null)", () => {
  const code = `import { carryGivers } from ${JSON.stringify(new URL("../organs/carry-givers.js", import.meta.url).href)};
    const text = ${JSON.stringify(text)}, w = ${JSON.stringify(w)}; const t = carryGivers(text, w)[0].ladder.at(-1); console.log(JSON.stringify({ who: t.who, possible: t.possible, record: t.record }));`;
  const env = { ...process.env }; env.PANINI_BASIS_RECORD = "off";
  const out = JSON.parse(execFileSync(process.execPath, ["--input-type=module", "-e", code], { env, encoding: "utf8" }));
  assert.deepEqual(out, { who: "tom", possible: true, record: null });
});
