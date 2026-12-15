#!/usr/bin/env node
// doors/check.mjs: does every file that another checkout names in the reader belong to a door, or to a named gap?
//   node doors/check.mjs <workspace>     workspace: a folder of checkouts to look through, always named by the caller (no default: nexus rule 15)
// Static text scan of tracked files: a path assembled at run time from variables is not seen. Committed copies (vendor/) are not counted as uses.
// Exit 1 when product code names a file that no door and no gap holds, or when reader/ imports code from outside this repository.
// Tests and experiments are counted apart: they move with what they test.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
if (!process.argv[2]) { console.error("refused: name the folder of checkouts to look through: node doors/check.mjs <workspace>"); process.exit(2); }
const WS = path.resolve(process.argv[2]);
const D = JSON.parse(fs.readFileSync(path.join(HERE, "doors.json"), "utf8"));
const ls = (r) => execFileSync("git", ["-C", path.join(WS, r), "ls-files", "-z"], { encoding: "utf8", maxBuffer: 1 << 28 }).split("\0").filter(Boolean);
const own = new Set(["Zenodotus", "Panini"]);
const native = new Set(ls("Zenodotus").filter((f) => f.startsWith("native/")).map((f) => f.slice("native/".length)));
const repos = fs.readdirSync(WS).filter((r) => !own.has(r) && fs.existsSync(path.join(WS, r, ".git")));

const CODE = /\.(m?js|cjs|jsx|tsx?|html|sh|py)$/; // regex-ok: a file's extension, not language
const ASIDE = /(\.test\.|(^|\/)(tests?|eval|scripts|experiments|research|checks)\/)/; // regex-ok: a path, not language
// a quoted string that ends in a code file, and the lines of a path.join: what a source file writes when it names another
const QUOTED = /["'`]([^"'`\n]{3,200}\.(?:m?js|cjs))["'`]/g; // regex-ok: paths in source code, not language
const PIECES = /["'`](?:Zenodotus|khora)["'`]\s*,\s*["'`]native["'`]((?:\s*,\s*["'`][^"'`,()]+["'`])+)/g; // regex-ok: paths in source code, not language
const COMMENT = /^\s*(\/\/|\*|\/\*|#)/; // regex-ok: a comment marker in source code, not language

/** the reader file a quoted path means, or null: written from a sibling ("../Zenodotus/native/x.js"), from the old home ("khora/native/x.js"), or from the reader's root ("organs/x.js") */
function meant(spec, repo, file, src) {
  const s = spec.split("?")[0];
  const i = s.indexOf("native/");
  if (i >= 0) {
    const tail = s.slice(i + "native/".length);
    if (s.slice(0, i).includes("vendor/") || fs.existsSync(path.join(WS, repo, "native", tail))) return null;
    return native.has(tail) ? tail : null;
  }
  if (!native.has(s) || !s.includes("/")) return null;
  if (fs.existsSync(path.join(WS, repo, s)) || fs.existsSync(path.join(WS, repo, path.dirname(file), s))) return null;
  return src.includes("Zenodotus") || src.includes("khora") || src.includes("native") ? s : null;
}

const product = new Map(), aside = new Map();
for (const repo of repos) for (const file of ls(repo)) {
  if (!CODE.test(file) || file.includes("vendor/") || file.includes("node_modules/")) continue;
  let src; try { src = fs.readFileSync(path.join(WS, repo, file), "utf8"); } catch { continue; }
  if (src.length > 1_500_000 || !(src.includes("native") || src.includes("Zenodotus"))) continue;
  const code = src.split("\n").filter((l) => !COMMENT.test(l)).join("\n"), into = ASIDE.test(file) ? aside : product;
  const found = [...code.matchAll(QUOTED)].map((m) => meant(m[1], repo, file, src)).filter(Boolean);
  for (const m of code.matchAll(PIECES)) { const tail = [...m[1].matchAll(QUOTED)].length ? [...m[1].matchAll(/["'`]([^"'`]+)["'`]/g)].map((x) => x[1]).join("/") : null; if (tail && native.has(tail)) found.push(tail); } // regex-ok: path segments, not language
  for (const f of found) (into.get(f) ?? into.set(f, new Set()).get(f)).add(repo);
}

const held = new Map();
for (const [name, d] of Object.entries(D.doors)) for (const f of d.today) held.set(f, name);
for (const [why, files] of Object.entries(D.gaps)) for (const f of files) held.set(f, `gap: ${why}`);
const missing = [...product.keys()].filter((f) => !held.has(f)).sort();
const inDoor = [...product.keys()].filter((f) => held.has(f) && !held.get(f).startsWith("gap")).length;
const unused = [...held.keys()].filter((f) => !product.has(f) && !aside.has(f)).sort();
console.log(`${product.size} reader files named by product code in ${repos.length} checkouts: ${inDoor} in a door, ${product.size - inDoor - missing.length} in a named gap, ${missing.length} in neither`);
console.log(`${[...aside.keys()].filter((f) => !product.has(f)).length} more named only by tests and experiments`);
if (unused.length) console.log(`listed but named by no checkout here: ${unused.join(", ")}`);
for (const f of missing) console.log(`  in neither: ${f}  (${[...product.get(f)].length} checkouts)`);
// THE LOOP STAYS CUT: nothing under reader/ imports code from outside this repository (data is read through libraryFile, never imported).
const IMPORT = /(?:\bfrom|\bimport\s*\(|^\s*import)\s*["'](\.[^"']+)["']/gm; // regex-ok: import paths in source code, not language
const here = path.join(WS, "Panini"), outward = [];
for (const file of ls("Panini").filter((f) => f.startsWith("reader/") && CODE.test(f))) {
  const code = fs.readFileSync(path.join(here, file), "utf8").split("\n").filter((l) => !COMMENT.test(l)).join("\n");
  for (const m of code.matchAll(IMPORT)) {
    const to = path.resolve(here, path.dirname(file), m[1]);
    if (!to.startsWith(here + path.sep)) outward.push(`${file} -> ${path.relative(WS, to)}`);
  }
}
console.log(outward.length ? `reader/ imports code outside this repository:\n  ${outward.join("\n  ")}` : "reader/ imports nothing outside this repository");
process.exit(missing.length || outward.length ? 1 : 0);
