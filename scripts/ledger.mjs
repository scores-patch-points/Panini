#!/usr/bin/env node
// ledger.mjs: writes bank/LEDGER.tsv, one row for every learned or counted file an install reads: what made it, from what, under which licence, with which seed, and whose hand was in it.
//   node scripts/ledger.mjs --release <tag>=<manifest.json> [--release ...] --priors <folder> [--repo <checkout> ...] [--hub <the hub's data.json>] [--opened <a list of files a read opened>]
//   node scripts/ledger.mjs --check        the files this repository holds against the rows it holds; writes nothing
// Everything is read off the files' own headers, the releases' manifests and the checkouts; what none of them says is written "not stated". Two short lists are kept by hand, each row with its evidence:
// bank/NEURAL-HANDS.tsv (which outside model had a hand) and bank/RELEARNED.tsv (which files were learned again, and with what outcome). A file no one has run is "not tried", whatever its header promises.
import fs from "node:fs"; import path from "node:path"; import zlib from "node:zlib"; import crypto from "node:crypto"; import { fileURLToPath } from "node:url"; import { head as codecHead } from "./codec-recipes.mjs";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), NS = "not stated", FILE = path.join(ROOT, "bank/LEDGER.tsv");
export const COLUMNS = ["file", "held", "builder named", "builder held in", "learned from", "licence", "seed", "outside neural model", "scrubbed after learning", "learned again"];
const tsv = (f) => (fs.existsSync(f) ? fs.readFileSync(f, "utf8").split("\n").filter(Boolean).slice(1).map((l) => l.split("\t")) : []);
/** the learned files this repository itself holds */
export const held = () => ["tables", "reader/priors-shipped"].flatMap((d) => fs.readdirSync(path.join(ROOT, d)).filter((f) => f.endsWith(".json") || f.endsWith(".json.gz")).sort().map((f) => `${d}/${f}`));
export const rows = (f = FILE) => tsv(f);
const clean = (x) => String(x).replace(/\s+/g, " ").replace(/\/private\/tmp\/\S+|\/tmp\/\S+|\/Users\/\S+/g, "(a folder on the maker's machine)").trim();   // regex-ok: white space and file paths
function headOf(file) { let t; try { if (path.basename(file).startsWith("ud-parser-")) t = { meta: codecHead(file).meta ?? {} }; else { const b = fs.readFileSync(file); t = JSON.parse(b[0] === 0x1f ? zlib.gunzipSync(b) : b); } } catch { return {}; }
  const p = { ...t, ...(typeof t.provenance === "object" && t.provenance ? t.provenance : {}), ...(typeof t.meta === "object" && t.meta ? t.meta : {}) }, first = (...ks) => { for (const k of ks) { const v = p[k]; if (typeof v === "string" && v) return v; if (typeof v === "number") return String(v); } return null; };
  return { builder: first("builder", "built_by", "madeBy", "recipe"), giver: first("giver", "treebank", "source", "learned") ?? (p.source && typeof p.source === "object" ? p.source.treebank ?? null : null) ?? (p.learnedFrom ? JSON.stringify(p.learnedFrom) : null), licence: first("licence", "license") ?? (p.learnedFrom?.licences ? String(p.learnedFrom.licences) : null), seed: first("seed", "null_seed"), text: JSON.stringify({ ...p, w: 0 }).slice(0, 4000) }; }
const scriptIn = (x) => /([\w-]+\.(?:mjs|js|py))/.exec(x ?? "")?.[1] ?? null;   // regex-ok: the name of a script
function main() {
  const args = process.argv.slice(2), all = (k) => args.flatMap((a, i) => (a === `--${k}` ? [args[i + 1]] : []));
  if (args.includes("--check")) { const have = new Set(rows().map((r) => r[0])), miss = held().filter((f) => !have.has(f)); if (miss.length) { console.error(`bank/LEDGER.tsv has no row for: ${miss.join(", ")}`); process.exit(1); } console.log("every learned file held here has a row"); return; }
  const repos = [ROOT, ...all("repo")], where = new Map(), walk = (repo, d) => { for (const e of fs.readdirSync(path.join(repo, d), { withFileTypes: true })) { if (e.name === ".git" || e.name === "node_modules") continue; const p = path.join(d, e.name); if (e.isDirectory()) walk(repo, p); else if (/\.(mjs|js|py)$/.test(e.name) && !where.has(e.name)) where.set(e.name, `${repo === ROOT ? "Panini" : path.basename(repo)} ${p}`); } };   // regex-ok: file endings
  for (const r of repos) walk(path.resolve(r), ".");
  // a table whose header names no script: the one script of this repository that writes files and names the table
  const writers = [...where].filter(([, w]) => (w.startsWith("Panini scripts/") || w.startsWith("Panini reading/") || w.startsWith("Panini reader/scripts/")) && !w.includes("test")).map(([n, w]) => [n, fs.readFileSync(path.join(ROOT, w.slice(7)), "utf8")]).filter(([, t]) => t.includes("writeFileSync") || t.includes("json.dump") || t.includes(".write("));
  const stemOf = (f) => path.basename(f).replace(/\.json(\.gz)?$/, "").replace(/^ud-/, "").replace(/-[a-z]{2,3}$/, "");   // regex-ok: file names
  const byName = (f) => writers.map(([n]) => n).find((n) => n.replace(/^build-/, "").replace(/\.(mjs|js|py)$/, "") === stemOf(f)) ?? null, writes = (n) => !!n && (writers.some(([w]) => w === n) || !where.get(n)?.startsWith("Panini "));   // regex-ok: file names
  const besideCodec = (f) => /^priors\/ud-(tokenizer|summary)-/.test(f) ? "train-ud-language.mjs" : null;   // regex-ok: the names the trainer itself writes
  const hands = tsv(path.join(ROOT, "bank/NEURAL-HANDS.tsv")), again = new Map(tsv(path.join(ROOT, "bank/RELEARNED.tsv")).map((r) => [r[0], r[1]])), out = [];
  const row = (name, heldIn, file, m = {}) => { const h = file && fs.existsSync(file) ? headOf(file) : {}, said = scriptIn(/(?:scripts|reading)\/[\w./-]+/.exec(h.text ?? "")?.[0]), b = scriptIn(h.builder) ?? (name.startsWith("tables/") ? byName(name) : null) ?? (writes(said) ? said : null) ?? besideCodec(name);   // regex-ok: a script path in a header
    const hand = hands.filter((x) => x[0] === name).map((x) => x[1]).join("; ") || (m.scrub ? "none in the learning" : "none named");
    out.push([name, heldIn, b ?? NS, b ? where.get(b) ?? "not found in the checkouts" : NS, clean(m.giver ?? h.giver ?? NS).slice(0, 160), clean(m.licence ?? h.licence ?? NS).slice(0, 120), clean(h.seed ?? NS).slice(0, 80), hand, m.scrub ? "yes" : "no", again.get(name) ?? "not tried"]); };
  for (const f of held()) row(f, "Panini", path.join(ROOT, f));
  const pri = all("priors")[0], seen = new Set();
  for (const r of all("release")) { const [tag, f] = r.split("="), j = JSON.parse(fs.readFileSync(f, "utf8")), files = Array.isArray(j) ? j : j.files; for (const e of files) { const n = e.path ?? e.file; if (seen.has(n)) continue; seen.add(n); row(`priors/${n}`, String(tag), pri ? path.join(pri, n) : null, { giver: e.giver ?? e.treebank, licence: e.licence, scrub: !!e.modified || Object.keys(e.changes ?? {}).length > 0 }); } }
  if (pri) for (const f of fs.readdirSync(pri, { recursive: true }).map(String).sort()) if ((f.endsWith(".json") || f.endsWith(".json.gz")) && !f.startsWith("MANIFEST") && !seen.has(f)) row(`priors/${f}`, "no release manifest names it", path.join(pri, f));
  for (const d of all("hub").flatMap((f) => JSON.parse(fs.readFileSync(f, "utf8")).files)) if (!all("release").some((r) => r.split("=")[0] === d.tag)) row(`hub pack ${d.file}`, `${d.repo} ${d.tag}`, null);
  // what a read opened (a list of paths, one a line) that no manifest names: files of the other repositories, and files made on the machine
  const learned = (f) => /\.(json|json\.gz|npy|pack)$/.test(f), beside = (f) => { const r = repos.find((r) => f.startsWith(path.resolve(r) + "/")); return r ? [`${path.basename(r)} ${path.relative(path.resolve(r), f)}`, path.basename(r)] : pri && f.startsWith(path.resolve(pri, "../..") + "/") ? [`install ${path.relative(path.resolve(pri, "../.."), f)}`, "made or fetched on the machine"] : [path.basename(f), "OUTSIDE THE INSTALL"]; };   // regex-ok: file endings
  for (const f of all("opened").flatMap((l) => fs.readFileSync(l, "utf8").split("\n"))) if (f && learned(f) && fs.existsSync(f) && !f.includes("/.pharos/") && !f.includes("/.cache/") && !f.startsWith(path.resolve(ROOT) + "/tables") && !f.startsWith(path.resolve(ROOT) + "/reader/priors-shipped") && !/(holon|package|cells|rules|lock|base|of|instance\.config)\.json$/.test(f) && !(pri && f.startsWith(path.resolve(pri)))) { const [n, h] = beside(f); if (!out.some((r) => r[0] === n)) row(n, h, f); }   // regex-ok: file names
  for (const x of hands) if (!out.some((r) => r[0] === x[0]) && !x[0].startsWith("every ")) row(x[0], x[0].split(" ")[0], null);
  fs.writeFileSync(FILE, [COLUMNS, ...out].map((r) => r.join("\t")).join("\n") + "\n"); const n = (i, v) => out.filter((r) => r[i] === v).length;
  console.log(JSON.stringify({ rows: out.length, "no builder named": n(2, NS), "builder named, not found": n(3, "not found in the checkouts"), "no licence stated": n(5, NS), "no seed stated": n(6, NS), scrubbed: n(8, "yes") }));
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
