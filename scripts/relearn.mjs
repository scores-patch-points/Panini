#!/usr/bin/env node
// relearn.mjs: ONE LANGUAGE LEARNED AGAIN FROM NOTHING, by the recipe filed for it (bank/CODEC-RECIPES.tsv). One command, the same for every language.
//   node scripts/relearn.mjs <code> --out <empty folder> [--published <folder of published codecs>] [--no-tables] [--check-inputs]
// What it does, in order:
//   1. inputs   the treebank's files at the commit that holds the codec's own fitting file (bank/CODEC-COMMITS.tsv), and the word list the recipe names (bank/WORD-LISTS.tsv), from their own public repositories, into <out>/given.
//               A fitting file whose hash is not the one the published codec names, or a licence that may not be shared (scripts/fitting-trees.mjs), is refused. Of a treebank, only the fitting file and
//               the file the recipe scores on are fetched.
//   2. codec    reader/scripts/train-ud-language.mjs: the parser, the cutter, the grammar. The seed is the recipe's own; no clock is written.
//   3. tagger   where the released codec's tagger was learned again with no word list, the same is done here.
//   4. tables   the language's own tables, by the builders this repository holds: ud-featctx, ud-lemmaform; and, only when a dictionary door is handed in (HL_DOOR), passive-subject and word-sorts, whose
//               builders read with the dictionary. What is not built is said, with why.
//   5. record   <out>/RELEARN.json: every file made, with the hash of its bytes unpacked (packing may differ from one machine to another) and as filed; every input with its hash. The same run gives the same record.
//   6. compare  with --published, and with tables/: <out>/COMPARE.json, member by member. A difference is counted, never explained away.
//   7. read     one sentence of the fitting file, with the new codec, through the front door; only when a dictionary door is handed in.
// NOT DONE: the trainer run is the one of this checkout, not the recipe's `trainer commit`. Where they differ the codec may not come out again (feature templates were added since the October codecs, made by
// e53184a). To make a released codec again from its filed commit and inputs, use scripts/rebuild.mjs with its pin (bank/pins/).
// No neural model has a hand in any step. Nothing outside <out> is written.
import fs from "node:fs"; import path from "node:path"; import zlib from "node:zlib"; import crypto from "node:crypto"; import { spawnSync } from "node:child_process"; import { fileURLToPath } from "node:url";
import { fittingTrees, licenceOf, permitted } from "./fitting-trees.mjs";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sha = (b) => crypto.createHash("sha256").update(b).digest("hex"), unpacked = (f) => { const b = fs.readFileSync(f); return b[0] === 0x1f && b[1] === 0x8b ? zlib.gunzipSync(b) : b; };
const table = (f) => { const [h, ...r] = fs.readFileSync(path.join(ROOT, f), "utf8").split("\n").filter(Boolean).map((l) => l.split("\t")); return r.map((c) => Object.fromEntries(h.map((k, i) => [k, c[i]]))); };
export const recipeFor = (code) => table("bank/CODEC-RECIPES.tsv").find((r) => r.code === code) ?? null;
/** why a filed recipe cannot be followed, or null. A recipe with a hole is refused, never filled by a guess */
export function refusal(r) {
  if (!r) return "no recipe is filed for it (bank/CODEC-RECIPES.tsv)";
  const holes = ["treebank", "commit", "fitting file", "sha256 of the fitting file", "cap", "passes", "seed", "prune", "relation subtypes", "held out"].filter((k) => r[k] === "not stated"); if (holes.length) return `its codec does not state: ${holes.join(", ")}`;
  if (!permitted(r.licence)) return `licence ${r.licence}: these trees are not handed out`;
  if (r.folds !== "not stated" && r.folds !== "4") return `learned with ${r.folds} folds, which the trainer does not take`;
  return null;
}
/** the files of the treebank a recipe opens: the fitting file, the one it is scored on, the licence and the read-me */
export const filesOf = (r) => [...new Set([r["fitting file"], ...r["held out"].split(" ").map((w) => w.replace(/[;,]$/, "")).filter((w) => w.endsWith(".conllu"))])];   // regex-ok: file names in a record this repository writes
const lists = () => new Map(table("bank/WORD-LISTS.tsv").map((r) => [r.code, r]));
async function fetched(url, to, want = null) { if (!fs.existsSync(to)) { const a = await fetch(url); if (!a.ok) { if (a.status === 404 && want === "may be absent") return null; throw new Error(`${url}: ${a.status}`); } fs.mkdirSync(path.dirname(to), { recursive: true }); fs.writeFileSync(to, Buffer.from(await a.arrayBuffer())); } return sha(fs.readFileSync(to)); }
/** two JSON files, member by member: equal, or how far apart */
export function compare(a, b) { const A = JSON.parse(a), B = JSON.parse(b), out = {};
  const count = (x, y) => { const K = new Set([...Object.keys(x), ...Object.keys(y)]); let same = 0, differ = 0, onlyNew = 0, onlyPublished = 0; for (const k of K) { if (!(k in y)) onlyNew++; else if (!(k in x)) onlyPublished++; else if (JSON.stringify(x[k]) === JSON.stringify(y[k])) same++; else differ++; } return { same, differ, onlyNew, onlyPublished }; };
  const plain = (x) => x && typeof x === "object" && !Array.isArray(x);
  for (const k of new Set([...Object.keys(A), ...Object.keys(B)])) { if (JSON.stringify(A[k]) === JSON.stringify(B[k])) { out[k] = "same"; continue; } if (!plain(A[k]) || !plain(B[k])) { out[k] = k in A ? (k in B ? "differs" : "only in the new") : "only in the published"; continue; }
    const c = count(A[k], B[k]); out[k] = plain(A[k].w) && plain(B[k].w) ? { ...c, weights: count(A[k].w, B[k].w) } : k === "meta" ? { ...c, differing: Object.keys({ ...A[k], ...B[k] }).filter((m) => JSON.stringify(A[k][m]) !== JSON.stringify(B[k][m])) } : c; }
  return out; }
async function main() {
  const [code, ...rest] = process.argv.slice(2), opt = (k) => { const i = rest.indexOf(`--${k}`); return i < 0 ? null : rest[i + 1] ?? null; }, out = opt("out") && path.resolve(opt("out"));
  if (!code || !out) { console.error("usage: node scripts/relearn.mjs <code> --out <empty folder> [--published <folder>] [--no-tables] [--check-inputs]"); process.exit(2); }
  const r = recipeFor(code), no = refusal(r); if (no) { console.error(`${code}: refused: ${no}`); process.exit(2); }
  if (fs.existsSync(out) && fs.readdirSync(out).length) { console.error(`${out} is not empty`); process.exit(2); }
  const given = path.join(out, "given"), dir = path.join(given, "data/ud", r.treebank), at = `https://raw.githubusercontent.com/UniversalDependencies/${r.treebank}/${r.commit}`, inputs = {}, notBuilt = {}, t0 = Date.now(), say = (m) => console.log(`[${((Date.now() - t0) / 1000).toFixed(0)}s] ${m}`);
  // 1. inputs
  for (const f of filesOf(r)) inputs[`${r.treebank}/${f}`] = await fetched(`${at}/${f}`, path.join(dir, f));
  for (const f of ["LICENSE.txt", "README.md", "README.txt"]) { const h = await fetched(`${at}/${f}`, path.join(dir, f), "may be absent"); if (h) inputs[`${r.treebank}/${f}`] = h; }
  fs.writeFileSync(path.join(dir, "COMMIT"), r.commit + "\n");
  if (inputs[`${r.treebank}/${r["fitting file"]}`] !== r["sha256 of the fitting file"]) { console.error(`${code}: refused: ${r["fitting file"]} at commit ${r.commit} is not the file the published codec was learned from`); process.exit(3); }
  const licence = licenceOf(dir); if (!permitted(licence)) { console.error(`${code}: refused: licence "${licence}"`); process.exit(3); }
  let list = null; if (r["word list"] !== "none") { const L = lists().get(code); if (!L || L.commit === "not found") { console.error(`${code}: refused: no version of its word list is filed (bank/WORD-LISTS.tsv)`); process.exit(3); }
    list = path.join("data/unimorph", code, code); const h = await fetched(`https://raw.githubusercontent.com/unimorph/${code}/${L.commit}/${L.file}`, path.join(given, list)); if (L.sha256 !== "not read" && L.sha256 !== h) { console.error(`${code}: refused: the word list is not the one filed`); process.exit(3); } inputs[`unimorph/${code}@${L.commit}`] = h; }
  say(`inputs held: ${Object.keys(inputs).length} files, ${licence}`); if (rest.includes("--check-inputs")) { console.log(JSON.stringify(inputs, null, 1)); return; }
  const run = (file, args, env = {}) => { const e = { ...process.env, ...env }; delete e.PHAROS; delete e.PHAROS_MEMBERS; const p = spawnSync(process.execPath, [path.join(ROOT, file), ...args], { cwd: given, env: e, encoding: "utf8", maxBuffer: 1 << 28 }); if (p.status !== 0) throw new Error(`${file} ${args.join(" ")}\n${p.stderr}\n${p.stdout}`); return p.stdout + p.stderr; };
  // 2. codec
  say(`trainer filed for this codec: ${r["trainer commit"]}; trainer run: the one of this checkout`);
  const priors = path.join(out, "priors"), tables = path.join(out, "tables"); fs.mkdirSync(tables, { recursive: true });
  run("reader/scripts/train-ud-language.mjs", [`--code=${code}`, `--dir=${r.treebank}`, "--ud=data/ud", `--out=${priors}`, `--cap=${r.cap}`, `--iterations=${r.passes}`, `--prune=${r.prune}`, `--subtypes=${r["relation subtypes"] === "yes" ? 1 : 0}`, ...(list ? [`--unimorph=${list}`] : [])]);
  const file = path.join(priors, fs.readdirSync(priors).find((f) => f.startsWith(`ud-parser-${code}-`))), codec = JSON.parse(unpacked(file)); say(`codec learned: ${JSON.stringify(codec.meta.scores)}`);
  if (codec.meta.seed !== r.seed) throw new Error(`the seed is ${codec.meta.seed}, the published codec's is ${r.seed}`);
  // 3. the tagger, with no word list (codecs release taggers-relearned-2026-12-25): ten passes, the codec's own seed, the same trees, the same pruning
  if (r.tagger.startsWith("again with no word list")) { const { trainTagger } = await import("../reader/adapters/text/ud-parser.js"), { parseConllu } = await import("../reader/kernel/eot-rich.js"), one = !r["fitting file"].includes("-ud-train") || !fs.readdirSync(dir).some((f) => f.includes("-ud-dev"));
    const text = one ? fs.readFileSync(path.join(dir, r["fitting file"]), "utf8").split("\n\n").filter((b) => b.split("\n").some((l) => l && l[0] !== "#")).filter((_, i) => i % 10 < 8).join("\n\n") + "\n\n" : fittingTrees(dir).count;
    const trees = parseConllu(text).filter((s) => s.tokens.length && s.tokens.every((t) => t.head !== null)).slice(0, +r.cap), seed = `${r.seed}#tagger`, t = trainTagger(trees, { iterations: 10, seed }).toJSON(), w = {}, least = +r.prune; let kept = 0, all = 0;
    for (const [f, a] of Object.entries(t.w)) { all++; let most = 0; for (let i = 1; i < a.length; i += 2) most = Math.max(most, Math.abs(a[i])); if (most >= least) { w[f] = a; kept++; } }
    codec.tagger = { ...t, w, pruned: { kept, all, threshold: least } }; codec.meta = { ...codec.meta, lexicon: null, taggerRelearned: { what: "the tagger only, learned again with no word list; the parser, the labels and the lemma list are from the first pass", trees: trees.length, iterations: 10, seed, prune: least, lexiconBefore: list } };
    fs.writeFileSync(file, zlib.gzipSync(JSON.stringify(codec))); say(`tagger learned again with no word list: ${kept} features`); }
  // 4. tables
  if (rest.includes("--no-tables")) notBuilt["every table"] = "--no-tables"; else {
    const env = { KHORA_PRIORS_DIR: priors, FOLD_UD_CODECS: priors, FOLD_FEATCTX_DIR: tables, UD_TREEBANKS: path.join(given, "data/ud"), ZENODOTUS: ROOT, KHORA_COMPILED_DIR: path.join(out, "cache") };
    if (r["fitting file"].includes("-ud-train")) { run("scripts/build-featctx.mjs", [code], env); say("feature tables counted"); } else notBuilt["ud-featctx, ud-lemmaform"] = "the treebank has no train file";
    if (process.env.HL_DOOR) { try { const o = run("scripts/build-passive-subject.mjs", [code, dir, "--out", path.join(tables, `passive-subject-${code}.json.gz`)], env); if (!fs.existsSync(path.join(tables, `passive-subject-${code}.json.gz`))) notBuilt["passive-subject"] = o.trim().split("\n").at(-1); say("passive table counted"); run("scripts/build-word-sorts.mjs", [code, dir, tables], env); say("word sorts counted"); } catch (e) { notBuilt["passive-subject, word-sorts"] = String(e.message).split("\n").slice(0, 3).join(" "); } }
    else notBuilt["passive-subject, word-sorts"] = "no dictionary door was handed in (HL_DOOR)";
    notBuilt["ud-whslots, ud-pieces, and the tables that hold many languages in one file"] = "not made by this command yet"; }
  // 5. record
  const made = {}; for (const d of [priors, tables]) for (const f of fs.readdirSync(d).sort()) { const p = path.join(d, f); made[`${path.basename(d)}/${f}`] = { sha256: sha(unpacked(p)), asFiled: sha(fs.readFileSync(p)), bytes: fs.statSync(p).size }; }
  fs.writeFileSync(path.join(out, "RELEARN.json"), JSON.stringify({ schema: "Relearn@1", code, recipe: r, inputs, made, notBuilt, neural: "none: no neural model's output is an input to any step" }, null, 1) + "\n"); say(`${Object.keys(made).length} files made`);
  // 6. compare
  const homes = { priors: opt("published"), tables: path.join(ROOT, "tables") }, C = {}; for (const f of Object.keys(made)) { const [d, name] = f.split("/"); if (!homes[d]) continue; const p = path.join(homes[d], name); if (!fs.existsSync(p)) { C[f] = "nothing published under this name"; continue; } const a = unpacked(path.join(out, f)), b = unpacked(p); C[f] = a.equals(b) ? "same bytes" : compare(a, b); }
  if (made[`tables/${code}.json`]) { const { scores, ...mine } = JSON.parse(fs.readFileSync(path.join(tables, `${code}.json`), "utf8")), theirs = JSON.parse(fs.readFileSync(path.join(ROOT, "tables/word-sorts.json"), "utf8")).languages[code]; C[`tables/${code}.json`] = theirs ? { "this language's entry in word-sorts.json": JSON.stringify(mine) === JSON.stringify(theirs) ? "same" : compare(JSON.stringify(mine), JSON.stringify(theirs)) } : "no entry in word-sorts.json"; }
  fs.writeFileSync(path.join(out, "COMPARE.json"), JSON.stringify(C, null, 1) + "\n"); console.log(JSON.stringify(C, null, 1));
  // 7. read, through the reader's own front door (reader/reading.js rowsOfFor), which reads nothing without the dictionary
  const line = fs.readFileSync(path.join(dir, r["fitting file"]), "utf8").split("\n").find((l) => l.startsWith("# text = "))?.slice(9);
  if (line && process.env.HL_DOOR) { const e = { ...process.env, KHORA_PRIORS_DIR: priors, FOLD_UD_CODECS: priors, KHORA_COMPILED_DIR: path.join(out, "cache"), RELEARN_TEXT: line, RELEARN_CODE: code }; delete e.PHAROS; delete e.PHAROS_MEMBERS;
    const p = spawnSync(process.execPath, ["--input-type=module", "-e", `const { rowsOfFor } = await import(${JSON.stringify(new URL("../reader/reading.js", import.meta.url).href)}); const p = await rowsOfFor(process.env.RELEARN_CODE); if (!p?.rowsOf) throw new Error(JSON.stringify(p?.gap ?? "no reader")); console.log(p.rowsOf(process.env.RELEARN_TEXT).map((r) => r.form + "/" + r.upos + "/" + r.deprel).join(" ")); process.exit(0);`], { cwd: given, env: e, encoding: "utf8" }); console.log(line); console.log(p.status === 0 ? p.stdout.trim() : `not read: ${p.stderr.trim().split("\n").slice(0, 6).join(" ")}`); }
  else console.log("no sentence read: no dictionary door was handed in (HL_DOOR)");
  say("done");
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
