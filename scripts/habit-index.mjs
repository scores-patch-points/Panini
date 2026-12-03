// habit-index.mjs — A KEPT HABIT, LOOKED UP ONE CLUE AT A TIME. A ranker habit holds hundreds of thousands of weights and a reading looks at a few
// hundred per decision. This writes a keyed copy beside the habit (Node's own sqlite, which Node still marks experimental) so a load reads none of
// them and each is fetched when first asked for. It is derived, never a second giver: the file is named for the habit's sha256 and is not read for any
// other. It carries the habit's licence, so it stays in the habits folder, outside the repository.
// TYPED GAP: opening the index does not hash it again (that would read the whole file), so a changed index is not noticed. Build it again to be sure.
//   usage: node scripts/habit-index.mjs <habits-folder>/<corpus> <habit>
import { existsSync, readFileSync, renameSync, rmSync, statSync } from "node:fs";
import { createHash } from "node:crypto";
import { gunzipSync } from "node:zlib";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const indexFile = (folder, entry) => path.join(folder, `${entry.habit}.${entry.sha256.slice(0, 16)}.sqlite`);
const sqlite = async () => (await import("node:sqlite")).DatabaseSync;

export async function build(folder, habit) {
  const entry = JSON.parse(readFileSync(path.join(folder, "MANIFEST.json"), "utf8")).find((e) => e.habit === habit);
  if (!entry) throw new Error(`no kept habit ${habit} in ${folder}`);
  const bytes = readFileSync(path.join(folder, entry.file));
  if (createHash("sha256").update(bytes).digest("hex") !== entry.sha256) throw new Error(`${entry.file}: sha256 differs from its manifest`);
  const v = JSON.parse(gunzipSync(bytes).toString("utf8")), Db = await sqlite(), out = indexFile(folder, entry), tmp = `${out}.part`;
  if (!v.models || !v.K) throw new Error(`${habit} is not a ranker habit`);
  rmSync(tmp, { force: true });
  const db = new Db(tmp);
  db.exec("CREATE TABLE meta (k TEXT PRIMARY KEY, v TEXT) WITHOUT ROWID; CREATE TABLE t (tab TEXT, k TEXT, v REAL, PRIMARY KEY (tab, k)) WITHOUT ROWID; BEGIN");
  const put = db.prepare("INSERT INTO t VALUES (?, ?, ?)"), sizes = {};
  const table = (name, pairs) => { for (const [k, x] of pairs) put.run(name, k, x); sizes[name] = pairs.length; };
  for (const k of ["roleOf", "pairOf", "headOf"]) table(`K.${k}`, v.K[k]);
  const models = {};
  for (const [who, m] of Object.entries(v.models)) { const { weights, ...rest } = m; table(`w.${who}`, weights); models[who] = rest; }
  const meta = db.prepare("INSERT INTO meta VALUES (?, ?)");
  for (const [k, x] of Object.entries({ sha256: entry.sha256, reach: v.reach, admission: v.admission ?? null, pairs: v.K.pairs, models, sizes })) meta.run(k, JSON.stringify(x));
  db.exec("COMMIT"); db.close(); renameSync(tmp, out);
  return { file: out, bytes: statSync(out).size, sizes };
}

/** open(folder, entry) → the habit's value, its tables looked up on demand; null when no index stands for this habit's bytes */
export async function open(folder, entry) {
  const file = indexFile(folder, entry); if (!existsSync(file)) return null;
  const Db = await sqlite(), db = new Db(file, { readOnly: true });
  const meta = Object.fromEntries(db.prepare("SELECT k, v FROM meta").all().map((r) => [r.k, JSON.parse(r.v)]));
  if (meta.sha256 !== entry.sha256) throw new Error(`${file} was built from other bytes: build it again`);
  const one = db.prepare("SELECT v FROM t WHERE tab = ? AND k = ?"), fetched = { clues: 0 };
  const table = (name) => { const seen = new Map(); return { size: meta.sizes[name], get(k) { if (seen.has(k)) return seen.get(k); const x = one.get(name, k)?.v; seen.set(k, x); fetched.clues++; return x; } }; };
  const K = { roleOf: table("K.roleOf"), pairOf: table("K.pairOf"), headOf: table("K.headOf"), pairs: meta.pairs };
  const models = Object.fromEntries(Object.entries(meta.models).map(([who, m]) => [who, { ...m, weights: table(`w.${who}`) }]));
  return { reach: meta.reach, ...(meta.admission ? { admission: meta.admission } : {}), K, models, fetched };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [folder, habit] = process.argv.slice(2); if (!folder || !habit) { console.error("usage: node scripts/habit-index.mjs <habits-folder>/<corpus> <habit>"); process.exit(2); }
  const r = await build(folder, habit); console.log(`${r.file}: ${(r.bytes / 1e6).toFixed(1)} MB`);
}
