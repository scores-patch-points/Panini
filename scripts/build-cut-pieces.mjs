#!/usr/bin/env node
// build-cut-pieces.mjs: counts a language's PIECES TABLE (tables/ud-pieces-<code>.json.gz, read by reader/adapters/text/ud-tokenize.js, searched by ud-tokenizer.js cutWhole).
//   node scripts/build-cut-pieces.mjs <code> <treebank folder[,folder ...]> [--scale=<n>] [--out=<folder>] [--deal=<seed>]
// Env: FOLD_UD_CODECS, the folder that holds the language's cutter prior (ud-tokenizer-<code>.json.gz). No default: without it the builder refuses.
// THE RECIPE, the same for every language (nothing below names one):
//   trees     only through scripts/fitting-trees.mjs: the train file; with no train file, the fitting file's sentences with index mod 10 under 8 (8 is kept to choose on, 9 is held out)
//   piece     every tree word as written, lower-cased, with [met, joined on its left, joined on its right]: joined = the text has no space between it and its neighbour
//             a multiword token whose parts spell it out counts each part, joined to the next; one whose parts do not spell it out counts whole (the cutter's prior opens it)
//   opens     a written word the trees read as several words that do not spell it out, with the parts given most often, where it was so read more often than as one word
//   charRms   where the cutter's prior holds a character table: the root-mean-square of its margins over the fit text, so that `scale` has no unit
//   scale     how far the character table's margin counts beside the counts. ONE number for all languages, chosen on select (dev) pooled; the grid tried is recorded in the table
//   sites     the present cut as a counted witness: on the dev trees (no dev file: the fit sentences), how often the trees cut at a space, where the present cutter cuts with no space, and inside
//             a word of the present cut. Three counted pairs; the reader adds one to each side
//   licence   read from the treebank's own LICENSE.txt (fitting-trees.mjs). CC BY, CC BY-SA, CC0: tables/. CC BY-NC-SA: tables/nc/, the header says noncommercial. Anything else: refused
//   --deal-pieces  A SECOND CONTROL, never shipped: each piece's count record given to a stretch of the fit text of the same length in clusters, drawn by seed; opens emptied. For --out only
//   --deal    THE DEALT CONTROL, never shipped: the same table with its count records dealt by seed among pieces of equal length in written clusters. For --out only
import fs from "node:fs"; import path from "node:path"; import zlib from "node:zlib"; import crypto from "node:crypto"; import { fileURLToPath } from "node:url";
import { fittingTrees, permitted } from "./fitting-trees.mjs";
import { loadTokenizer, tokenizeWith, charMargins } from "../reader/adapters/text/ud-tokenize.js"; import { clustersOf, UD_PIECES_SCHEMA } from "../reader/adapters/text/ud-tokenizer.js";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), args = process.argv.slice(2), [code, folders] = args.filter((a) => !a.startsWith("--"));
const opt = (k, d) => { const a = args.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const GRID = [0, 1, 2, 4, 8, 16], scale = +opt("scale", "0"), deal = opt("deal", null), dealPieces = opt("deal-pieces", null), PRIORS = process.env.FOLD_UD_CODECS;
if (!code || !folders) { console.error("usage: node scripts/build-cut-pieces.mjs <code> <treebank folder[,folder]> [--scale=<n>] [--out=<folder>] [--deal=<seed> | --deal-pieces=<seed>]"); process.exit(2); }
if ((deal != null || dealPieces != null) && !args.some((a) => a.startsWith("--out="))) { console.error("a dealt control is never written into tables/: give --out=<folder>"); process.exit(2); }
if (!PRIORS) { console.error("FOLD_UD_CODECS is not set: the folder holding the cutter prior ud-tokenizer-<code>.json.gz. Nothing is built without it."); process.exit(2); }
const priorFile = path.join(PRIORS, `ud-tokenizer-${code}.json.gz`); if (!fs.existsSync(priorFile)) { console.error(`${priorFile}: no cutter prior for ${code}`); process.exit(2); }
const prior = JSON.parse(zlib.gunzipSync(fs.readFileSync(priorFile))); if (!prior.source?.sha256) { console.error(`${code}: the cutter prior records no fitting file, so no table can be paired with it`); process.exit(2); }

// the door hands non-commercial trees only to a builder that says its table is non-commercial (since 2026-12-25); this builder always meant to (the recipe above) and had not said so
const FT = (() => { try { return fittingTrees(folders); } catch (e) { if (!String(e.message).includes("non-commercial trees are handed out only")) throw e; return fittingTrees(folders, { nonCommercial: true }); } })(), nc = FT.licence.startsWith("CC BY-NC-SA ");
if (!permitted(FT.licence) && !nc) { console.error(`${code}: licence "${FT.licence}" (${FT.name}): no table is built from it`); process.exit(3); }
const blocks = (text) => text.split("\n\n").map((b) => b.split("\n").filter(Boolean)).filter((ls) => ls.some((l) => l[0] !== "#"));
let fit = blocks(FT.count); const part = FT.parts.count === "train" ? "train" : "the fitting file's sentences with index mod 10 under 8";
if (FT.parts.count !== "train") fit = fit.filter((_, p) => p % 9 !== 8);   // fitting-trees has already left out every tenth; of each nine left, the ninth (index mod 10 = 8) is kept to choose on

const low = (s) => s.toLowerCase(), blank = (c) => c.trim() === "", pieces = new Map();
const add = (form, l, r) => { const k = low(form), c = pieces.get(k) ?? pieces.set(k, [0, 0, 0]).get(k); c[0]++; c[1] += l ? 1 : 0; c[2] += r ? 1 : 0; };
let sentences = 0, words = 0, bySpaceAfter = 0; const texts = [], asParts = new Map(), asWord = new Map();
// a sentence's written words and where each stands in its text; ok = every one was found there in order
function layout(lines) {
  let text = null; const units = []; let open = null;
  for (const l of lines) { if (l.startsWith("# text =")) { text = l.slice(8).trim(); continue; } if (l[0] === "#") continue;
    const f = l.split("\t"), id = f[0]; if (id.includes(".")) continue; const glued = (f[9] ?? "").split("|").includes("SpaceAfter=No");
    if (id.includes("-")) { const [a, b] = id.split("-").map(Number); open = { surface: f[1], parts: [], a, b, glued }; units.push(open); continue; }
    if (open && +id >= open.a && +id <= open.b) { open.parts.push(f[1]); continue; }
    units.push({ surface: f[1], parts: null, glued }); }
  let at = 0, ok = !!text;
  if (ok) for (const u of units) { while (at < text.length && blank(text[at])) at++; if (!text.startsWith(u.surface, at)) { ok = false; break; } u.start = at; u.end = at = at + u.surface.length; }
  for (const u of units) u.spelt = !!u.parts?.length && low(u.parts.join("")) === low(u.surface);   // a multiword token whose parts spell it out
  return { text, units, ok };
}
for (const lines of fit) {
  const { text, units, ok } = layout(lines); if (!units.length) continue; sentences++; if (text) texts.push(text);
  // a sentence whose words cannot be found in its text is read by the trees' own SpaceAfter marks
  const sides = ok ? units.map((u) => [u.start > 0 && !blank(text[u.start - 1]), u.end < text.length && !blank(text[u.end])]) : units.map((u, i) => [i > 0 && units[i - 1].glued, i < units.length - 1 && u.glued]); if (!ok) bySpaceAfter++;
  units.forEach((u, i) => { const [l, r] = sides[i];
    if (u.spelt) u.parts.forEach((p, k) => { add(p, k === 0 ? l : true, k === u.parts.length - 1 ? r : true); words++; });
    else { add(u.surface, l, r); words++; const k = low(u.surface); if (u.parts?.length) { const m = asParts.get(k) ?? asParts.set(k, new Map()).get(k), ps = u.parts.map(low).join(" "); m.set(ps, (m.get(ps) ?? 0) + 1); } else asWord.set(k, (asWord.get(k) ?? 0) + 1); } });
}
// a written word the trees read as several words that do not spell it out: the parts given most often (the first by spelling on a tie), where it was read so more often than as one word
const opens = {}; for (const [k, m] of [...asParts].sort((a, b) => (a[0] < b[0] ? -1 : 1))) { const n = [...m.values()].reduce((a, b) => a + b, 0); if (n > (asWord.get(k) ?? 0)) opens[k] = [...m].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0][0].split(" "); }
const tok = loadTokenizer(prior, { pieces: null });
// THE PRESENT CUT AS A COUNTED WITNESS: on the dev trees (with no dev file, the fit sentences), how often the trees cut at a place of each kind: at a space; where the present cutter cuts with no space;
// inside a word of the present cut. Places are the boundaries of written clusters.
const sites = { space: [0, 0], present: [0, 0], inside: [0, 0] }, sitesFrom = FT.parts.weigh === "dev" ? "dev" : part; let siteSentences = 0;
for (const lines of FT.parts.weigh === "dev" ? blocks(FT.weigh) : fit) {
  const { text, units, ok } = layout(lines); if (!ok || !units.length) continue; siteSentences++;
  const trees = new Set(); for (const u of units) { trees.add(u.start); trees.add(u.end); if (u.spelt && u.parts.reduce((n, p) => n + p.length, 0) === u.surface.length) { let o = u.start; for (const p of u.parts) { o += p.length; trees.add(o); } } }
  const edges = new Set(); for (const t of tokenizeWith(tok, text)) { edges.add(t.start); edges.add(t.end); }
  const cs = clustersOf(text), ws = cs.map((x) => blank(x.segment));
  for (let i = 1; i < cs.length; i++) { const kind = ws[i] ? (ws[i - 1] ? null : "space") : ws[i - 1] ? null : edges.has(cs[i].index) ? "present" : "inside"; if (!kind) continue; sites[kind][1]++; if (trees.has(cs[i].index)) sites[kind][0]++; }
}
// how large the cutter prior's own character margins run on the fit text (0 where it holds no character table)
let sq = 0, nm = 0; if (tok.seg) for (const t of texts) for (const v of charMargins(tok, t).values()) { sq += v * v; nm++; }
const charRms = nm ? +Math.sqrt(sq / nm).toFixed(4) : 0;

let entries = [...pieces].sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
if (deal != null) {   // the control: count records dealt among pieces of equal length in written clusters (Fisher-Yates, seeded)
  let x = (+deal) >>> 0; const rnd = () => (x = (Math.imul(x, 1664525) + 1013904223) >>> 0) / 4294967296, byLen = new Map();
  entries.forEach((e, i) => { const n = clustersOf(e[0]).length; (byLen.get(n) ?? byLen.set(n, []).get(n)).push(i); });
  for (const n of [...byLen.keys()].sort((a, b) => a - b)) { const ix = byLen.get(n), recs = ix.map((i) => entries[i][1]); for (let i = recs.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [recs[i], recs[j]] = [recs[j], recs[i]]; } ix.forEach((i, k) => { entries[i] = [entries[i][0], recs[k]]; }); }
}
if (dealPieces != null) {   // the second control: each piece's count record given to a stretch of the fit text of the same length in clusters (inside one space-free chunk; for a piece holding spaces, as many whole neighbouring chunks)
  let x = (+dealPieces) >>> 0; const rnd = () => (x = (Math.imul(x, 1664525) + 1013904223) >>> 0) / 4294967296, lines = texts.map((t) => t.split(" ").filter(Boolean).map((c) => clustersOf(c).map((g) => g.segment))), dealt = new Map();
  for (const [form, rec] of entries) { const want = form.split(" ").map((c) => clustersOf(c).length); let got = null;
    for (let tries = 0; tries < 200 && !got; tries++) { const line = lines[Math.floor(rnd() * lines.length)]; if (line.length < want.length) continue; const at = Math.floor(rnd() * (line.length - want.length + 1));
      if (want.length > 1) { got = line.slice(at, at + want.length).map((c) => c.join("")).join(" "); continue; }
      const chunk = line[at]; if (chunk.length < want[0]) continue; const from = Math.floor(rnd() * (chunk.length - want[0] + 1)); got = chunk.slice(from, from + want[0]).join(""); }
    const k = low(got ?? form), c = dealt.get(k); if (c) { c[0] += rec[0]; c[1] += rec[1]; c[2] += rec[2]; } else dealt.set(k, [...rec]); }
  entries = [...dealt].sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0)); for (const k of Object.keys(opens)) delete opens[k];
}
const table = {
  schema: UD_PIECES_SCHEMA,
  what: "pieces: every word of the fitting trees as written, lower-cased, with [times met, times joined to its left neighbour, times joined to its right neighbour] (joined: no space between them in the text). The cutter picks the best cut of a text into whole pieces by these counts (reader/adapters/text/ud-tokenizer.js cutWhole).",
  recipe: `node scripts/build-cut-pieces.mjs ${code} <${FT.name.split(" + ").join(",")}> --scale=${scale}${deal != null ? ` --deal=${deal}` : ""}${dealPieces != null ? ` --deal-pieces=${dealPieces}` : ""}`,
  ...(deal != null ? { control: `DEALT CONTROL, not a table to read by: count records dealt among pieces of equal length, seed ${deal}` } : {}),
  ...(dealPieces != null ? { control: `DEALT CONTROL, not a table to read by: each count record given to a stretch of the fit text of equal length, seed ${dealPieces}; opens emptied` } : {}),
  from: `${FT.name}, ${part}`, counted: { sentences, words, sha256: crypto.createHash("sha256").update(fit.map((ls) => ls.join("\n")).join("\n\n")).digest("hex"), sidesFromSpaceAfter: bySpaceAfter },
  licence: FT.licence, ...(nc ? { noncommercial: true, licenceNotice: `Made from ${FT.name} (Universal Dependencies), ${FT.licence}. Changed: counts of its words as written. Non-commercial use only; share alike.` } : {}),
  cutter: { ...prior.source }, charRms, scale, scaleGrid: GRID, scaleChosenOn: "select (the dev draw), pooled over the languages given a table; one number for all",
  sites, sitesFrom: `${sitesFrom} (${siteSentences} sentences): [times the trees cut there, places] at a space, where the present cutter cuts with no space, inside a word of the present cut`,
  kinds: entries.length, opens, pieces: Object.fromEntries(entries),
};
const out = opt("out", path.join(ROOT, "tables", ...(nc ? ["nc"] : []))); fs.mkdirSync(out, { recursive: true });
const file = path.join(out, `ud-pieces-${code}.json.gz`); fs.writeFileSync(file, zlib.gzipSync(JSON.stringify(table), { level: 9 }));
console.log(`${code}: sites ${JSON.stringify(sites)}; ${entries.length} pieces from ${sentences} sentences, ${words} words (${FT.name}, ${part}; ${FT.licence}${nc ? "; NON-COMMERCIAL" : ""}); charRms ${charRms}; scale ${scale}; ${bySpaceAfter} sentences by SpaceAfter; ${file} ${fs.statSync(file).size} bytes`);
