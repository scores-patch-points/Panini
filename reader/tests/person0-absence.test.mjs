import test from "node:test"; import assert from "node:assert/strict";
import { addressOfFeature, taxonomyGaps, cellCoverage } from "../kernel/universal-grammar.js";

test("Person=0 (the impersonal) sits at NUL·Figure, declared, with the evidence in its reason", () => {
  const a = addressOfFeature("Person", "0");
  assert.equal(a.cell, "NUL·Figure"); assert.equal(a.basis, "declared"); assert.match(a.reason, /ABSENCE-RESULT/);
});
test("the other persons did not move, and the table is still complete", () => {
  assert.equal(addressOfFeature("Person", "3").cell, "INS·Figure"); assert.equal(addressOfFeature("Person", "4").cell, "INS·Figure"); assert.equal(addressOfFeature("Person", "1").cell, "SIG·Ground");
  assert.deepEqual(taxonomyGaps(), []);
});
test("NUL·Figure is no longer empty", () => {
  assert.ok(cellCoverage().find((c) => c.cell === "NUL·Figure").count >= 1);
});
