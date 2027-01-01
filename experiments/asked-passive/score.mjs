#!/usr/bin/env node
// score.mjs <stem> <conllu file> : the step ud-parser.js helpedReading, with and without, on a file of trees cut and sorted by our own reader's tagger. Counts only the rows it changes: the verb's features
// (feature-place.js VERBAL) and the helper's relation, right before and right after, by the trees. Env as for a read (FOLD_UD_CODECS, FOLD_FEATCTX_DIR). Nothing is written.
import fs from "node:fs"; import path from "node:path";
const PR = process.env.FOLD_UD_CODECS, [stem, file] = process.argv.slice(2); if (!PR || !file) { console.error("REFUSED: score.mjs <stem> <conllu file>, with the read's env"); process.exit(2); }
const P = await import("../../reader/adapters/text/ud-parser.js"), { VERBAL } = await import("../../reader/adapters/text/feature-place.js"), T = JSON.parse(fs.readFileSync(new URL("../../tables/predicate-witness.json", import.meta.url), "utf8")).languages;
const S = fs.readFileSync(file, "utf8").split(/\n\n+/).map((b) => b.split("\n").filter((l) => /^\d+\t/.test(l)).map((l) => l.split("\t"))).filter((s) => s.length > 1);   // regex-ok: CoNLL-U
const lx = path.join(PR, `unimorph-${stem}-pos.json.gz`), cl = path.join(PR, `clusters-${stem}.json.gz`), pf = fs.readdirSync(PR).find((x) => x.startsWith(`ud-parser-${stem}-`) && x.endsWith(".json.gz"));
const M = await P.loadModelFile(path.join(PR, pf), { ...(fs.existsSync(lx) ? { lexFile: lx } : {}), ...(fs.existsSync(cl) ? { clustersFile: cl } : {}) }); M.featPlace = await P.readJsonMaybeGz(new URL(`../../tables/ud-featctx-${stem}.json.gz`, import.meta.url).pathname);
const verbal = (f) => { const o = Object.fromEntries(!f || f === "_" ? [] : f.split("|").map((x) => x.split("="))); return VERBAL.map((n) => o[n] ?? "").join("|"); }, W = T[stem];
const R = { verbs: [0, 0, 0], helpers: [0, 0, 0] }, ex = [];
for (const s of S) { const F = s.map((c) => c[1]); const on = P.analyse({ ...M, predicate: W }, F), off = P.analyse({ ...M, predicate: W, noHelped: true }, F);
  s.forEach((g, i) => { const a = off[i], b = on[i]; for (const [k, x, y, z] of [["verbs", verbal(a.feats), verbal(b.feats), verbal(g[5])], ["helpers", a.deprel, b.deprel, g[7]]]) if (x !== y) { R[k][0]++; R[k][1] += x === z; R[k][2] += y === z; if (y !== z) ex.push(`${k} ${g[1]}: ${x} -> ${y} (trees ${g[3]} ${z})  ${F.join(" ").slice(0, 110)}`); } }); }
console.log(JSON.stringify({ stem, file: path.basename(file), sentences: S.length, changed: { verbs: R.verbs[0], helpers: R.helpers[0] }, rightBefore: [R.verbs[1], R.helpers[1]], rightAfter: [R.verbs[2], R.helpers[2]] })); console.log(ex.slice(0, +(process.env.SHOW ?? 14)).join("\n"));
