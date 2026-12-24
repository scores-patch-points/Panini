#!/usr/bin/env node
// score.mjs <EWT treebank folder> <priors folder> ... : each folder's English codec on the dev and test trees: sorts right, links right, links with their label right (punctuation left out of the links), and the time a sentence.
// CODEC=<file name> and STEM=<iso639-3> score another language's codec (default the English one). BEAMS=1,4,8 reads each codec at those beam widths instead of the one its file declares. FOLD_UD_CODECS names where the UniMorph list is. Nothing is written.
import fs from "node:fs"; import path from "node:path";
const PR = process.env.FOLD_UD_CODECS, [tb, ...dirs] = process.argv.slice(2), beams = (process.env.BEAMS ?? "").split(",").filter(Boolean).map(Number);
if (!PR || !tb || !dirs.length) { console.error("REFUSED: score.mjs <treebank folder> <priors folder> ..., with FOLD_UD_CODECS set; nothing was measured"); process.exit(2); }
const CODEC = process.env.CODEC ?? "ud-parser-eng-ewt.json.gz", STEM = process.env.STEM ?? "eng", lexFile = path.join(PR, `unimorph-${STEM}-pos.json.gz`);
const P = await import("../../reader/adapters/text/ud-parser.js");
const rd = (s) => { const f = fs.readdirSync(tb).find((x) => x.endsWith(`-ud-${s}.conllu`)); return fs.readFileSync(path.join(tb, f), "utf8").split(/\n\n+/).map((b) => b.split("\n").filter((l) => /^\d+\t/.test(l)).map((l) => { const c = l.split("\t"); return { f: c[1], u: c[3], h: +c[6], r: c[7] }; })).filter((s) => s.length); };   // regex-ok: CoNLL-U
const sets = { dev: rd("dev"), test: rd("test") };
for (const dir of dirs) for (const beam of beams.length ? beams : [null]) { const M = await P.loadModelFile(path.join(dir, CODEC), { ...(fs.existsSync(lexFile) ? { lexFile } : {}), ...(beam ? { beam } : {}) }); P.analyse(M, ["warm", "up", "."]);
  for (const [name, S] of Object.entries(sets)) { let n = 0, u = 0, a = 0, l = 0, np = 0; const t0 = Date.now(); for (const s of S) { const r = P.analyse(M, s.map((t) => t.f)); s.forEach((g, k) => { n++; u += r[k].upos === g.u; if (g.u === "PUNCT") return; np++; a += r[k].head === g.h; l += r[k].head === g.h && r[k].deprel === g.r; }); }
    console.log(`${path.basename(dir)} beam ${M.beam} ${name} ${S.length}: sort ${(100 * u / n).toFixed(2)} link ${(100 * a / np).toFixed(2)} link+label ${(100 * l / np).toFixed(2)} (${u}/${n}, ${a}, ${l}/${np}) ${((Date.now() - t0) / S.length).toFixed(1)} ms a sentence`); } }
