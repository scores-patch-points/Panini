#!/usr/bin/env node
// trees.mjs <UD treebank folder> ... : what the trees hold of the two shapes, and (first folder, dev split) what a "no predicate, so the noun is the verb" rule would do there.
// FOLD_UD_CODECS names the priors folder (the English parser and its UniMorph list). Nothing is written.
import fs from "node:fs"; import path from "node:path";
const PR = process.env.FOLD_UD_CODECS; if (!PR) { console.error("REFUSED: set FOLD_UD_CODECS to the priors folder; nothing was measured"); process.exit(2); }
const P = await import("../../reader/adapters/text/ud-parser.js"), dirs = process.argv.slice(2);
const read = (dir, split) => { const f = fs.readdirSync(dir).find((x) => x.endsWith(`-ud-${split}.conllu`)); return f ? fs.readFileSync(path.join(dir, f), "utf8").split(/\n\n+/).map((b) => b.split("\n").filter((l) => /^\d+\t/.test(l)).map((l) => { const c = l.split("\t"); return { id: +c[0], f: c[1], u: c[3], h: +c[6], r: c[7] }; })).filter((s) => s.length) : []; };   // regex-ok: CoNLL-U
for (const dir of dirs) { let A = 0, B = 0, B2 = 0; const S = read(dir, "train");
  for (const s of S) { const w = s.filter((t) => t.u !== "PUNCT"), root = s.find((t) => t.h === 0); if (!root) continue; const kids = s.filter((t) => t.h === root.id), cop = kids.find((t) => t.r === "cop"), sj = kids.find((t) => t.r === "nsubj");
    if (w.length === 2 && root.u === "VERB" && w[1] === root && w[0].r === "nsubj" && (w[0].u === "PROPN" || w[0].u === "NOUN")) A++;
    if (cop && cop === s[0] && sj && sj.u === "NOUN" && sj.id < root.id) { B++; if (s.some((t) => t.h === sj.id && t.r === "det") && root.id === sj.id + 1 + (root.u === "NOUN" ? 1 : 0)) B2++; } }
  console.log(path.basename(dir), "train", S.length, "| a noun or name and its verb, nothing else:", A, "| copula first, noun subject:", B, "| of those, determiner + noun + predicate next:", B2); }
const M = await P.loadModelFile(path.join(PR, "ud-parser-eng-ewt.json.gz"), { lexFile: path.join(PR, "unimorph-eng-pos.json.gz") }), dev = read(dirs[0], "dev"), tab = {}; let none = 0;
for (const s of dev) { const F = s.map((t) => t.f), t = P.tagWithMargins(M.tagger, F, M.lex, M.clusters).tags; if (t.some((x) => x === "VERB" || x === "AUX")) continue; none++;
  for (let i = 1; i < F.length; i++) { if (t[i] !== "NOUN" || !["PROPN", "NOUN", "PRON"].includes(t[i - 1]) || !(M.lex.get(F[i].toLowerCase()) ?? "").split("|").includes("V")) continue; const k = `${t.slice(i + 1).some((x) => x !== "PUNCT") ? "inside" : "last word"}, truly ${s[i].u === "VERB" ? "a verb" : "not a verb"}`; tab[k] = (tab[k] ?? 0) + 1; } }
console.log(path.basename(dirs[0]), "dev", dev.length, "| the tagger gives no verb or auxiliary:", none, "| a word it calls a noun, after a nominal, that the list also holds as a verb:", JSON.stringify(tab));
