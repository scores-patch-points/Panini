// who gives a claim must not get worse, in any language: eval/givers/score.mjs against its filed counts. needs UD_CODECS; without it this fails, it does not pass unmeasured.
import test from "node:test"; import assert from "node:assert"; import fs from "node:fs";
import { score, filed } from "../../eval/givers/score.mjs";
test("no language loses a giver it had, or takes a speaker's own view away more often", async () => {
  const was = JSON.parse(fs.readFileSync(new URL("../../eval/givers/BASELINE.json", import.meta.url), "utf8")), now = await score();
  const lost = Object.entries(was).map(([l, v]) => [l, filed(v, now[l].parser)]).filter(([l, v]) => now[l].reported < v.reported || now[l].own < v.own).map(([l, v]) => `${l}: reported ${v.reported}->${now[l].reported}, own ${v.own}->${now[l].own}`);
  assert.deepEqual(lost, []);
});
