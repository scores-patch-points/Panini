#!/usr/bin/env node
// build-predicate-witness.mjs: counts tables/predicate-witness.json (reader/adapters/text/ud-parser.js tagSaid) from a language's trees. Nothing is fitted but one scale, and no word is typed:
//   close    for each mark a sentence closes with ("" for none): of the sentences with at most one verb or auxiliary, how many have none and how many have one
//   reading  for each verb reading the parser's own lexicon gives a form (VerbForm, Number, Person, Tense): how often a word with it is a finite verb or auxiliary, and how often not
//   pair     the same, for the word standing after a word of this sort, number and person: agreement, as the trees show it
//   opener   for each determiner (the trees' own forms): the number of every noun between it and the noun it determines, that noun included; "*" is all determiners together
//   between  the sorts the trees put between a determiner and its noun (at least 2 in 100 of what stands there)
//   hangs    for a word of each sort and each relation it stands in: [how often under a verb, how often at all]. A relation that is seldom under a verb among its own uses ("compound") does not belong there; one that is rare everywhere but lives under verbs ("vocative") does (what the second reading of a lone verb may call its dependents)
//   opens    for a sentence's first word and its closing mark ("do|?"): how it was read (the tagger sees two words ahead and never the closing mark); "form|" is that first word under any mark
//   helper   for each auxiliary form: how often it helps a verb and how often it stands without one (a copula, an answer; not counted when another auxiliary shares its head, as "will" in "will be glad"); which side its verb is on; that verb's reading by the parser's lexicon; and (takes) the form the trees themselves give the verb when this is the helper nearest it
//   placed   for a pronoun or determiner form the trees read in more than one way ("that": pointing back, or opening a relative clause): its features by its own relation and its head's ("nsubj~root", "nsubj~acl")
//   baseAt   for a verb that is its own lemma (a base form): its features by its relation and what hangs from it ("root~nsubj": a plain present; "root~": a command; "xcomp~mark": an infinitive)
//   scale    what the tagger's sums are multiplied by to be log-odds: the one number that makes its own choices on held-out trees likeliest (dev; a search over one number, no seed needed)
//   node scripts/build-predicate-witness.mjs <stem> <treebank folder>        writes the language into tables/predicate-witness.json and prints its counts
// Env as for a read (FOLD_UD_CODECS: where the parser and its lexicon are). Only trees whose licence allows release may be written: the treebank's own LICENSE.txt, checked against bank/INVENTORY.tsv (scripts/fitting-trees.mjs).
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), [stem, dir] = process.argv.slice(2);
if (!stem || !dir) { console.error("usage: node scripts/build-predicate-witness.mjs <stem> <treebank folder>"); process.exit(2); }
import { fittingTrees, permitted } from "./fitting-trees.mjs";
const P = await import("../reader/adapters/text/ud-parser.js"), K = P.predicateKeys, PR = process.env.FOLD_UD_CODECS;
const FT = fittingTrees(dir);
const read = (f) => f.split(/\n\n+/).map((b) => b.split("\n").filter((l) => /^\d+\t/.test(l)).map((l) => { const c = l.split("\t"); return { f: c[1], l: c[2], u: c[3], x: c[5], h: +c[6], r: c[7].split(":")[0] }; })).filter((s) => s.length);   // regex-ok: CoNLL-U
const lx = path.join(PR, `unimorph-${stem}-pos.json.gz`), M = await P.loadModelFile(path.join(PR, fs.readdirSync(PR).find((x) => x.startsWith(`ud-parser-${stem}-`))), fs.existsSync(lx) ? { lexFile: lx } : {});
const tr = read(FT.count), dv = read(FT.weigh), verbal = (u) => u === "VERB" || u === "AUX", finite = (t) => verbal(t.u) && t.x.split("|").includes("VerbForm=Fin");
const close = { "*": [0, 0] }, reading = {}, pair = {}, opener = { "*": {} }, betweenN = {}, hangs = {}, opens = {}, placedAll = {}, baseAt = { "*": {} }, helper = { "*": { helps: 0, alone: 0, right: 0, readings: {}, takes: {} } }; let betweenAll = 0;
for (const s of tr) {
  const n = s.filter((t) => verbal(t.u)).length, c = K.close(s.map((t) => t.f), s.map((t) => t.u)); if (n <= 1) { (close[c] ??= [0, 0])[n]++; close["*"][n]++; }
  { const w = s[0].f.toLowerCase(); for (const k of [`${w}|${c}`, `${w}|`]) (opens[k] ??= {})[s[0].u] = (opens[k][s[0].u] ?? 0) + 1; }
  s.forEach((t, i) => {
    if (t.u === "VERB" && t.f.toLowerCase() === t.l.toLowerCase()) { const k = P.baseKey(t.r, s.filter((o) => o.h === i + 1).map((o) => o.r)); for (const q of [k, "*"]) (baseAt[q] ??= {})[t.x] = (baseAt[q][t.x] ?? 0) + 1; }
    if (t.u === "PRON" || t.u === "DET") { const w = `${t.f.toLowerCase()}|${t.u}`, k = P.placedKey(t.r, t.h > 0 ? s[t.h - 1].r : "ROOT"), W = (placedAll[w] ??= {}); for (const q of [k, "*"]) (W[q] ??= {})[t.x] = (W[q][t.x] ?? 0) + 1; }
    if (t.u === "AUX") { const w = t.f.toLowerCase(), head = t.h > 0 ? s[t.h - 1] : null, helps = t.r === "aux" && head?.u === "VERB", nearest = helps && !s.some((o, j) => o.u === "AUX" && o.h === t.h && Math.abs(j - (t.h - 1)) < Math.abs(i - (t.h - 1))), shared = !helps && t.h > 0 && s.some((o, j) => j !== i && o.u === "AUX" && o.h === t.h); if (!shared) for (const k of [w, "*"]) { const H = (helper[k] ??= { helps: 0, alone: 0, right: 0, readings: {}, takes: {} }); if (helps) { H.helps++; if (t.h - 1 > i) H.right++; const b = K.reading(M.lexicon, head.f); H.readings[b] = (H.readings[b] ?? 0) + 1; if (nearest) { const g = head.x.split("|").filter((x) => ["VerbForm", "Tense", "Mood", "Voice"].includes(x.split("=")[0])).join("|") || "_"; H.takes[g] = (H.takes[g] ?? 0) + 1; } } else H.alone++; } }
    if (t.h > 0) { const c = ((hangs[t.u] ??= {})[t.r] ??= [0, 0]); c[1]++; if (s[t.h - 1].u === "VERB") c[0]++; }
    const b = K.reading(M.lexicon, t.f), k = `${K.before(M.lexicon, s[i - 1]?.f, s[i - 1]?.u)}~${b}`, y = finite(t) ? 1 : 0; (reading[b] ??= [0, 0])[y]++; (pair[k] ??= [0, 0])[y]++;
    if (t.u === "DET" && t.r === "det" && t.h - 1 > i) { const d = t.f.toLowerCase(); for (let j = i + 1; j < t.h; j++) { if (j < t.h - 1) { betweenN[s[j].u] = (betweenN[s[j].u] ?? 0) + 1; betweenAll++; } if (s[j].u === "NOUN" || s[j].u === "PROPN") { const num = K.number(M.lexicon, s[j].f); (opener[d] ??= {})[num] = (opener[d][num] ?? 0) + 1; opener["*"][num] = (opener["*"][num] ?? 0) + 1; } } }
  });
}
// kept: a mark, a pair or a determiner the trees show at least ten times (the rest fall back to the whole)
const kept = (o, n) => Object.fromEntries(Object.entries(o).filter(([k, v]) => k === "*" || (Array.isArray(v) ? v[0] + v[1] : v.readings ? v.helps + v.alone : Object.values(v).reduce((a, b) => a + b, 0)) >= n));
// kept: a form with two readings or more, each met five times at least
const placed = Object.fromEntries(Object.entries(placedAll).filter(([, W]) => Object.values(W["*"]).filter((n) => n >= 5).length >= 2));
const between = Object.entries(betweenN).filter(([, n]) => n / betweenAll >= 0.02).map(([u]) => u).sort();
// the scale: the tagger's sums on held-out trees, as log-odds of its own right answers
const CL = M.tagger.classes, ex = []; for (const s of dv) { const m = P.tagWithMargins(M.tagger, s.map((t) => t.f), M.lex, M.clusters); s.forEach((t, i) => { const g = CL.indexOf(t.u); if (g >= 0) ex.push([m.scores[i], g]); }); }
const ll = (k) => { let a = 0; for (const [sc, g] of ex) { let mx = -Infinity; for (const v of sc) if (v > mx) mx = v; let z = 0; for (const v of sc) z += Math.exp((v - mx) * k); a += (sc[g] - mx) * k - Math.log(z); } return a / ex.length; };
let lo = 0.005, hi = 1; for (let it = 0; it < 60; it++) { const a = lo + (hi - lo) / 3, b = hi - (hi - lo) / 3; if (ll(a) < ll(b)) lo = a; else hi = b; }
const scale = +((lo + hi) / 2).toFixed(4);
const T = { scale, close: kept(close, 10), reading, pair: kept(pair, 10), opener: kept(opener, 10), between, hangs, placed, baseAt, opens: kept(opens, 10), helper: kept(helper, 10), from: `${FT.name}: ${FT.parts.count} for the counts (${tr.length} sentences), ${FT.parts.weigh} for the scale (${ex.length} words)`, licence: FT.licence, giver: M.meta.giver ?? null };
if (!permitted(T.licence)) { console.error(`${FT.name}: ${T.licence}: not written`); process.exit(1); }
const out = path.join(ROOT, "tables/predicate-witness.json"), all = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, "utf8")) : { schema: "PredicateWitness@1", what: "for each language, counted from its trees: close = a closing mark -> sentences with [no, one] predicate; reading = a form's verb reading -> [not, is] a finite verb; pair = the same after a word of that sort and number; opener = a determiner -> the number of the nouns in its phrase; between = the sorts found between a determiner and its noun; opens = a first word and the closing mark -> how it was read; helper = an auxiliary form -> how often it helps a verb, stands alone, has its verb to the right, and that verb's reading; baseAt = a verb that is its own lemma -> its features by its relation and what hangs from it; placed = a pronoun or determiner the trees read more than one way -> its features by its relation and its head's; hangs = a word of this sort to the left (<) or right (>) of the verb it hangs from -> its relations; scale = the tagger's sums as log-odds", languages: {} };
all.languages[stem] = T; all.languages = Object.fromEntries(Object.entries(all.languages).sort()); fs.writeFileSync(out, JSON.stringify(all) + "\n");
console.log(stem, JSON.stringify({ scale, close: Object.keys(T.close).length, readings: Object.keys(reading).length, pairs: Object.keys(T.pair).length, openers: Object.keys(T.opener).length, between, licence: T.licence }));
