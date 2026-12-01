// release-featctx.mjs — which feature tables may be PUBLISHED. A table is counts of verbal features by place, derived from a treebank's train file; it goes in a release only when that treebank's
// licence (the UD inventory's own column) allows derived data to be shared (CC0, CC BY, CC BY-SA: attribution kept, SA tables released under the same); whslots tables also carry Wiktionary glosses (CC BY-SA), so the same terms. Any other licence (NC, ND, unknown) is WITHHELD and named.
// Writes <out>/ud-featctx-<code>.json.gz for each allowed table, and <out>/MANIFEST.json {code, treebank, licence, sha256, bytes, status}. usage: node release-featctx.mjs <out>
import { readFileSync, readdirSync, mkdirSync, copyFileSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { createHash } from "node:crypto";
import { join } from "node:path";
const TB = process.env.UD_TREEBANKS || join(process.env.HOME, "ud-treebanks");
const B = new URL("..", import.meta.url).pathname, out = process.argv[2]; if (!out) throw new Error("usage: node release-featctx.mjs <out>");
const inv = new Map(readFileSync(join(TB, "INVENTORY.tsv"), "utf8").trim().split("\n").slice(1).map((l) => { const c = l.split("\t"); return [c[0], c[7]]; }));
// a blank inventory cell: the treebank's own README line "License: ..." (never guessed; no such line = withheld)
const readme = (tb) => { for (const n of ["README.md", "README.txt"]) try { return readFileSync(join(TB, tb, n), "utf8").match(/^License:\s*(.+)$/m)?.[1]?.trim() ?? null; } catch { /* the next name */ } return null; };
const OK = /^(CC0|CC BY( \d|-SA \d|$)|CC BY-SA \d)/i, NO = /NC|ND/;
mkdirSync(out, { recursive: true }); const manifest = [];
for (const f of readdirSync(join(B, "tables")).filter((x) => /^ud-(featctx|whslots)-.*\.json\.gz$/.test(x)).sort()) {
  const buf = readFileSync(join(B, "tables", f)), t = JSON.parse(gunzipSync(buf)), licence = inv.get(t.treebank) || readme(t.treebank), via = inv.get(t.treebank) ? "inventory" : licence ? "README" : null;
  const status = !licence ? "withheld: licence not in the inventory" : NO.test(licence) ? `withheld: ${licence}` : OK.test(licence) ? "released" : `withheld: ${licence} not on the allowed list`;
  if (status === "released") copyFileSync(join(B, "tables", f), join(out, f));
  manifest.push({ table: f.replace(/^ud-(\w+)-.*$/, '$1'), file: f, code: t.code, treebank: t.treebank, train: t.train, licence, licenceFrom: via, status, sha256: createHash("sha256").update(buf).digest("hex"), bytes: buf.length });
}
writeFileSync(join(out, "MANIFEST.json"), JSON.stringify(manifest, null, 1));
console.log(manifest.filter((m) => m.status === "released").length, "released;", manifest.filter((m) => m.status !== "released").map((m) => `${m.code}: ${m.status}`).join("; ") || "none withheld");
