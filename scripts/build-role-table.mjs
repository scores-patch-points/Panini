#!/usr/bin/env node
// build-role-table.mjs: THE ROLE TABLE OF A LANGUAGE, learned from the role marks laid on its trees (whether people or a program made them is the treebank's to say; the table records what its read-me says). One recipe for every language; no language and no word is named here.
//   node scripts/build-role-table.mjs <stem> <treebank folder[,folder]> [--rows trees|reader] [--out <file>]
// What it reads: the treebank's FITTING part only, through scripts/fitting-trees.mjs (the train file; a held-out file is refused there), and only when the treebank's own licence is one the door
// permits (CC BY, CC BY-SA, CC0). A treebank with no role marks gives no table: that language reads by the declared rules.
// The recipe (the one recorded for the English table of 2026-12-04, made uniform):
//   1. A role mark laid on the trees (PropBank columns, or ArgTem in the last column) is mapped to one of the nine kārakas by eval/roles/maps.json, declared before any score. A mark the map does not hold, and a row
//      with no mark, is "defer": let the rules decide.
//   2. Counted: every row the labeller will ask the table about (karaka-total.mjs roleAsked): never a subject, never a function row, and under a noun only when the noun heads a marked row
//      somewhere in the fitting part (an action noun; the list is written in the table).
//   3. Each counted row adds its role under the keys of its mark (karaka-total.mjs roleKeys, the same function the labeller asks): the adverb's own word; the verb with the relation and marker;
//      the grammar marks without the verb; the relation with its marker; the relation.
//   4. Nothing is cut, smoothed or thresholded here: the labeller backs off between keys (Witten-Bell) as it reads.
//   --rows reader: the keys are made from the reader's own parse of the same sentences (the marks carried over by each word's place in the text), so the table is keyed as the reader will ask.
//   5. The kind of a noun (time, place) is the dictionary's (tables/noun-kinds.json.gz, scripts/build-noun-kinds.mjs) and travels in the table; where that is not built every noun is 'other', and the table says so.
// Not built (said in the table): the pooling of two wordings of one participant (twin).
import fs from "node:fs"; import path from "node:path"; import zlib from "node:zlib"; import crypto from "node:crypto"; import { fileURLToPath } from "node:url";
import { fittingTrees, permitted } from "./fitting-trees.mjs";
import { readConllu, goldOf, kidsOf, align, readerFor, MAPS } from "../eval/roles/lib.mjs";
import { roleAsked, roleKeys, passiveSign } from "../reader/adapters/text/karaka-total.mjs";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), sha = (x) => crypto.createHash("sha256").update(x).digest("hex");
const [stem, folders, ...rest] = process.argv.slice(2), opt = {}; for (let i = 0; i < rest.length; i += 2) opt[rest[i].slice(2)] = rest[i + 1];
if (!stem || !folders) { console.error("usage: node scripts/build-role-table.mjs <stem> <treebank folder[,folder]> [--rows trees|reader] [--out <file>]"); process.exit(2); }
const F = fittingTrees(folders); if (!permitted(F.licence)) { console.error(`${F.name}: licence "${F.licence}" is not one a table may be built from (CC BY, CC BY-SA, CC0)`); process.exit(1); }
const mode = opt.rows ?? "trees", read = mode === "reader" ? await readerFor(stem) : null; if (mode === "reader" && !read) { console.error(`no reader for ${stem}`); process.exit(1); }
const S = readConllu(F.count), nominal = (h) => ["NOUN", "PROPN", "PRON"].includes(h?.upos);
// the rows the keys are made from, each with its human mark (or none): the trees' own, or the reader's with the marks carried over by place
const marked = [];
let kind = null, sentences = 0, carried = 0, lost = 0;
for (const s of S) {
  const g = goldOf(s); if (!s.text) continue; kind ??= g.marks.length ? g.kind : null; sentences++;
  const roleOf = new Map(g.marks.map((m) => [m.id, m.want ?? "defer"]));
  if (mode === "trees") { marked.push({ rows: s.rows, roleOf }); continue; }
  const rr = read(s.text), al = align(s, rr), mine = new Map();
  for (const [gid, role] of roleOf) { const hit = al.get(gid); if (hit) { mine.set(hit.id, role); carried++; } else lost++; }
  marked.push({ rows: rr, roleOf: mine });
}
if (!kind) { console.error(`${F.name}: no role marks in the fitting part: no table (the language reads by the declared rules)`); process.exit(1); }
// action nouns: the nouns that head a marked row
const actions = new Set(); for (const { rows, roleOf } of marked) { const byId = new Map(rows.map((r) => [r.id, r])); for (const id of roleOf.keys()) { const h = byId.get(byId.get(id)?.head); if (nominal(h)) actions.add(String(h.lemma ?? "").toLowerCase()); } }
const all = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(ROOT, "tables", "noun-kinds.json.gz")))), K = opt.kinds === "none" || !all.languages[stem] ? null : { ...all, kinds: all.languages[stem] };
const table = {}; let counted = 0, withRole = 0;
for (const { rows, roleOf } of marked) {
  const byId = new Map(rows.map((r) => [r.id, r])), kids = kidsOf(rows);
  for (const r of rows) {
    const head = byId.get(r.head); if (!roleAsked(r, head, actions)) continue;
    const role = roleOf.get(r.id) ?? "defer", mark = roleKeys(r, head, kids(r.id), { kinds: K?.kinds ?? {}, passive: passiveSign(head, kids(head.id)), noCase: "-" });
    counted++; if (role !== "defer") withRole++;
    for (const k of [...(mark.own ? [mark.own] : []), ...mark.keys]) { const c = (table[k] ??= {}); c[role] = (c[role] ?? 0) + 1; }
  }
}
// what the treebank folder says of itself: the commit it stands at (a COMMIT file, or its own git head), and whether its read-me mentions the marks at all
const commitOf = (d) => { try { const c = path.join(d, "COMMIT"); if (fs.existsSync(c)) return fs.readFileSync(c, "utf8").trim(); const h = fs.readFileSync(path.join(d, ".git", "HEAD"), "utf8").trim(); return h.startsWith("ref: ") ? fs.readFileSync(path.join(d, ".git", h.slice(5)), "utf8").trim() : h; } catch { return null; } };
const markName = kind === "argtem" ? "ArgTem" : "PropBank columns", readmeNames = (d) => { try { return fs.readdirSync(d).filter((f) => f.toLowerCase().startsWith("readme")).some((f) => fs.readFileSync(path.join(d, f), "utf8").includes(markName)); } catch { return false; } };
const sorted = Object.fromEntries(Object.keys(table).sort().map((k) => [k, Object.fromEntries(Object.entries(table[k]).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)))]));
const out = {
  schema: "RoleTable@1", stem, licence: F.licence,
  giver: `${F.name} (${F.licence}), the ${F.parts.count} part: the role marks on its trees (${markName}) mapped to the nine kārakas by eval/roles/maps.json; learned by scripts/build-role-table.mjs, read with Witten-Bell back-off`,
  marksProvenance: F.dirs.map((d) => `${path.basename(d)}: ${readmeNames(d) ? `its read-me names ${markName}` : `its read-me does not mention ${markName}: who or what made these marks is unstated there`}`).join("; "),
  sources: F.dirs.map((d) => ({ treebank: path.basename(d), part: F.parts.count, commit: commitOf(d), licence: F.licence })),
  countedFrom: sha(F.count), maps: sha(fs.readFileSync(path.join(ROOT, "eval/roles/maps.json"))), mapOf: kind === "argtem" ? MAPS.argtem : MAPS.propbank, recipe: sha(fs.readFileSync(fileURLToPath(import.meta.url))),
  rows: mode === "reader" ? "keys from the reader's own parse of the fitting sentences, marks carried over by place" : "keys from the trees' own rows",
  ...(K ? { kindsFrom: `${K.giver}; licence ${K.licence}` } : {}), kinds: K?.kinds ?? "none: no lexicon of time and place nouns is built for this language, so every noun's kind is 'other'", twin: null,
  counts: { sentences, rowsCounted: counted, withARole: withRole, keys: Object.keys(sorted).length, actionNouns: actions.size, ...(mode === "reader" ? { marksCarried: carried, marksLost: lost } : {}) },
  predNouns: [...actions].sort(), table: sorted,
};
const file = opt.out ?? path.join(ROOT, "tables", `roles-${stem}.json.gz`);
fs.writeFileSync(file, zlib.gzipSync(JSON.stringify(out), { level: 9 }));
console.log(`${stem}: ${JSON.stringify(out.counts)} -> ${file} (${fs.statSync(file).size} bytes)`);
