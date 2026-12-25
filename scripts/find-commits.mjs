#!/usr/bin/env node
// find-commits.mjs: writes bank/CODEC-COMMITS.tsv: for each published codec, the commit of its treebank that holds the very file it was learned from, found by hash and never by date.
//   node scripts/find-commits.mjs [--most <commits looked at, and releases looked at, newest first, 12>] [--again]
// The commit in bank/PROVENANCE.tsv is the one the bank was filled from; a treebank may have changed since the codec was learned. Only the fitting file is fetched, held in memory, hashed and let go. Needs gh (GitHub's command) signed in, for its list of commits.
import fs from "node:fs"; import path from "node:path"; import crypto from "node:crypto"; import { execFileSync } from "node:child_process"; import { fileURLToPath } from "node:url";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), i = process.argv.indexOf("--most"), MOST = i < 0 ? 12 : +process.argv[i + 1], OUT = path.join(ROOT, "bank/CODEC-COMMITS.tsv");
const [h, ...R] = fs.readFileSync(path.join(ROOT, "bank/CODEC-RECIPES.tsv"), "utf8").trim().split("\n").map((l) => l.split("\t")), col = (n) => h.indexOf(n), rows = [];
const before = new Map(fs.existsSync(OUT) ? fs.readFileSync(OUT, "utf8").trim().split("\n").slice(1).map((l) => l.split("\t")).filter((r) => r[2] !== "not found").map((r) => [r[0], r]) : []);   // what was found is kept: a commit does not change
const holds = async (tb, commit, file, want) => { const a = await fetch(`https://raw.githubusercontent.com/UniversalDependencies/${tb}/${commit}/${file}`); return a.ok && crypto.createHash("sha256").update(Buffer.from(await a.arrayBuffer())).digest("hex") === want; };
for (const r of R) { const code = r[0], tb = r[col("treebank")], file = r[col("fitting file")], want = r[col("sha256 of the fitting file")], filed = r[col("commit")]; if ([tb, file, want].includes("not stated")) { rows.push([code, tb, "not found", "the codec names no fitting file"]); continue; }
  if (before.has(code) && !process.argv.includes("--again")) { rows.push(before.get(code)); continue; }
  let found = null, looked = 0, list = []; try { list = execFileSync("gh", ["api", `repos/UniversalDependencies/${tb}/commits?path=${file}&per_page=${MOST}`, "-q", ".[].sha"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).split("\n").filter(Boolean); } catch { /* no such repository */ }
  try { list.push(...execFileSync("gh", ["api", `repos/UniversalDependencies/${tb}/tags?per_page=${MOST}`, "-q", ".[].commit.sha"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).split("\n").filter(Boolean)); } catch { /* nor its releases */ }
  for (const c of [...new Set([filed, ...list].filter((x) => x !== "not stated"))]) { looked++; if (await holds(tb, c, file, want).catch(() => false)) { found = c; break; } }
  rows.push([code, tb, found ?? "not found", found ? (found === filed ? "the commit the bank was filled from" : "an earlier or later one") : `${looked} commits looked at`]); console.log(rows.at(-1).join("\t")); }
fs.writeFileSync(OUT, [["code", "treebank", "commit", "how"], ...rows].map((r) => r.join("\t")).join("\n") + "\n");
