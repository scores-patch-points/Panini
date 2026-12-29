// whom.js: WHOM A PRONOUN IS ON. A referent is nameless: the mark of something that recurs. Every expression is an alias of one. A name is an alias bound for long; a pronoun is an alias on loan,
// pointing first at an element of the discourse and only through it at a person, so it can pass to another in a moment (owner, 2026-12-23).
//
// WHAT SOMEONE GOES BY IS AN ALIAS TOO, never a property found. It is only ever what this text has pointed at them with, by count (`goesBy`): no name, title or job says it. People go by more than one, and change,
// and are called wrongly; so what was used before leans on the next choice and never forbids it. A pronoun the trees never met ("ze", "xe") is of its own kind and counts like any other (word-sorts.js unmet).
//
// WHAT IS GIVEN IS WHAT IS POSSIBLE, with its belief. Who it IS is not settled here: that is a belief to be held above, revised by what comes later. `say` is null below the line: speak of them as "they".
// Lessons and weights are tables/whom.json (what taught them, and that part of it is noncommercial, is written in it); without weights the shares of voices.js stand as they were.
// Measured (first choice right, being named before): CorefUD, 473 texts seen before, .497 -> .548; GICoref, 91 texts by and about trans and nonbinary people, once, .499 -> .707 (they .414 -> .600, new pronouns .111 -> .941).
// TYPED GAPS: stress ("I gave it to HIM") should pass over whoever has the alias, and is not read: 5 cases in the marked texts. A being never named is not offered. All unmet pronouns are one kind.
import { entryOf } from "../../kernel/entry-of.js";
import { readFileSync, existsSync } from "node:fs"; import { nonCommercial } from "../../the-fold/mode.mjs"; import { voicesRead } from "./voices.js"; import { sentencesOf } from "./word-links.js";
const fe = (r, x) => String(r.feats ?? "").split("|").find((y) => y.startsWith(x + "="))?.slice(x.length + 1) ?? null, base = (d) => String(d).split(":")[0], PART = { nsubj: 1, obj: 2, iobj: 2 }, REACH = 25;
const personOf = (r) => fe(r, "Person[psor]") ?? fe(r, "Person");
/** the kind of alias a third-person word is: the gender the word shows, "they" when it shows none, "unmet" for one the trees never met; null when it is no such word. `possessor`: this language's possessives show whose by [psor] */
export function kindOf(r, { possessor = true } = {}) {
  if ((r.upos !== "PRON" && r.upos !== "DET") || personOf(r) !== "3") return null; if (r.unmet) return "unmet";
  if (possessor && r.upos === "DET" && !fe(r, "Person[psor]") && !fe(r, "Gender[psor]")) return null;
  const g = fe(r, "Gender[psor]") ?? fe(r, "Gender"); return g === "Masc" || g === "Fem" ? g : g || (fe(r, "Number[psor]") ?? fe(r, "Number")) === "Sing" ? null : "they";
}
const marksOf = (c, K, b, apart) => { const n = c.n, all = Object.values(c.by).reduce((a, v) => a + v, 0); return {
  "log share": Math.log(b + 1e-4), ...Object.fromEntries(Object.entries(c.lean).map(([l, v]) => ["lean " + l, v / n])), "has a name": +("name" in c.lean), "log told": Math.log(n), "doer share": (c.doer + 0.3) / (n + 1), "done-to share": (c.obj + 0.2) / (n + 1), "owner share": (c.own + 0.05) / (n + 1),
  "log he": Math.log(1 + c.he), "log I": Math.log(1 + c.I), "he per naming": Math.min(c.he / n, 3), "I per naming": Math.min(c.I / n, 3), goes: Math.log(((c.by[K] ?? 0) + 0.5) / (all + 1)) - Math.log(0.5), [K === "they" ? "plural, they-word" : "plural, other"]: c.pl / n, "same doing": +apart }; };

// SOMEONE THE TEXT HAS NOT NAMED WITHIN REACH is always one of those a word may be on: weighed as a being told once, of unknown kind, with an even share among those in reach.
// Without it a word with one noun in reach ("over the hill and across his big pasture field") was wholly on that noun, and said so above the line. No new weight: the table's own. With no being in reach, all belief is on the unnamed one: a number, never -Infinity less itself.
const UNNAMED = Object.freeze({ n: 1, doer: 0, obj: 0, own: 0, pl: 0, he: 0, I: 0, lean: { "?": 1 }, by: {} });
/** whoIsMeant(sentences, { paragraphs, lessons, weights, possessor }) -> { words: [{ s, k, kind, possible: [{ being, belief }], say: being | null }], beings: Map(id -> { name, named, told, goesBy: { kind: how much } }) } */
export function whoIsMeant(S, { paragraphs = null, lessons, weights = null, possessor = false } = {}) {
  const leanOf = (l) => String(entryOf(lessons.lean, l) ?? entryOf(lessons.leanByDefinition, l) ?? "?"), R = voicesRead(S, { paragraphs, lessons }), at = (s, k) => s * 1e4 + k, nameAt = new Map(R.namings.map((n) => [n.s + "." + n.k, n.being])), W = weights && new Map(weights.names.map((n, i) => [n, weights.weights[i]])), told = [], st = new Map(), words = [];
  for (const { s, k, being } of R.namings) { const r = S[s][k], h = S[s].find((x) => x.id === r.head), d = String(r.deprel); told.push({ at: at(s, k), being, naming: true, lean: r.upos === "PROPN" ? "name" : leanOf(String(r.lemma ?? r.form).toLowerCase()), doer: +(d.startsWith("nsubj") && !d.includes("pass") && h?.upos === "VERB"), obj: +(d.startsWith("obj") || d.includes("pass")), own: +d.includes("poss"), pl: +(fe(r, "Number") === "Plur") }); }
  for (const w of R.words) { const r = S[w.s][w.k], K = kindOf(r, { possessor }), p = personOf(r); if (K || p === "1" || p === "2") for (const x of w.possible) told.push({ at: at(w.s, w.k), being: x.being, K, v: x.belief }); }
  told.sort((a, b) => a.at - b.at); let i = 0;
  const hear = (x) => { const c = st.get(x.being) ?? { n: 0, doer: 0, obj: 0, own: 0, pl: 0, he: 0, I: 0, lean: {}, by: {} }; if (x.naming) { c.n++; for (const q of ["doer", "obj", "own", "pl"]) c[q] += x[q]; c.lean[x.lean] = (c.lean[x.lean] ?? 0) + 1; } else if (x.K) { c.he += x.v; c.by[x.K] = (c.by[x.K] ?? 0) + x.v; } else c.I += x.v; st.set(x.being, c); };
  for (const w of R.words) {
    const r = S[w.s][w.k], K = kindOf(r, { possessor }); for (; i < told.length && told[i].at < at(w.s, w.k); i++) hear(told[i]); if (!K) continue;
    const part = PART[base(r.deprel)], apart = new Set(); if (part && fe(r, "Reflex") !== "Yes") S[w.s].forEach((q, j) => { if (j !== w.k && q.head === r.head && (PART[base(q.deprel)] ?? part) !== part && nameAt.has(w.s + "." + j)) apart.add(nameAt.get(w.s + "." + j)); });
    const C = w.possible.filter((p) => st.get(p.being)?.n).slice(0, REACH), z = C.map((p) => (W ? Object.entries(marksOf(st.get(p.being), K, p.belief, apart.has(p.being))).reduce((a, [n, v]) => a + (W.get(n) ?? 0) * v, 0) : Math.log(p.belief + 1e-4))), z0 = !C.length ? 0 : W ? Object.entries(marksOf(UNNAMED, K, 1 / (C.length + 1), false)).reduce((a, [n, v]) => a + (W.get(n) ?? 0) * v, 0) : -Infinity, top = Math.max(...z, z0), e = z.map((v) => Math.exp(v - top)), e0 = Math.exp(z0 - top), all = e.reduce((a, v) => a + v, 0) + e0;
    const possible = C.map((p, j) => ({ being: p.being, belief: e[j] / all })).sort((a, b) => b.belief - a.belief); words.push({ s: w.s, k: w.k, kind: K, possible, unnamed: e0 / all, say: weights && possible[0]?.belief >= weights.line ? possible[0].being : null });
  }
  for (; i < told.length; i++) hear(told[i]);
  return { words, namings: R.namings, beings: new Map(R.beings.map((b) => [b.id, { name: b.name, named: b.named, told: b.told, goesBy: { ...(st.get(b.id)?.by ?? {}) } }])) };
}
let table; const OFF = { gap: "whom_off", detail: "no table for whom a pronoun is on (PANINI_WHOM=off)" };
export const whomTable = () => { const f = process.env.PANINI_WHOM; if (f === "off") return null; table ??= JSON.parse(readFileSync(f || new URL("../../../tables/whom.json", import.meta.url), "utf8")); return !nonCommercial() && String(table.noncommercial).toLowerCase() === "true" ? null : table; };   // a table that says it is non-commercial is not read in commercial mode (the-fold/mode.mjs): then whom a pronoun is on is the typed gap whom_off
/** whomOf(entry, text, { language }) -> { words: [{ word, at, kind, possible: [{ id, word, at, belief }], say: id | null, guess: true }], beings: [{ id, word, at, named, goesBy }] }: a read's own sentences, every being by the place of its first naming ("at:N", as in word-links.js).
 *  `say` null means: speak of them as "they". Nothing here is held as settled: each belief is for a higher layer to weigh and to reopen. `language` is two letters, for the verbs of saying it knows; without it none are used. */
// the kind of a noun the lessons never met, from the head of its own dictionary definition (scripts/whom/lean-by-definition.mjs makes the table); absent or "off", such a noun stays of unknown kind
let leanDef; const leanByDefinition = () => { if (leanDef !== undefined) return leanDef; const f = process.env.PANINI_LEAN_BY_DEFINITION; if (f === "off") return (leanDef = null); const u = f || new URL("../../../tables/lean-by-definition.json", import.meta.url); try { leanDef = existsSync(u) ? JSON.parse(readFileSync(u, "utf8")).lean ?? null : null; } catch { leanDef = null; } return leanDef; };
export function whomOf(entry, text, { language = null, table: T = whomTable() } = {}) {
  if (!T) return OFF; const { S, where, paragraphs } = sentencesOf(entry, text), L = T.lessons, lessons = { ...L, leanByDefinition: leanByDefinition(), clauses: { lesson: L.clauses.lesson, verbs: new Map(Object.entries(L.clauses.verbs[language] ?? {})) } };
  const R = whoIsMeant(S, { paragraphs, lessons, weights: T.weights }), first = new Map(); for (const n of R.namings) if (where[n.s][n.k] && !first.has(n.being)) first.set(n.being, { id: "at:" + where[n.s][n.k][0], word: S[n.s][n.k].form, at: where[n.s][n.k] });
  return { words: R.words.filter((w) => where[w.s][w.k]).map((w) => ({ word: S[w.s][w.k].form, at: where[w.s][w.k], kind: w.kind, unnamed: +(w.unnamed ?? 0).toFixed(4), possible: w.possible.filter((p) => first.has(p.being)).map((p) => ({ ...first.get(p.being), belief: +p.belief.toFixed(4) })), say: first.get(w.say)?.id ?? null, guess: true })), beings: [...first].map(([b, x]) => ({ ...x, named: R.beings.get(b)?.named ?? false, goesBy: Object.fromEntries(Object.entries(R.beings.get(b)?.goesBy ?? {}).map(([k, v]) => [k, +v.toFixed(3)])) })) };
}
export const CELLS = Object.freeze({ kindOf: "SIG·Figure", whoIsMeant: "CON·Figure", whomOf: "CON·Figure" });
