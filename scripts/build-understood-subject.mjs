#!/usr/bin/env node
// build-understood-subject.mjs: counts tables/understood-subject.json (reader/adapters/text/ud-parser.js understoodSubjects) from a language's trees. Nothing is fitted and no word is typed.
// A treebank's ENHANCED layer (the ninth column) writes the subject a predicate shares and does not say: of a verb joined to another, of a complement, of a relative clause. For every predicate with no
// subject of its own in the basic tree, the reader's own candidates are taken (subjectCandidates: the same function the reader runs), and for each it is counted how often the enhanced layer gives that
// very word as the predicate's subject:
//   share   "<how it is first reached>" | "…|<all that is on offer beside it>" | "…|<the predicate's form>"  ->  [given by the enhanced layer, met]
// The enhanced layer is DEFINED to write three of these (Universal Dependencies' enhanced-layer guidelines: subjects propagated over a joining, controlled and raised subjects of a complement, the noun of a
// relative clause) and no other. A place outside those three (a participle hung on a verb or a noun) is unspoken there, not denied: it is counted for the record under `unspoken`, never read as a share, and
// the reader carries such a candidate with no share. That list is the file format's own, not language.
//   node scripts/build-understood-subject.mjs <stem> <treebank folder>     counts train, writes the language into the table, and prints how the first candidate fares on dev (gold trees, not counted from)
// Only trees whose licence allows release are written: bank/INVENTORY.tsv, else the treebank's own LICENSE.txt.
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), [stem, dir] = process.argv.slice(2);
if (!stem || !dir) { console.error("usage: node scripts/build-understood-subject.mjs <stem> <treebank folder>"); process.exit(2); }
const INV = new Map(fs.readFileSync(path.join(ROOT, "bank/INVENTORY.tsv"), "utf8").split("\n").map((l) => l.split("\t")).map((c) => [c[0], c.at(-1)])), licenceOf = (t, d) => { if (INV.has(t)) return INV.get(t); const f = path.join(d ?? "", "LICENSE.txt"), m = d && fs.existsSync(f) ? /Attribution(-NonCommercial)?(-ShareAlike)? (\d\.\d)/.exec(fs.readFileSync(f, "utf8").slice(0, 400)) : null; return m ? `CC BY${m[1] ? "-NC" : ""}${m[2] ? "-SA" : ""} ${m[3]}` : "unknown"; };   // regex-ok: a licence file
const P = await import("../reader/adapters/text/ud-parser.js");
const file = (s) => fs.readdirSync(dir).filter((x) => x.endsWith(`-ud-${s}.conllu`)).map((x) => path.join(dir, x))[0];
// a sentence: its word rows, each with the heads the enhanced layer gives it as a subject
const read = (f) => fs.readFileSync(f, "utf8").split(/\n\n+/).map((b) => b.split("\n").filter((l) => /^\d+\t/.test(l)).map((l) => { const c = l.split("\t"); return { id: +c[0], form: c[1], lemma: c[2], upos: c[3], feats: c[5], head: +c[6], deprel: c[7], subjOf: c[8].split("|").map((e) => e.split(":")).filter((e) => e[1] === "nsubj" || e[1] === "csubj").map((e) => +e[0]) }; })).filter((s) => s.length);   // regex-ok: CoNLL-U
const each = (S, f) => { for (const rows of S) { const kids = new Map(); for (const r of rows) (kids.get(r.head) ?? kids.set(r.head, []).get(r.head)).push(r); for (const v of rows) { if (v.upos === "PUNCT" || !P.mayShare(rows, v, kids)) continue; const C = P.subjectCandidates(rows, v, kids); f(rows, v, C, new Set(rows.filter((r) => r.subjOf.includes(v.id) && !(r.head === v.id && ["nsubj", "csubj"].includes(r.deprel.split(":")[0]))).map((r) => r.id)), kids); } } };
const tr = read(file("train")), dv = read(file("dev") ?? file("test")), share = {};
each(tr, (rows, v, C, gold) => { for (const c of C) for (const k of P.understoodKeys(c, C, v)) { const n = (share[k] ??= [0, 0]); n[1]++; if (gold.has(c.id)) n[0]++; } });
const SPOKEN = new Set(["conj", "xcomp", "relcl"]), spoken = ([k]) => SPOKEN.has(k.split("|")[0].split(":")[0]);
const T = { share: Object.fromEntries(Object.entries(share).filter(spoken).sort()), unspoken: Object.fromEntries(Object.entries(share).filter((e) => !spoken(e) && !e[0].includes("|")).sort()), from: `${path.basename(dir)}: train (${tr.length} sentences), its enhanced layer`, licence: licenceOf(path.basename(dir), dir) };
if (!/^CC BY(-SA)? \d/.test(T.licence)) { console.error(`${path.basename(dir)}: ${T.licence}: not written`); process.exit(1); }   // regex-ok: a licence tag
const out = path.join(ROOT, "tables/understood-subject.json"), all = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, "utf8")) : { schema: "UnderstoodSubject@1", what: "for each language, counted from the enhanced layer of its trees: share = for a predicate with no subject of its own, a candidate the basic tree offers (how it is first reached | all on offer beside it | the predicate's form) -> [times the enhanced layer gives that word as the subject, times met]. unspoken = the places the enhanced layer is not defined to write (counted for the record; never a share).", licence: "CC BY-SA 4.0 (counts from the trees named per language)", languages: {} };
all.languages[stem] = T; all.languages = Object.fromEntries(Object.entries(all.languages).sort()); fs.writeFileSync(out, JSON.stringify(all, null, 1) + "\n");
// on dev, gold trees: what the reader would put on the row, against the enhanced layer
const c = { written: 0, firstNames: 0, anyNames: 0, noCandidate: 0, given: 0, confirmed: 0, unspoken: 0 }, byVia = {};
each(dv, (rows, v, C, gold) => { const R = P.understoodSubjects(T, rows)[v.id - 1].understood?.subject ?? [], top = R[0];
  if (gold.size) { c.written++; if (!R.length) c.noCandidate++; if (top && gold.has(top.id)) c.firstNames++; if (R.some((x) => gold.has(x.id))) c.anyNames++; }
  if (top) { const k = top.via.split(">")[0]; if (top.share === undefined) { c.unspoken++; return; } c.given++; const b = (byVia[k] ??= [0, 0]); b[1]++; if (gold.has(top.id)) { c.confirmed++; b[0]++; } } });
console.log(stem, JSON.stringify({ keys: Object.keys(share).length, licence: T.licence, general: Object.fromEntries(Object.entries(share).filter(([k]) => !k.includes("|"))) }));
console.log(`dev (${dv.length} sentences, gold trees): the enhanced layer writes ${c.written} understood subjects; the first candidate names ${c.firstNames} (${(100 * c.firstNames / c.written).toFixed(1)}%), some candidate ${c.anyNames} (${(100 * c.anyNames / c.written).toFixed(1)}%), no candidate ${c.noCandidate}`);
console.log(`dev: first candidates that carry a share ${c.given}, confirmed by the layer ${c.confirmed} (${(100 * c.confirmed / c.given).toFixed(1)}%); carried with no share (unspoken places) ${c.unspoken}; by how reached: ${Object.entries(byVia).map(([k, n]) => `${k} ${n[0]}/${n[1]}`).join(", ")}`);
