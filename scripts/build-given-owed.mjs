// build-given-owed.mjs: counts how often each form of word, and each word, has an earlier one in its text -> tables/given-owed.json. One recipe for every language.
//   countGiven(rows, { pull, unseen })   rows: [{ l: language, key: givenKey, y: 0|1 }] -> the table's body
//   node scripts/build-given-owed.mjs <rows.jsonl> <out.json>      rows as eval/given/rows.mjs writes them
import fs from "node:fs"; import path from "node:path"; import { createHash } from "node:crypto"; import { fileURLToPath } from "node:url";
import { LEVELS, formShare, logit, sigmoid } from "../reader/adapters/text/given-owed.mjs";
export const LICENCE = "CC BY-SA 4.0", GIVERS = Object.freeze({ "CorefUD 1.3 (Charles University, LINDAT)": ["Catalan-AnCora CC BY 4.0", "Spanish-AnCora CC BY 4.0", "Hungarian-KorKor CC BY 4.0", "Hungarian-SzegedKoref CC BY 4.0", "Korean-ECMT CC BY 4.0", "Norwegian-BokmaalNARC CC BY-SA 4.0", "Norwegian-NynorskNARC CC BY-SA 4.0", "Polish-PCC CC BY 3.0", "French-Democrat CC BY-SA 4.0", "Russian-RuCor CC BY-SA 4.0", "English-LitBank CC BY 4.0"] });
const r3 = (x) => Math.round(x * 1e3) / 1e3, sorted = (o) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
export function countGiven(rows, { pull = 1, unseen = 0 } = {}) {
  const T = { schema: "GivenOwed@1", pull, unseen, all: { share: 0 }, languages: {} }, by = {}; for (const r of rows) (by[r.l] ??= []).push(r); const langs = Object.keys(by).sort(), mean = rows.length / Math.max(1, langs.length);
  const add = (o, k, y, w) => { const c = (o[k] ??= [0, 0]); c[0] += w * y; c[1] += w; }; for (const l of LEVELS) T.all[l] = {};
  for (const l of langs) { const L = (T.languages[l] = { sort: {}, form: {}, mods: {}, part: {}, word: {} }), w = mean / by[l].length; let s = 0; for (const r of by[l]) { s += r.y; for (const v of LEVELS) { add(L[v], r.key[v], r.y, 1); add(T.all[v], r.key[v], r.y, w); } } T.all.share += s / by[l].length / langs.length; }   // each language weighs the same in "all languages"
  // what a word adds to its form: one number, pulled toward what a word never met adds
  for (const l of langs) { const W = new Map(); for (const r of by[l]) { const e = W.get(r.key.word) ?? W.set(r.key.word, []).get(r.key.word); e.push([logit(formShare(T, l, r.key)), r.y]); }
    for (const [w, E] of W) { if (E.length < 2) continue; let b = unseen; for (let i = 0; i < 25; i++) { let g = -pull * (b - unseen), h = pull; for (const [o, y] of E) { const p = sigmoid(o + b); g += y - p; h += p * (1 - p); } const d = g / h; b += Math.max(-1, Math.min(1, d)); if (Math.abs(d) < 1e-7) break; } T.languages[l].word[w] = [r3(b), E.length]; } }
  for (const v of LEVELS) { T.all[v] = sorted(T.all[v]); for (const k in T.all[v]) T.all[v][k] = T.all[v][k].map(r3); } for (const l of langs) for (const v of [...LEVELS, "word"]) T.languages[l][v] = sorted(T.languages[l][v]); T.all.share = r3(T.all.share);
  return T;
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) { const [src, out] = process.argv.slice(2); if (!src || !out) { console.error("usage: node scripts/build-given-owed.mjs <rows.jsonl> <out.json>"); process.exit(2); }
  const raw = fs.readFileSync(src), rows = raw.toString("utf8").split("\n").filter(Boolean).map(JSON.parse), params = JSON.parse(fs.readFileSync(new URL("../eval/given/params.json", import.meta.url), "utf8")), T = countGiven(rows, params);
  fs.writeFileSync(out, JSON.stringify({ schema: T.schema, licence: LICENCE, givers: GIVERS, counted: { rows: rows.length, from: createHash("sha256").update(raw).digest("hex").slice(0, 16) }, ...T }) + "\n"); console.log("languages", Object.keys(T.languages).join(" "), "words that could point", rows.length); }
