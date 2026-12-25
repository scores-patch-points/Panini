#!/usr/bin/env node
// build-passive-subject.mjs: THE PASSIVE THE PARSE DOES NOT MARK, counted for one language. One recipe for every language; no language and no word is named here.
//   node scripts/build-passive-subject.mjs <stem> <treebank folder[,folder]> [--cap <sentences>] [--out <file>]
// What it reads: the treebank's FITTING part only (scripts/fitting-trees.mjs), under a licence the door permits. Each fitting sentence is read by the reader itself; a subject of the reader's parse
// whose head has no passive-marked child (the voice rule decides the others already) is found again in the trees by its place in the text. Where the trees also call that word a subject it is counted
// "pass" (the trees mark it passive) or "plain", under each key of what the reader sees on its head (karaka-total.mjs voiceKeys: the labeller asks the same function). Nothing is cut or thresholded:
// the labeller backs off between keys as it reads. A treebank whose trees mark no passive subject gives no table: that language reads as before.
// --cap: at most this many fitting sentences, drawn by seed (a declared cut for time; the header says how many were read).
import fs from "node:fs"; import path from "node:path"; import zlib from "node:zlib"; import crypto from "node:crypto"; import { fileURLToPath } from "node:url";
import { fittingTrees, permitted } from "./fitting-trees.mjs";
import { readConllu, kidsOf, align, readerFor, baseOf, isPass, rng, shuffle, SEED } from "../eval/roles/lib.mjs";
import { voiceKeys } from "../reader/adapters/text/karaka-total.mjs";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), sha = (x) => crypto.createHash("sha256").update(x).digest("hex");
const [stem, folders, ...rest] = process.argv.slice(2), opt = {}; for (let i = 0; i < rest.length; i += 2) opt[rest[i].slice(2)] = rest[i + 1];
if (!stem || !folders) { console.error("usage: node scripts/build-passive-subject.mjs <stem> <treebank folder[,folder]> [--cap <sentences>] [--out <file>]"); process.exit(2); }
const F = fittingTrees(folders); if (!permitted(F.licence)) { console.log(`${stem}: ${F.name}: licence "${F.licence}" is not one a table may be built from: no table`); process.exit(0); }
const read = await readerFor(stem); if (!read) { console.log(`${stem}: no reader: no table`); process.exit(0); }
const all = readConllu(F.count).filter((s) => s.text), cap = +(opt.cap ?? all.length), S = all.length > cap ? shuffle(all, rng(`${SEED}:passive-subject:${stem}`)).slice(0, cap) : all;
const subj = (r) => { const b = baseOf(r.deprel); return (b === "nsubj" || b === "csubj") && !String(r.deprel).endsWith(":outer"); };
const table = {}; let counted = 0, pass = 0;
for (const s of S) {
  const rr = read(s.text); if (!rr.length) continue; const al = align(s, rr), tree = new Map(); for (const g of s.rows) { const hit = al.get(g.id); if (hit) tree.set(hit.id, g); }
  const byId = new Map(rr.map((r) => [r.id, r])), kids = kidsOf(rr);
  for (const r of rr) {
    if (!subj(r)) continue; const head = byId.get(r.head), g = tree.get(r.id); if (!head || !g || !subj(g) || kids(head.id).some((c) => isPass(c.deprel))) continue;
    const what = isPass(g.deprel) ? "pass" : "plain"; counted++; if (what === "pass") pass++;
    for (const k of voiceKeys(head, kids(head.id))) { const c = (table[k] ??= {}); c[what] = (c[what] ?? 0) + 1; }
  }
}
if (!pass) { console.log(`${stem}: ${F.name}: no subject the trees mark passive among ${counted} plain subjects of the reader's parse: no table`); process.exit(0); }
const commitOf = (d) => { try { const c = path.join(d, "COMMIT"); if (fs.existsSync(c)) return fs.readFileSync(c, "utf8").trim(); const h = fs.readFileSync(path.join(d, ".git", "HEAD"), "utf8").trim(); return h.startsWith("ref: ") ? fs.readFileSync(path.join(d, ".git", h.slice(5)), "utf8").trim() : h; } catch { return null; } };
const sorted = Object.fromEntries(Object.keys(table).sort().map((k) => [k, table[k]]));
const out = { schema: "PassiveSubject@1", stem, licence: F.licence,
  giver: `${F.name} (${F.licence}), the ${F.parts.count} part: the subjects its trees mark passive, beside the reader's own parse of the same sentences; counted by scripts/build-passive-subject.mjs, read with Witten-Bell back-off`,
  sources: F.dirs.map((d) => ({ treebank: path.basename(d), part: F.parts.count, commit: commitOf(d), licence: F.licence })), recipe: sha(fs.readFileSync(fileURLToPath(import.meta.url))), seed: SEED,
  counts: { fittingSentences: all.length, sentencesRead: S.length, subjectsCounted: counted, passive: pass, keys: Object.keys(sorted).length }, table: sorted };
const file = opt.out ?? path.join(ROOT, "tables", `passive-subject-${stem}.json.gz`);
fs.writeFileSync(file, zlib.gzipSync(JSON.stringify(out), { level: 9 }));
console.log(`${stem}: ${JSON.stringify(out.counts)} -> ${file} (${fs.statSync(file).size} bytes)`);
