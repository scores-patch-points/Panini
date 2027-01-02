#!/usr/bin/env node
// build-short-sayings.mjs: counts tables/short-sayings.json from a language's trees (reader/adapters/text/ud-parser.js). Nothing is fitted and no word is typed:
//   agree   for a finite verb or helper and the word its number and person answer to (agreesWith: its subject, its head's for a helper or copula, the one above for a joined verb, the noun a relative
//           pronoun stands for): the verb's Number and Person, by the subject's sort, number and person ("&": another is joined to it). Keyed by the verb's own form ("was|AUX~PRON:Number=Sing|Person=1")
//           and by its sort and tense ("VERB:Pres~NOUN:Number=Plur"). Kept where met five times.
//   stale   for each mood and form of a verb or helper ("VerbForm=Inf", "Mood=Imp|VerbForm=Fin"): [how many carry a number or a person, how many in all]
//   joined  for a base verb (its own lemma) joined to another verb with no subject, helper or marker of its own: its mood, form and tense by those of the verb it is joined to
//   copSubject  for a root that has a copula, by whether the copula is the sentence's first word and by the closing mark ("first|?"): [with no subject, with one]
//   copSide     of the copulas that are a sentence's first word: [how many hang on a word that stands before the root and hangs on it by no clause's relation, how many in all], whatever closes the sentence
//   openSide    of the sentences opened by a word these trees use as a copula: [how many have it as the copula of a root with no subject and a verb hung after that root as its clause, how many are that or have it as the
//               helper of a root verb whose subject stands between the two], whatever closes the sentence
//   nameDet     of the words that are part of a name (flat): [how many carry a determiner of their own, how many in all]
//   colon       of what begins straight after a colon that stands straight after a naming word (a noun, a name, a number) and hangs on that word, itself a naming word ("Price: 40"): each relation, how often
//   node scripts/build-short-sayings.mjs <stem> <treebank folder>
// Only trees whose licence allows release may be written: the treebank's own LICENSE.txt, checked against bank/INVENTORY.tsv (scripts/fitting-trees.mjs).
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), [stem, dir] = process.argv.slice(2);
if (!stem || !dir) { console.error("usage: node scripts/build-short-sayings.mjs <stem> <treebank folder>"); process.exit(2); }
import { fittingTrees, permitted } from "./fitting-trees.mjs";
const P = await import("../reader/adapters/text/ud-parser.js");
const FT = fittingTrees(dir);
const read = (f) => f.split(/\n\n+/).map((b) => b.split("\n").filter((l) => /^\d+\t/.test(l)).map((l) => { const c = l.split("\t"); return { id: +c[0], form: c[1], lemma: c[2], upos: c[3], feats: c[5], head: +c[6], deprel: c[7] }; })).filter((s) => s.length);   // regex-ok: CoNLL-U
const tr = read(FT.count), agree = {}, stale = {}, joined = {}, copSubject = {}, copSide = [0, 0], openSide = [0, 0], nameDet = [0, 0], colon = {}, cops = new Set(tr.flat().filter((r) => r.deprel.split(":")[0] === "cop").map((r) => r.lemma)), pick = (f, keys) => String(f ?? "").split("|").filter((x) => keys.includes(x.split("=")[0])).join("|") || "_", bump = (o, k, v) => { (o[k] ??= {})[v] = (o[k][v] ?? 0) + 1; };
for (const rows of tr) { const kids = new Map(); for (const r of rows) (kids.get(r.head) ?? kids.set(r.head, []).get(r.head)).push(r);
  { const root = rows.find((r) => r.head === 0), K = root ? kids.get(root.id) ?? [] : [], cop = K.find((k) => k.deprel.split(":")[0] === "cop"), first = rows.find((r) => r.upos !== "PUNCT"); if (cop) { const c = (copSubject[P.copKey(cop === first, rows.at(-1).upos === "PUNCT" ? rows.at(-1).form.toLowerCase() : "")] ??= [0, 0]); c[K.some((k) => ["nsubj", "csubj", "expl"].includes(k.deprel.split(":")[0])) ? 1 : 0]++; } }
  { const a = rows.find((r) => r.upos !== "PUNCT"), root = rows.find((r) => r.head === 0); if (a && root && a.deprel.split(":")[0] === "cop") { copSide[1]++; const h = rows[a.head - 1]; if (h && h.id < root.id && h.head === root.id && !P.clausal(h.deprel)) copSide[0]++; } }
  { const a = rows.find((r) => r.upos !== "PUNCT"), root = rows.find((r) => r.head === 0), of = (r) => r.deprel.split(":")[0]; if (a && root && a.head === root.id && cops.has(a.lemma)) { const K = kids.get(root.id) ?? [], S = K.filter((k) => ["nsubj", "csubj", "expl"].includes(of(k)));
    const noun = of(a) === "cop" && !S.length && K.some((k) => k.id > root.id && k.upos === "VERB" && of(k) === "acl"), verb = of(a) === "aux" && root.upos === "VERB" && S.some((k) => k.id > a.id && k.id < root.id); if (noun) openSide[0]++; if (noun || verb) openSide[1]++; } }
  for (const r of rows) if (r.deprel.split(":")[0] === "flat") { nameDet[1]++; if ((kids.get(r.id) ?? []).some((k) => k.deprel.split(":")[0] === "det")) nameDet[0]++; }
  for (const r of rows) if (P.afterColon(rows, r)) bump({ colon }, "colon", r.deprel.split(":")[0]);
  for (const r of rows) { if (r.upos !== "VERB" && r.upos !== "AUX") continue; const np = pick(r.feats, ["Number", "Person"]), st = (stale[P.staleKey(r.feats)] ??= [0, 0]); st[1]++; if (np !== "_") st[0]++;
    { const up = r.head ? rows[r.head - 1] : null; if (up?.upos === "VERB" && P.joinsBare(r, (kids.get(r.id) ?? []).map((k) => k.deprel))) bump(joined, P.joinedKey(up.feats), P.joinedKey(r.feats)); }
    if (!r.feats.split("|").includes("VerbForm=Fin")) continue; const w = P.agreesWith(rows, r, kids); if (!w) continue; const sk = P.agreeKey(rows, rows[w.id - 1], kids);
    bump(agree, `${r.form.toLowerCase()}|${r.upos}~${sk}`, np); bump(agree, `${r.upos}:${pick(r.feats, ["Tense"]).replace("Tense=", "")}~${sk}`, np); } }
const kept = Object.fromEntries(Object.entries(agree).filter(([, c]) => Object.values(c).reduce((a, b) => a + b, 0) >= 5).sort(([a], [b]) => (a < b ? -1 : 1)));
const T = { agree: kept, stale, joined, copSubject, copSide, openSide, nameDet, colon, from: `${FT.name}: ${FT.parts.count} (${tr.length} sentences)`, licence: FT.licence };
if (!permitted(T.licence)) { console.error(`${FT.name}: ${T.licence}: not written`); process.exit(1); }
const out = path.join(ROOT, "tables/short-sayings.json"), WHAT = "for each language, counted from the training trees its `from` names, released under the licence its `licence` names: agree = a finite verb's number and person by the sort, number and person of the word it answers to; stale = a verb's mood and form -> [carrying a number or person, all]; joined = a base verb joined to another verb: its mood, form and tense by those of the verb it is joined to; copSubject = a root that has a copula, by whether the copula opens the sentence and by the closing mark -> [with no subject, with one]; copSide = of the copulas that open a sentence: [hung on a word before the root that hangs on it by no clause's relation, all]; openSide = of the sentences a copula word opens, with a verb after a noun: [the noun the root and the verb its clause, that or the verb the root and the noun its subject]; nameDet = of the parts of a name: [with a determiner of their own, all]; colon = what hangs on a naming word across a colon straight after it: each relation, how often. Recipe: node scripts/build-short-sayings.mjs <stem> <treebank folder>", all = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, "utf8")) : { schema: "ShortSayings@1", what: WHAT, languages: {} };
all.what = WHAT; all.languages[stem] = { ...(all.languages[stem] ?? {}), ...T }; all.languages = Object.fromEntries(Object.entries(all.languages).sort()); fs.writeFileSync(out, JSON.stringify(all) + "\n");
console.log(stem, JSON.stringify({ agree: Object.keys(kept).length, stale, licence: T.licence }));
