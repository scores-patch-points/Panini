// a pin can only be followed while the commit it names is kept: every trainer and tagger commit of bank/pins/ and of the recipe tables is reachable from main (a history rewrite left them on no ref once)
import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs"; import path from "node:path"; import { spawnSync } from "node:child_process"; import { fileURLToPath } from "node:url";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const git = (...a) => spawnSync("git", ["-C", ROOT, ...a], { encoding: "utf8" });
const mains = ["refs/remotes/origin/main", "refs/heads/main"].filter((r) => git("rev-parse", "--verify", "-q", r).status === 0);
const whole = git("rev-parse", "--is-shallow-repository").stdout?.trim() === "false";
function named() {
  const out = new Map(), add = (c, where) => { if (c && c !== "unverified") out.set(c, where); };
  for (const f of fs.readdirSync(path.join(ROOT, "bank/pins"))) { const p = JSON.parse(fs.readFileSync(path.join(ROOT, "bank/pins", f), "utf8")); add(p.trainer?.commit, f); add(p.tagger?.commit, f); }
  for (const f of ["bank/CODEC-RECIPES.tsv", "bank/COMMERCIAL-RECIPES.tsv"]) { const [head, ...rows] = fs.readFileSync(path.join(ROOT, f), "utf8").split("\n").filter(Boolean).map((l) => l.split("\t")), at = head.indexOf("trainer commit"); assert.ok(at >= 0, f); for (const r of rows) add(r[at], f); }
  return out;
}
test("every commit a pin or a recipe names is reachable from main", { skip: !(mains.length && whole) && "no whole history of main here" }, () => {
  const lost = [...named()].filter(([c]) => !mains.some((m) => git("merge-base", "--is-ancestor", c, m).status === 0)).map(([c, where]) => `${c} (${where})`);
  assert.deepEqual(lost, []);
});
