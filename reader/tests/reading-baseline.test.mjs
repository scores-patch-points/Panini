// A reading change cannot land silently: the reading-critical files must hash to what eval/reading-baseline/BASELINE.json recorded.
import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
import { READING_FILES, sha } from "../../eval/reading-baseline/record.mjs";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", ".."); const B = JSON.parse(fs.readFileSync(path.join(ROOT, "eval/reading-baseline/BASELINE.json"), "utf8"));
test("every reading-critical file is the one the baseline was recorded with", () => {
  const changed = READING_FILES.filter((f) => B.files[f] !== sha(f));
  assert.deepEqual(changed, [], `the reading changed (${changed.join(", ")}) without eval/reading-baseline being re-recorded: measure it, then run: node eval/reading-baseline/record.mjs --note "..."`);
});
test("every record has a note", () => {
  assert.ok(B.recorded && Object.keys(B.files).length === READING_FILES.length);
  assert.match(fs.readFileSync(path.join(ROOT, "eval/reading-baseline/CHANGES.md"), "utf8"), /## \d{4}-\d{2}-\d{2}:/);
});
