#!/usr/bin/env node
// build-short-sayings.mjs: counts tables/short-sayings.json from a language's trees (reader/adapters/text/ud-parser.js). Nothing is fitted and no word is typed:
//   agree   for a finite verb or helper and the word its number and person answer to (agreesWith: its subject, its head's for a helper or copula, the one above for a joined verb, the noun a relative
//           pronoun stands for): the verb's Number and Person, by the subject's sort, number and person ("&": another is joined to it). Keyed by the verb's own form ("was|AUX~PRON:Number=Sing|Person=1")
//           and by its sort and tense ("VERB:Pres~NOUN:Number=Plur"). Kept where met five times.
//   stale   for each mood and form of a verb or helper ("VerbForm=Inf", "Mood=Imp|VerbForm=Fin"): [how many carry a number or a person, how many in all]
//   joined  for a base verb (its own lemma) joined to another verb with no subject, helper or marker of its own: its mood, form and tense by those of the verb it is joined to
//   copSubject  for a root that has a copula, by whether the copula is the sentence's first word and by the closing mark ("first|?"): [with no subject, with one]
//   node scripts/build-short-sayings.mjs <stem> <treebank folder>
// Only trees whose licence allows release may be written: bank/INVENTORY.tsv, else the treebank's own LICENSE.txt.
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), [stem, dir] = process.argv.slice(2);
if (!stem || !dir) { console.error("usage: node scripts/build-short-sayings.mjs <stem> <treebank folder>"); process.exit(2); }
const INV = new Map(fs.readFileSync(path.join(ROOT, "bank/INVENTORY.tsv"), "utf8").split("\n").map((l) => l.split("\t")).map((c) => [c[0], c.at(-1)])), licenceOf = (t, d) => { if (INV.has(t)) return INV.get(t); const f = path.join(d ?? "", "LICENSE.txt"), m = d && fs.existsSync(f) ? /Attribution(-NonCommercial)?(-ShareAlike)? (\d\.\d)/.exec(fs.readFileSync(f, "utf8").slice(0, 400)) : null; return m ? `CC BY${m[1] ? "-NC" : ""}${m[2] ? "-SA" : ""} ${m[3]}` : "unknown"; };   // regex-ok: a licence file's own wording
const P = await import("../reader/adapters/text/ud-parser.js");
const file = (s) => fs.readdirSync(dir).filter((x) => x.endsWith(`-ud-${s}.conllu`)).map((x) => path.join(dir, x))[0];
const read = (f) => fs.readFileSync(f, "utf8").split(/\n\n+/).map((b) => b.split("\n").filter((l) => /^\d+\t/.test(l)).map((l) => { const c = l.split("\t"); return { id: +c[0], form: c[1], lemma: c[2], upos: c[3], feats: c[5], head: +c[6], deprel: c[7] }; })).filter((s) => s.length);   // regex-ok: CoNLL-U
const tr = read(file("train")), agree = {}, stale = {}, joined = {}, copSubject = {}, pick = (f, keys) => String(f ?? "").split("|").filter((x) => keys.includes(x.split("=")[0])).join("|") || "_", bump = (o, k, v) => { (o[k] ??= {})[v] = (o[k][v] ?? 0) + 1; };
for (const rows of tr) { const kids = new Map(); for (const r of rows) (kids.get(r.head) ?? kids.set(r.head, []).get(r.head)).push(r);
  { const root = rows.find((r) => r.head === 0), K = root ? kids.get(root.id) ?? [] : [], cop = K.find((k) => k.deprel.split(":")[0] === "cop"), first = rows.find((r) => r.upos !== "PUNCT"); if (cop) { const c = (copSubject[P.copKey(cop === first, rows.at(-1).upos === "PUNCT" ? rows.at(-1).form.toLowerCase() : "")] ??= [0, 0]); c[K.some((k) => ["nsubj", "csubj", "expl"].includes(k.deprel.split(":")[0])) ? 1 : 0]++; } }
  for (const r of rows) { if (r.upos !== "VERB" && r.upos !== "AUX") continue; const np = pick(r.feats, ["Number", "Person"]), st = (stale[P.staleKey(r.feats)] ??= [0, 0]); st[1]++; if (np !== "_") st[0]++;
    { const up = r.head ? rows[r.head - 1] : null; if (up?.upos === "VERB" && P.joinsBare(r, (kids.get(r.id) ?? []).map((k) => k.deprel))) bump(joined, P.joinedKey(up.feats), P.joinedKey(r.feats)); }
    if (!r.feats.split("|").includes("VerbForm=Fin")) continue; const w = P.agreesWith(rows, r, kids); if (!w) continue; const sk = P.agreeKey(rows, rows[w.id - 1], kids);
    bump(agree, `${r.form.toLowerCase()}|${r.upos}~${sk}`, np); bump(agree, `${r.upos}:${pick(r.feats, ["Tense"]).replace("Tense=", "")}~${sk}`, np); } }
const kept = Object.fromEntries(Object.entries(agree).filter(([, c]) => Object.values(c).reduce((a, b) => a + b, 0) >= 5).sort(([a], [b]) => (a < b ? -1 : 1)));
const T = { agree: kept, stale, joined, copSubject, from: `${path.basename(dir)}: train (${tr.length} sentences)`, licence: licenceOf(path.basename(dir), dir) };
if (!/^CC BY(-SA)? \d/.test(T.licence)) { console.error(`${path.basename(dir)}: ${T.licence}: not written`); process.exit(1); }   // regex-ok: a licence tag
const out = path.join(ROOT, "tables/short-sayings.json"), WHAT = "for each language, counted from the training trees its `from` names, released under the licence its `licence` names: agree = a finite verb's number and person by the sort, number and person of the word it answers to; stale = a verb's mood and form -> [carrying a number or person, all]; joined = a base verb joined to another verb: its mood, form and tense by those of the verb it is joined to; copSubject = a root that has a copula, by whether the copula opens the sentence and by the closing mark -> [with no subject, with one]. Recipe: node scripts/build-short-sayings.mjs <stem> <treebank folder>", all = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, "utf8")) : { schema: "ShortSayings@1", what: WHAT, languages: {} };
all.what = WHAT; all.languages[stem] = { ...(all.languages[stem] ?? {}), ...T }; all.languages = Object.fromEntries(Object.entries(all.languages).sort()); fs.writeFileSync(out, JSON.stringify(all) + "\n");
console.log(stem, JSON.stringify({ agree: Object.keys(kept).length, stale, licence: T.licence }));
