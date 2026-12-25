// word-sorts.js: A WORD'S SORT IS WEIGHED (owner, 2026-12-23: no hard slots). The tagger's own sum is one witness. The dictionary is another: what sorts it lists for the word, whichever way the word is
// written. The rest of the text is the third: how the same word was read in its other sentences. Each only leans; none forbids. The weights and what a dictionary sort makes likely are learned from trees
// (tables/word-sorts.json, scripts/build-word-sorts.mjs); a language the table lacks is read by the tagger alone, and that is a gap.
import { readFileSync } from "node:fs";
import { tagWithMargins, tagSaid } from "./ud-parser.js";

let table; export const sortTable = () => (table ??= JSON.parse(readFileSync(new URL("../../../tables/word-sorts.json", import.meta.url), "utf8")));
const low = (w) => String(w).toLowerCase(), isWord = (w) => /\p{L}/u.test(w);   // regex-ok: whether a token has a letter at all, not language
/** every casing a word is asked under; no casing decides anything */
export const casings = (w) => { const l = low(w); return [...new Set([l, l.slice(0, 1).toUpperCase() + l.slice(1), String(w)])]; };
const seenWords = new WeakMap();
/** the words the parser's own list holds -> in how many sorts it met each */
export const wordsSeen = (model) => { let s = seenWords.get(model.lexicon); if (!s) { s = new Map(); for (const k in model.lexicon.form) { const w = k.slice(0, k.lastIndexOf("|")); s.set(w, (s.get(w) ?? 0) + 1); } seenWords.set(model.lexicon, s); } return s; };
const softmax = (s, k) => { const m = Math.max(...s), e = s.map((v) => Math.exp((v - m) * k)), t = e.reduce((a, b) => a + b, 0); return e.map((v) => v / t); };

/** witnessesOf(model, sentences, { T, sortsOf }) -> (forms, own?) -> per word: null | [dictionary, the same if the word is new, elsewhere, the same if new, dictionary if the parser met the word in several sorts, elsewhere likewise], each a push per class of the tagger.
 *  sentences: arrays of forms, the whole text. T: this language's entry of the table. sortsOf(word) -> the dictionary's sorts, or null. A sentence is never its own witness. */
export function witnessesOf(model, sentences, { T, sortsOf, first = null }) {
  const CL = model.tagger.classes, prior = CL.map((c) => T.prior[c] ?? 1e-4), zero = CL.map(() => 0), seen = wordsSeen(model), pool = new Map(), memo = new Map(), one = (f) => tagWithMargins(model.tagger, f, model.lex, model.clusters), key = (f) => f.join("\u0001");
  const told = (w) => { if (memo.has(w)) return memo.get(w); const s = (sortsOf(w) ?? []).filter((x) => T.sorts[x]); const d = s.length ? CL.map((c, i) => Math.log((s.reduce((a, x) => a + (T.sorts[x][c] ?? 0), 0) / s.length + 1e-4) / prior[i])) : zero; memo.set(w, d); return d; };
  // the word elsewhere is worth the work only where trees that mark their texts gave it a weight
  if (T.weights[3] || T.weights[4] || T.weights[6]) sentences.forEach((f, a) => { const g = first?.[a] ?? one(f), at = key(f); f.forEach((w, i) => { if (!isWord(w)) return; const k = low(w), x = pool.get(k) ?? pool.set(k, { n: 0, sum: CL.map(() => 0), by: new Map() }).get(k), p = softmax(g.scores[i], T.weights[0]); const o = x.by.get(at) ?? x.by.set(at, { n: 0, sum: CL.map(() => 0) }).get(at); x.n++; o.n++; p.forEach((v, c) => { x.sum[c] += v; o.sum[c] += v; }); }); });
  return (forms) => { const at = key(forms); return forms.map((w) => {
    if (!isWord(w)) return null; const k = low(w), x = pool.get(k), o = x?.by.get(at), n = (x?.n ?? 0) - (o?.n ?? 0), d = told(k), met = seen.get(k) ?? 0, isNew = met ? 0 : 1, several = met > 1 ? 1 : 0;
    const e = n > 0 ? CL.map((_, i) => Math.log((x.sum[i] - (o?.sum[i] ?? 0) + prior[i]) / (n + 1) / prior[i])) : zero; return [d, d.map((v) => v * isNew), e, e.map((v) => v * isNew), d.map((v) => v * several), e.map((v) => v * several)];
  }); };
}
/** sortsReader(model, sentences, { stem, lexicon }) -> Promise<(forms) -> tags>, or { gap } where no table or no dictionary speaks for the language */
export async function sortsReader(model, sentences, { stem, lexicon, T = sortTable().languages[stem] }) {
  if (!T) return { gap: "no_word_sorts", stem, detail: `no table of word sorts for ${stem}: the tagger reads alone` }; if (!lexicon) return { gap: "word_sorts_no_dictionary", stem, detail: "read without the hyperlexicon" };
  const words = [...new Set(sentences.flat().filter(isWord).map(low))]; for (let i = 0; i < words.length; i += 500) await lexicon.want([...new Set(words.slice(i, i + 500).flatMap(casings))]);
  const W = witnessesOf(model, sentences, { T, sortsOf: sortsFrom(lexicon) }); const unmet = unmetPronouns(model, lexicon); const own = ownLemmas(lexicon, T); return (forms) => { const tags = weighedTags(model, forms, W(forms), T.weights).tags, at = unmetAt(forms, tags, unmet), out = tags.map((t, i) => (at.has(i) ? "PRON" : t)); out.unmet = at; out.ownLemma = new Set(forms.flatMap((w, i) => (own(w, out[i]) ? [i] : []))); return out; };
}
/** A PRONOUN THE TREES NEVER MET ("ze", "xe", "hir"): the dictionary gives the word an entry of its own as a pronoun. "I" and "you" are in every grammar's trees, so an unmet one is for someone else. */
export const unmetPronouns = (model, lexicon) => { const met = wordsSeen(model); return (w) => isWord(w) && !met.has(low(w)) && casings(w).some((c) => (lexicon.get(c) ?? []).some((e) => e.kind === "lemma" && (e.pos ?? []).includes("pron"))); };
/** where one stands in a sentence. Not after a determiner, an adjective or a number ("a tone"), which a pronoun does not take; and a word already heard as a determiner ("наш", our) is left as it was. */
export const unmetAt = (forms, tags, unmet) => new Set(forms.flatMap((w, i) => (tags[i] !== "DET" && !["DET", "ADJ", "NUM"].includes(tags[i - 1]) && unmet(w) ? [i] : [])));
/** its row says so: third person, no gender, number not known (else the parser guesses, and "xe" was read as "I") */
export const asSomeoneElse = (r) => { const own = /^(det|nmod|amod|compound)/.test(r.deprel); return { ...r, upos: "PRON", feats: "Person=3|" + (own ? "Poss=Yes|" : "") + "PronType=Prs", deprel: own ? "nmod:poss" : r.deprel, unmet: true }; };   // regex-ok: a relation's own label
/** A WORD THAT IS ITS OWN LEMMA: the dictionary enters it as a lemma of the sort it is read as here, and as no inflected form of that sort ("sing": a verb; not "passing", "saw" or "barks"). Which tree sort
 *  a dictionary sort stands for is the table's own count (the likeliest one), never a typed map. feature-place.js then reads its features as a lemma's, not by the ending it happens to share. */
export const ownLemmas = (lexicon, T) => { const likeliest = new Map(Object.entries(T.sorts).map(([s, c]) => [s, Object.keys(c).reduce((a, b) => (c[b] > c[a] ? b : a))])), is = (e, tag) => (e.pos ?? []).some((p) => likeliest.get(p) === tag);
  return (w, tag) => { if (!isWord(w)) return false; const es = casings(w).flatMap((c) => lexicon.get(c) ?? []); return es.some((e) => e.kind === "lemma" && is(e, tag)) && !es.some((e) => e.kind !== "lemma" && is(e, tag)); }; };
/** the tags of one sentence, its witnesses weighed in */
export function weighedTags(model, forms, W, weights) {
  const lean = (i) => { const x = W[i]; return x ? model.tagger.classes.map((_, c) => x.reduce((t, v, j) => t + (weights[j + 1] ?? 0) * v[c], 0) / weights[0]) : null; };
  return tagSaid(model, forms, lean);   // the witnesses weighed in, and the sentence's own: a said thing has a predicate (ud-parser.js)
}
/** the dictionary's sorts of a word, off a lexicon organ already asked (want) */
export const sortsFrom = (lexicon) => (w) => { const s = new Set(); for (const c of casings(w)) for (const e of lexicon.get(c) ?? []) for (const p of e.pos ?? []) s.add(p); return s.size ? [...s] : null; };

// WHERE EACH STANDS IN THE CUBE (operator·grain, kernel/cube.js). Declared, never derived.
export const CELLS = Object.freeze({ sortTable: "INS·Ground", casings: "SEG·Ground", wordsSeen: "SIG·Ground", witnessesOf: "SIG·Ground", sortsReader: "EVA·Ground", weighedTags: "EVA·Ground", ownLemmas: "SIG·Ground", sortsFrom: "SIG·Ground", unmetPronouns: "SIG·Ground", unmetAt: "SIG·Ground", asSomeoneElse: "DEF·Ground" });
