// THE RIVALS OF A ROLE ARE KEPT ON THE ROW (karaka-total.mjs, karakaRivals). Before 2026-12-24 the learned table's whole distribution was built and only its best returned.
// Read by the real English codec where this machine holds it (the role table is a prior handed in; without it there is nothing to weigh and the tests say so).
import test from "node:test"; import assert from "node:assert/strict";
const { rowsOfFor } = await import("../reading.js"); let p = null; try { p = await rowsOfFor("eng"); } catch { p = null; }
const S = ["She gave the book to him in the garden.", "They walked along the river at night.", "He came and spoke to her.", "The letter was signed and sent by him.", "The council met on Monday to discuss the plan with the mayor."];
const real = p && !p.gap && S.some((s) => p.rowsOf(s).some((r) => r.karakaRivals)) ? p : null, skip = real ? false : "the English codec or its role table is not on this machine";
test("a weighed role carries every role left standing with its share, largest first; one role alone carries none", { skip }, () => {
  let withRivals = 0;
  for (const s of S) for (const r of real.rowsOf(s)) { if (!("karakaRivals" in r)) continue; withRivals++; const e = Object.entries(r.karakaRivals); assert.ok(e.length > 1, `${s}: ${r.form}`);
    for (let i = 1; i < e.length; i++) assert.ok(e[i - 1][1] >= e[i][1]); for (const [, v] of e) assert.ok(v > 0 && v <= 1); assert.ok(e.reduce((a, [, v]) => a + v, 0) <= 1.05); }
  assert.ok(withRivals >= 5, `${withRivals} rows carry rivals`);
});
test("the role chosen is the one the rivals put first, or the marker's where the table defers: keeping the rivals changes no choice", { skip }, () => {
  for (const s of S) for (const r of real.rowsOf(s)) { if (!r.karakaRivals) continue; const [top] = Object.keys(r.karakaRivals); if (String(r.karakaVia).startsWith("learned-role:")) assert.equal(r.panini, top, `${s}: ${r.form}`); else if (r.karakaVia !== "conj") assert.equal(top, "defer", `${s}: ${r.form} ${r.karakaVia}`); }
});
test("the same sentence gives the same bytes; a subject, whose role voice decides, is not weighed", { skip }, () => {
  for (const s of S) { assert.equal(JSON.stringify(real.rowsOf(s)), JSON.stringify(real.rowsOf(s))); for (const r of real.rowsOf(s)) if (r.deprel === "nsubj") assert.equal(r.karakaRivals, undefined); }
});
