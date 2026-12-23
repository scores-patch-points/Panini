// Every function these modules export stands somewhere in the cube, at a cell that exists.
import test from "node:test"; import assert from "node:assert/strict";
import { cellOf } from "../kernel/cube.js";
const MODULES = ["sound-model.mjs", "codec-regions.mjs", "composed-codec.mjs", "codec-trail.mjs", "scout.mjs"];
for (const m of MODULES) test(`${m}: every exported function has a cell`, async () => {
  const mod = await import(`../the-fold/${m}`), fns = Object.keys(mod).filter((k) => typeof mod[k] === "function").sort();
  assert.deepEqual(Object.keys(mod.CELLS).sort(), fns);
  for (const [fn, at] of Object.entries(mod.CELLS)) { const [op, grain] = at.split("·"); assert.equal(cellOf(op, grain).gap, undefined, `${fn} ${at}`); }
});
