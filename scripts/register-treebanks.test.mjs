import test from "node:test"; import assert from "node:assert/strict"; import { licenceFrom } from "./register-treebanks.mjs";
test("a licence is read in both places, and the stricter is taken", () => {
  const by = "distributed under the Creative Commons Attribution-ShareAlike 4.0 International", f = (a, b) => { const x = licenceFrom(a, b); return [x.licence, x.status]; };
  assert.deepEqual(f("x\nLicense: CC BY-SA 4.0\n", by), ["CC BY-SA 4.0", "open"]); assert.deepEqual(f("License: CC BY-NC 4.0", by), ["CC BY-NC 4.0", "noncommercial"]); assert.match(licenceFrom("License: CC BY-NC 4.0", by).licence_read_from, /stricter/);
  assert.deepEqual(f("", "Attribution-NonCommercial-NoDerivatives 4.0"), ["CC BY-NC-ND 4.0", "refused"]); assert.deepEqual(f("", "Attribution-NonCommercial-\nShareAlike 2.5 Generic"), ["CC BY-NC-SA 2.5", "noncommercial"]); assert.deepEqual(f("", "all rights reserved"), [null, "check"]); assert.deepEqual(f("License: LGPL-LR", ""), ["LGPL-LR", "check"]);
});
