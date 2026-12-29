// manifest-tables.mjs [--check]: MANIFEST.json names every file in tables/. The released feature tables keep the entries release-featctx.mjs gave them; every other table gets an entry here
// { table, file, status: "in-repo", licence, licenceFrom, noncommercial?, sha256, bytes }, taken from the table's own header and nothing else: a table that states no licence is entered with
// licence null and licenceFrom "not stated in the table" (a typed gap, never a guess). Run it after changing a table; --check writes nothing and fails when the manifest is behind.
import { readFileSync, writeFileSync, readdirSync } from "node:fs"; import { createHash } from "node:crypto"; import { gunzipSync } from "node:zlib"; import { fileURLToPath } from "node:url";
const ROOT = new URL("../", import.meta.url), at = (f) => new URL(f, ROOT);
const ignoreFile = () => { try { return readFileSync(at(".gitignore"), "utf8"); } catch { return ""; } };
const ignored = () => new Set(ignoreFile().split("\n").map((l) => l.trim()).filter((l) => l.startsWith("tables/")).map((l) => l.slice("tables/".length)));
/** the tables of the repo: every .json or .json.gz in tables/ but the ones .gitignore names (never shipped: the first list of the verbs of saying, counted over texts of mixed licence) */
export const tablesHere = () => { const local = ignored(), is = (f) => (f.endsWith(".json") || f.endsWith(".json.gz")) && !local.has(f); let nc = []; try { nc = readdirSync(at("tables/nc/")).sort().filter(is).map((f) => `nc/${f}`); } catch { /* no non-commercial tables here */ }
  return [...readdirSync(at("tables/")).sort().filter(is), ...nc]; };   // tables/nc/: counted from material under a non-commercial licence, labelled so in their headers, read in non-commercial mode only (reader/the-fold/mode.mjs)
export function manifestWithTables() {
  // an entry kept from a release says the bytes of the file that is here now (the English question-word table was changed on 2026-12-17 and its entry was not)
  const here = (e) => { try { const raw = readFileSync(at(`tables/${e.file}`)); return { ...e, sha256: createHash("sha256").update(raw).digest("hex"), bytes: raw.length }; } catch { return e; } };
  const kept = JSON.parse(readFileSync(at("MANIFEST.json"), "utf8")).filter((e) => e.status !== "in-repo").map(here), named = new Set(kept.map((e) => e.file));
  const mine = tablesHere().filter((f) => !named.has(f)).map((file) => {
    const raw = readFileSync(at(`tables/${file}`)), head = JSON.parse(file.endsWith(".gz") ? gunzipSync(raw) : raw), licence = typeof head.licence === "string" ? head.licence : null;
    return { table: file.split(".json")[0], file, status: "in-repo", licence, licenceFrom: licence ? "the table's own header" : "not stated in the table", ...(head.noncommercial === true ? { noncommercial: true } : {}), sha256: createHash("sha256").update(raw).digest("hex"), bytes: raw.length };
  });
  return [...kept, ...mine];
}
export const manifestText = () => JSON.stringify(manifestWithTables(), null, 1) + "\n";
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const now = readFileSync(at("MANIFEST.json"), "utf8"), next = manifestText();
  if (process.argv.includes("--check")) { if (now !== next) { console.error("MANIFEST.json is behind tables/: run node scripts/manifest-tables.mjs"); process.exit(1); } console.log("MANIFEST.json names every table"); }
  else { writeFileSync(at("MANIFEST.json"), next); console.log(`${manifestWithTables().filter((e) => e.status === "in-repo").length} tables entered beside the released ones`); }
}
