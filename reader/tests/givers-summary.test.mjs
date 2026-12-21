import test from "node:test"; import assert from "node:assert/strict";
import { giversSummary, MAX_ROWS } from "../organs/givers-summary.js";

const text = { ladder: [{ rung: 0, who: "the text" }] };
test("only sentences with a giver beyond the text are written, in a compact row", () => {
  const s = giversSummary({ givers: [text, { ladder: [{ rung: 0 }, { rung: 4, who: "tom", person: null, carried: true, cue: "tag after", record: [{ right: 3, of: 4, cond: "x" }] }] }, { ladder: [{ rung: 0 }, { rung: 2, who: "he", person: "3" }] }] });
  assert.deepEqual(s, { sentences: 3, withGiver: 2, rows: [[1, 4, "tom", null, "tag after", [[3, 4]]], [2, 2, "he", "3"]] });
});
test("no ladder, no entry; a carried name with no record says so (null)", () => {
  assert.equal(giversSummary({}), null);
  assert.deepEqual(giversSummary({ givers: [{ ladder: [{ rung: 0 }, { rung: 4, who: "ann", carried: true, cue: "turn" }] }] }).rows[0], [0, 4, "ann", null, "turn", null]);
});
test("the written rows are capped", () => {
  const many = Array.from({ length: MAX_ROWS + 30 }, () => ({ ladder: [{ rung: 0 }, { rung: 1 }] }));
  const s = giversSummary({ givers: many }); assert.equal(s.rows.length, MAX_ROWS); assert.equal(s.sentences, MAX_ROWS + 30);
});
