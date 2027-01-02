// word-sorts.js: A WORD'S SORT IS WEIGHED (owner, 2026-12-23: no hard slots). The tagger's own sum is one witness. The dictionary is another: what sorts it lists for the word, whichever way the word is
// written. The rest of the text is the third: how the same word was read in its other sentences. Each only leans; none forbids. The weights and what a dictionary sort makes likely are learned from trees
// (tables/word-sorts.json, scripts/build-word-sorts.mjs). A language with no entry of its own is weighed with the one entry learned across every joined language (`shared`, 2026-12-25): the dictionary
// names its sorts alike in every language, and a tree sort is the same sort in every treebank. Its weights are in the tagger's own units (first weight 1), for the taggers' sums are not on one scale.
// Only a table with no shared entry leaves the tagger alone, and that is a gap.
import { readFileSync } from "node:fs";
import { tagWithMargins, tagSaid } from "./ud-parser.js";
import { lemmaAndFeats } from "./english-parser.js";

let table; export const sortTable = () => (table ??= JSON.parse(readFileSync(new URL("../../../tables/word-sorts.json", import.meta.url), "utf8")));
/** entryFor(stem): the entry a language is weighed with: its own, else the shared one. No language is named: whether it has its own is the table's to say. */
export const entryFor = (stem) => { const t = sortTable(); return t.languages[stem] ?? t.shared; };
const low = (w) => String(w).toLowerCase(), isWord = (w) => /\p{L}/u.test(w);   // regex-ok: whether a token has a letter at all, not language
/** every casing a word is asked under; no casing decides anything */
export const casings = (w) => { const l = low(w); return [...new Set([l, l.slice(0, 1).toUpperCase() + l.slice(1), String(w)])]; };
const seenWords = new WeakMap();
/** the words the parser's own list holds -> in how many sorts it met each */
export const wordsSeen = (model) => { let s = seenWords.get(model.lexicon); if (!s) { s = new Map(); for (const k in model.lexicon.form) { const w = k.slice(0, k.lastIndexOf("|")); s.set(w, (s.get(w) ?? 0) + 1); } seenWords.set(model.lexicon, s); } return s; };
const softmax = (s, k) => { const m = Math.max(...s), e = s.map((v) => Math.exp((v - m) * k)), t = e.reduce((a, b) => a + b, 0); return e.map((v) => v / t); };

/** the tagger's own reading of one sentence, nothing weighed in: what a sentence brings as a witness for the others */
export const tagAlone = (model, forms) => tagWithMargins(model.tagger, forms, model.lex, model.clusters);
/** witnessesOf(model, sentences, { T, sortsOf }) -> (forms, own?) -> per word: null | [dictionary, the same if the word is new, elsewhere, the same if new, dictionary if the parser met the word in several sorts, elsewhere likewise], each a push per class of the tagger.
 *  sentences: arrays of forms, the whole text (or the passage a sentence is read in). T: this language's entry of the table. sortsOf(word) -> the dictionary's sorts, or null. A sentence is never its own witness.
 *  tagOf(forms): a caller's own keeping of tagAlone's answers, for one who reads many passages that share sentences; it must give what tagAlone gives. */
export function witnessesOf(model, sentences, { T, sortsOf, first = null, tagOf = null }) {
  const CL = model.tagger.classes, prior = CL.map((c) => T.prior[c] ?? 1e-4), zero = CL.map(() => 0), seen = wordsSeen(model), pool = new Map(), memo = new Map(), one = tagOf ?? ((f) => tagAlone(model, f)), key = (f) => f.join("\u0001");
  const told = (w) => { if (memo.has(w)) return memo.get(w); const s = (sortsOf(w) ?? []).filter((x) => T.sorts[x]); const d = s.length ? CL.map((c, i) => Math.log((s.reduce((a, x) => a + (T.sorts[x][c] ?? 0), 0) / s.length + 1e-4) / prior[i])) : zero; memo.set(w, d); return d; };
  // the word elsewhere is worth the work only where trees that mark their texts gave it a weight
  if (T.weights[3] || T.weights[4] || T.weights[6]) sentences.forEach((f, a) => { const g = first?.[a] ?? one(f), at = key(f); f.forEach((w, i) => { if (!isWord(w)) return; const k = low(w), x = pool.get(k) ?? pool.set(k, { n: 0, sum: CL.map(() => 0), by: new Map() }).get(k), p = softmax(g.scores[i], T.weights[0]); const o = x.by.get(at) ?? x.by.set(at, { n: 0, sum: CL.map(() => 0) }).get(at); x.n++; o.n++; p.forEach((v, c) => { x.sum[c] += v; o.sum[c] += v; }); }); });
  return (forms) => { const at = key(forms); return forms.map((w) => {
    if (!isWord(w)) return null; const k = low(w), x = pool.get(k), o = x?.by.get(at), n = (x?.n ?? 0) - (o?.n ?? 0), d = told(k), met = seen.get(k) ?? 0, isNew = met ? 0 : 1, several = met > 1 ? 1 : 0;
    const e = n > 0 ? CL.map((_, i) => Math.log((x.sum[i] - (o?.sum[i] ?? 0) + prior[i]) / (n + 1) / prior[i])) : zero; return [d, d.map((v) => v * isNew), e, e.map((v) => v * isNew), d.map((v) => v * several), e.map((v) => v * several)];
  }); };
}
// THE DICTIONARY'S READING BEFORE THE PARSER'S GUESS (2026-12-24). A form the dictionary enters as a form of another word ("art" of "be", "hath" of "have", "dey" of "they", "wuz" of "was") was read by its
// letters: "Thou art a villain." had "art" a noun or a verb of its own, and no sentence like "You are a villain." came of it. Such a word is read as the word it is a form of, which the trees know.
//   A word the trees never met: the place decides which. The tagger's own sums at the word (it knows nothing of the word, so they are the place's and the ending's) are read off for the sorts each
//   candidate has in the trees, and for the sorts of the word's own entry if it has one ("the dey of Algiers" is a noun and stays); the best stands.
//   A word the trees did meet ("art", a noun): only when the sentence was left with no predicate, and only as a word that can be one. "The art of war." is not asked.
// The row keeps the word as written; it takes the other word's lemma and says so (`formOf`, `readAs`). An old or dialect form is never an error and never rewritten. A contraction is not tried (it is two
// words: the tokenizer's to cut, and a typed gap until it does).
const treeSorts = new WeakMap();
/** every form the trees met -> the sorts they read it in */
const sortsInTrees = (model) => { let m = treeSorts.get(model.lexicon); if (!m) { m = new Map(); for (const k in model.lexicon.form) { const at = k.lastIndexOf("|"), w = k.slice(0, at); (m.get(w) ?? m.set(w, new Set()).get(w)).add(k.slice(at + 1)); } treeSorts.set(model.lexicon, m); } return m; };
/** formsOfOthers(model, lexicon, T, CL) -> (word) -> [{ of, may, all, sorts }]: each word the dictionary enters it as a form of.
 *  may: the sorts the entry's own kind may be (the table's reading of "verb", "pron"...; a helper is a verb). all: those of them the trees read the other word in. sorts: those of `all` the trees never
 *  read this word in. A word the trees never met has `all` and `sorts` empty: it can give its lemma and nothing more. */
export function formsOfOthers(model, lexicon, T, CL) {
  const met = sortsInTrees(model), memo = new Map();
  return (w) => { const k = low(w); if (memo.has(k)) return memo.get(k); const out = new Map(), mine = met.get(k);
    for (const c of casings(k)) for (const e of lexicon.get(c) ?? []) { if (e.kind !== "form-of" || (e.pos ?? []).includes("contraction")) continue; const may = new Set(); for (const p of e.pos ?? []) { const d = T.sorts[p]; if (!d) continue; const most = Math.max(0, ...CL.map((u) => d[u] ?? 0)); for (const u of CL) if ((d[u] ?? 0) * 10 >= most && most > 0) may.add(u); }   // a kind's sorts: those at least a tenth as common as its commonest
      if (may.has("VERB")) may.add("AUX");
      for (const x of e.senses ?? []) { const L = low(x.of ?? ""); if (!L || L === k) continue; const o = out.get(L) ?? out.set(L, new Set()).get(L); for (const u of may) o.add(u); } }
    const list = [...out].map(([of, may]) => { const all = [...may].filter((u) => met.get(of)?.has(u)); return { of, may: [...may], all, sorts: all.filter((u) => !mine?.has(u)) }; }); memo.set(k, list); return list; };
}
/** the sorts a word's own entry in the dictionary makes likeliest, by the table (what "noun" or "verb" most often is in the trees) */
const ownSorts = (lexicon, T, CL) => (w) => { const out = new Set(); for (const c of (w === low(w) ? [w] : casings(w))) for (const e of lexicon.get(c) ?? []) if (e.kind === "lemma") for (const p of e.pos ?? []) { const d = T.sorts[p]; if (!d) return null; out.add(CL.reduce((a, b) => ((d[b] ?? 0) > (d[a] ?? 0) ? b : a))); } return [...out]; };   // null: an entry of a kind the table cannot place, so nothing can be said against the word
const sureness = (r, k) => r.scores.reduce((a, s) => { let m = -Infinity; for (const v of s) if (v > m) m = v; let z = 0; for (const v of s) z += Math.exp((v - m) * k); return a - Math.log(z); }, 0);
/** the dictionary holds the word as a verb's own entry and not as a form of another verb: it is a base form, whatever its ending looks like ("sing", "bring", "need") */
export const baseVerb = (lexicon) => (w) => { let own = false; for (const c of casings(w)) for (const e of lexicon.get(c) ?? []) { if (!(e.pos ?? []).includes("verb")) continue; if (e.kind === "lemma") own = true; else if (e.kind === "form-of") return false; } return own; };
// the words of some sentences as the dictionary is asked for them, and the asking: in every casing, 500 words an ask
const wordsIn = (sentences) => [...new Set(sentences.flat().filter(isWord).map(low))], wantAll = async (lexicon, list) => { for (let i = 0; i < list.length; i += 500) await lexicon.want([...new Set(list.slice(i, i + 500).flatMap(casings))]); };
/** askForSorts(model, sentences, { stem, lexicon }): everything sortsReader asks of the dictionary for these sentences (their words, then what each may stand for), asked now. It reads nothing and decides
 *  nothing. One who reads sentence by sentence asks for the stretch ahead at once; sortsReader then finds its answers held and does not go to the dictionary sentence by sentence (measured 2026-12-25 on 600
 *  sentences: 357 asks of about 6 words each, one for nearly every sentence). */
export async function askForSorts(model, sentences, { stem, lexicon, T = entryFor(stem) }) {
  if (!T || !lexicon) return; const words = wordsIn(sentences); await wantAll(lexicon, words);
  const others = formsOfOthers(model, lexicon, T, model.tagger.classes); await wantAll(lexicon, [...new Set(words.flatMap((w) => others(w).map((x) => x.of)))]);
  // a tying word with the word after it, as written: whether the two are held together as a name (mendRows)
  const tied = [...new Set(sentences.flatMap((f) => f.flatMap((w, i) => (isWord(w) && `${low(w)}|ADP` in model.lexicon.form && f[i + 1] && isWord(f[i + 1]) ? [`${w} ${f[i + 1]}`] : []))))]; if (tied.length) await wantAll(lexicon, tied);
}
/** sortsReader(model, sentences, { stem, lexicon }) -> Promise<(forms) -> tags>, or { gap } where no table or no dictionary speaks for the language. The dictionary is asked (askForSorts), then the words are weighed (sortsNow). */
export async function sortsReader(model, sentences, { stem, lexicon, T = entryFor(stem), tagOf = null }) { await askForSorts(model, sentences, { stem, lexicon, T }); return sortsNow(model, sentences, { stem, lexicon, T, tagOf }); }
/** sortsNow(model, sentences, { stem, lexicon }) -> (forms) -> tags, or { gap }: the weighing itself, for one who has ALREADY asked the dictionary for these sentences (askForSorts over them, or over a stretch that
 *  holds them). Nothing is asked here; what the dictionary was not asked for it is taken not to hold. */
export function sortsNow(model, sentences, { stem, lexicon, T = entryFor(stem), tagOf = null }) {
  if (!T) return { gap: "no_word_sorts", stem, detail: `no table of word sorts for ${stem}: the tagger reads alone` }; if (!lexicon) return { gap: "word_sorts_no_dictionary", stem, detail: "read without the hyperlexicon" };
  const W = witnessesOf(model, sentences, { T, sortsOf: sortsFrom(lexicon), tagOf }); const unmet = unmetPronouns(model, lexicon); const ownLemma = ownLemmas(lexicon, T);
  // what each word may stand for: those words were asked of the dictionary too (askForSorts), so they are weighed as any word is
  const CL = model.tagger.classes, others = formsOfOthers(model, lexicon, T, CL);
  const base = baseVerb(lexicon), met = sortsInTrees(model), own = ownSorts(lexicon, T, CL), verbal = (u) => u === "VERB" || u === "AUX", best = (sums, sorts) => Math.max(-Infinity, ...sorts.map((u) => sums[CL.indexOf(u)] ?? -Infinity));
  const push = (T.weights[1] ?? 0) / T.weights[0], scale = model.predicate?.scale ?? 1;
  // the one word the dictionary says this is a form of in this sort, followed to a word that is no form itself ("consolidadas" of "consolidado", of "consolidar"); null where it names several, or a word it does not hold
  const baseOf = (w, g, been = new Set([low(w)])) => { const of = others(w).filter((x) => x.may.includes(g)); if (of.length !== 1 || been.has(of[0].of) || !casings(of[0].of).some((c) => lexicon.get(c)?.length)) return null; const on = of[0].of; if (!others(on).some((x) => x.may.includes(g))) return on; been.add(on); return baseOf(on, g, been); };
  // A SENTENCE THAT OPENS WITH ITS DOING ("Hjälp mig ...", "Help mij ...", 2026-12-30): its first word, read as a noun, a name or a cry, that the dictionary holds as a verb too, with a pronoun straight after, is the doing.
  // Trees hold few orders, so the tagger takes such a word for a noun. Counted in the trees' own marks of five languages, such a word before a pronoun was a doing 80 times and not 17.
  const kinds = new Map(Object.entries(T.sorts).map(([k, c]) => [k, Object.keys(c).reduce((a, b) => (c[b] > c[a] ? b : a))])), sortsIn = sortsFrom(lexicon), may = (w) => new Set((sortsIn(low(w)) ?? []).map((k) => kinds.get(k)).filter(Boolean)), THING = ["NOUN", "PROPN", "INTJ"];
  const opens = (forms, tags, as) => { const i = forms.findIndex(isWord); if (i < 0 || as.has(i) || !THING.includes(tags[i]) || tags[i + 1] !== "PRON") return tags; const k = may(forms[i]); return k.has("VERB") && THING.some((x) => k.has(x)) ? tags.map((t, j) => (j === i ? "VERB" : t)) : tags; };
  // A SENTENCE THAT OPENS WITH THE ONE WHO DID IT, NAMED ("Clara trabajó ...", "Oscar dançou ...", "Lucas bailó ...", 2027-01-01). A name that is also a common word ("clara", clear; "lucas", of "luca"; "oscar", by its ending a
  // doing) was read as that word, and nobody was then said to have done anything. How it stands decides, with what the dictionary allows; no capital is looked at. The first word, with the sentence's finite doing straight
  // after it (or a helper and its verb), that the dictionary holds as a name in some casing, is the name where the sort it was given cannot stand there: a sort the dictionary does not know the word in; a describing word,
  // which alone does nothing; a thing whose number is not its verb's. And a word met nowhere, by the trees or the dictionary ("Irma esperou ..." in Portuguese), in a language whose trees write articles: a thing would have one, unless its own ending says which or how many ("Kibbutzbarnen"). Only a word read as a thing, a doing, a describing word or nothing known is reopened: a word that holds the sentence together ("Pero ...") never. On 250 dev sentences each of seven languages (2027-01-01) the first draft made three Swedish things and "Pero" names; mended so. TYPED GAPS: a headline in capitals ("NUEVA DERROTA ..."); a name that is also a thing of the verb's own number ("Rose sang") is left as it was read; only the first word is looked at; a describing
  // word put before its verb for weight ("Cansada llegó ...") that is also a name would be taken for the name. Not counted on trees.
  const marksOf = (w, g) => `|${lemmaAndFeats(model.lexicon, w, g).feats ?? ""}|`, numberOf = (w, g) => { const f = marksOf(w, g); return f.includes("|Number=Plur|") ? "Plur" : f.includes("|Number=Sing|") ? "Sing" : null; }, finite = (w, g) => verbal(g) && marksOf(w, g).includes("|VerbForm=Fin|");
  // A SAYING LEFT WITH NO DOING, THAT OPENS WITH A WORD THE TREES MET AS ONE ("Zong Rosa na Stefan?" with "Zong" read as a name, "Väntade Greta efter Tobias?" with "Väntade" a describing word; 2027-01-01). Trees hold few questions that
  // open with their doing, so the tagger takes the first word for something else and nothing is said of anyone. Where no word of the saying is read as a doing or a helper, its first word is a doing if the trees met that very shape as
  // one and the dictionary holds it as one, and something that can do it stands straight after. At least three words, one of them after the doer no name: "Rose Mary Smith?" is a name. DECLARED, not counted on trees.
  const DOER = ["PROPN", "PRON", "NOUN", "DET"], doingFirst = (forms, tags, as) => { const i = forms.findIndex(isWord); if (i < 0 || as.has(i) || tags.some(verbal) || forms.filter(isWord).length < 3 || !DOER.includes(tags[i + 1]) || !tags.some((t, j) => j > i + 1 && isWord(forms[j]) && t !== "PROPN")) return tags;
    const mine = met.get(low(forms[i])); return mine?.has("VERB") && may(forms[i]).has("VERB") ? tags.map((t, j) => (j === i ? "VERB" : t)) : tags; };   // the dictionary holds it as a doing too: on dev sentences "Viel Ärger und viel Stress ..." was made a doing by one stray count of the trees
  // A WORD THAT TIES, STRAIGHT BEFORE A NAME, TIES IT ("Lena a cuisiné avant Vera.", 2027-01-01). "avant" is also a word that stands alone ("il est venu avant"); read so here, Vera became what was cooked, no order was marked, and a wrong
  // answer was reasoned from the other telling alone. A word read as standing alone (ADV), which the trees also met as a tie (ADP), with a name straight after it, is the tie. DECLARED; counted on dev sentences before it landed.
  const tiesName = (forms, tags, as) => (tags.some((t, i) => t === "ADV" && tags[i + 1] === "PROPN" && !as.has(i) && met.get(low(forms[i]))?.has("ADP")) ? tags.map((t, i) => (t === "ADV" && tags[i + 1] === "PROPN" && !as.has(i) && met.get(low(forms[i]))?.has("ADP") ? "ADP" : t)) : tags);
  let arts = null; const articles = () => (arts ??= Object.values(model.lexicon.form).some((v) => `|${String(v).split("\t")[1] ?? ""}|`.includes("|PronType=Art|")));
  // A WORD KNOWN ONLY AS A NAME IS ONE ("Eva zpívala ...", 2027-01-01, read as a noun, and so nobody sang): the trees met it as a name and nothing else, and the dictionary enters it as a name and nothing else. Wherever it stands, and whatever follows.
  const onlyNames = (forms, tags, as) => { const is = (w, i) => isWord(w) && ["NOUN", "ADJ", "VERB", "X"].includes(tags[i]) && !as.has(i) && met.get(low(w))?.size === 1 && met.get(low(w)).has("PROPN") && (() => { const k = may(w); return k.size === 1 && k.has("PROPN"); })(); return forms.some(is) ? tags.map((t, i) => (is(forms[i], i) ? "PROPN" : t)) : tags; };
  // A SMALL WORD IS ONE OF A FEW, AND ALL OF THEM ARE KNOWN ("Is helium a gas?", "Is tennis a sport?", "Is Peru a country?", 2027-01-01: each read as a pronoun, for that is what the trees have after such an opening, and nothing was then
  // asked about). A word given a sort that holds a sentence together, that the trees never met so and the dictionary, which has the word, does not know so either, by its own entry or as a form of another, is the likeliest of the sorts they do know it in.
  const SMALL = ["PRON", "DET", "ADP", "AUX", "CCONJ", "SCONJ", "PART"], notSmall = (forms, tags, sums, as) => { const to = (w, i) => { if (!SMALL.includes(tags[i]) || as.has(i) || !isWord(w)) return null; const k = may(w), m = met.get(low(w)), all = new Set([...k, ...(m ?? [])]); if (!k.size || SMALL.some((u) => all.has(u)) || others(w).some((x) => x.may.some((u) => SMALL.includes(u)))) return null; return [...all].reduce((a, b) => (best(sums[i], [b]) > best(sums[i], [a]) ? b : a)); }; const T = forms.map(to); return !T.some(Boolean) ? tags : tags.map((t, i) => T[i] ?? t); };
  const namedFirst = (forms, tags, as) => { const i = forms.findIndex(isWord), g = tags[i]; if (i < 0 || as.has(i) || !["NOUN", "ADJ", "VERB", "X"].includes(g) || !finite(forms[i + 1], tags[i + 1]) || (tags[i + 1] === "AUX" && !verbal(tags[i + 2]))) return tags;
    const k = may(forms[i]); if (!k.size && !met.has(low(forms[i])) && articles() && !["|Definite=Def|", "|Number=Plur|"].some((x) => marksOf(forms[i], g).includes(x))) return tags.map((t, j) => (j === i ? "PROPN" : t));   // met nowhere, and nothing on it that says which
    if (!k.has("PROPN")) return tags; const n = g === "NOUN" ? numberOf(forms[i], g) : null, v = n ? numberOf(forms[i + 1], tags[i + 1]) : null;
    return !k.has(g) || g === "ADJ" || (verbal(g) && tags[i + 1] === "VERB") || (n && v && n !== v) ? tags.map((t, j) => (j === i ? "PROPN" : t)) : tags; };   // two doings do not stand side by side with nothing between ("Rosa sjöng ...": "rosa", to praise)
  // A WORD READ AS A NAME ("Mina closed the door.", 2027-01-01) is another word's form only where the dictionary enters it so AS A NAME ("Smiths" of "Smith", Czech "Prahy" of "Praha"). "mina" the noun is a spelling of
  // "myna", and the one called Mina was filed under the bird. A name with an entry of its own keeps its own form. TYPED GAP: the dictionary does not say which forms are spellings and which are endings, so "Dmitri" is still given "Dmitry".
  const isName = (e) => (e.pos ?? []).some((p) => kinds.get(p) === "PROPN"), nameForms = (w) => { const E = [...new Set(casings(w))].flatMap((c) => lexicon.get(c) ?? []).filter(isName); return E.some((e) => e.kind === "lemma") ? [] : [...new Set(E.filter((e) => e.kind === "form-of").flatMap((e) => (e.senses ?? []).map((x) => low(x.of ?? ""))))]; };
  const lemmaFits = (w, g, of) => g !== "PROPN" || nameForms(w).includes(of) || nameForms(w).some((x) => baseOf(x, g) === of);
  return (forms) => {
    let now = forms, first = weighedTags(model, now, W(now), T.weights); const as = new Map(), noPredicate = !!first.predicate || !first.tags.some(verbal), ties = [], trials = [], lemmaOnly = new Map();
    // A word is asked when the sort it was given here is one neither the trees nor its own entry in the dictionary read it in (a word met nowhere is one such).
    forms.forEach((w, i) => { if (!isWord(w)) return; const all = others(w); if (!all.length) return; const mine = met.get(low(w)), o = own(i === 0 ? low(w) : w); if (!o) return; const O = [...o, ...(mine ?? [])], g = first.tags[i], sums = first.sums[i];
      // TRIED AND LEFT OUT (2027-01-01): where the word has an entry of its own in this sort and is also a form of one word the trees know as a lemma ("sang": of "sing", and a slang doing of its own), taking the trees' word as the
      // lemma. On 2,000 dev sentences of eight languages it changed eight lemmas and six were wrong ("garrafão" to "garrafa", "Rate" to "Rat", "faszinierend" to "faszinieren"). So "sang" keeps its own lemma: a typed gap.
      // A FORM OF A NAME IS AS GOOD AS A NAME'S OWN ENTRY ("Mona tańczyła przed Markiem", 2027-01-01). Read as a name, and entered by the dictionary as a name or as the form of one, it is that name. Its noun spelling ("markiem", of a plant)
      // was merged with it in small letters, the word was read again as the noun, and the one who danced second was a brand. As with a word's own entry (ownSorts), one written small is not asked about as a name.
      if (g === "PROPN" && !O.includes(g)) { const E = (w === low(w) && i > 0 ? [w] : casings(w)).flatMap((c) => lexicon.get(c) ?? []).filter(isName); if (E.length) { const of = E.some((e) => e.kind === "lemma") ? [] : nameForms(w); if (of.length === 1 && of[0] && of[0] !== low(w) && !of[0].includes(" ")) /* a short name of a longer one ("Евросоюз") is no ending */ lemmaOnly.set(i, of[0]); return; } }
      // and where it lists the form under the noun alone, but holds the word it is a form of as a name as well ("Lumin" of "lumi", snow; "Lumi" is a name too). Typed gap: a name the dictionary does not hold, spelt as a form of another ("Lucia", given "lucio")
      if (g === "PROPN" && !O.includes(g) && !(w === low(w) && i > 0) && !mine && all.length === 1 && casings(all[0].of).some((c) => (lexicon.get(c) ?? []).some((e) => e.kind === "lemma" && isName(e)))) { lemmaOnly.set(i, all[0].of); return; }
      if (O.includes(g)) { if (noPredicate && !verbal(g)) { const v = all.map((x) => ({ of: x.of, sorts: x.all.filter(verbal) })).filter((x) => x.sorts.length); if (v.length) trials.push([i, v]); } return; }
      // The sort given is one the dictionary knows the word in as another's form. If the reader's own rule already reaches that word ("conducts" of "conduct"), nothing is done. If the rule took an ending off
      // and reached another lemma ("asses", "provoking"), the word is parsed as written, for its ending says its number or time, and only the lemma is corrected. If the rule saw no ending at all ("hath",
      // "wuz", "dat"), the word is read as the other word, where the trees know that word.
      const here = all.filter((x) => x.may.includes(g) && met.has(x.of));   // only a word the trees know vouches for the sort given ("hath" a noun, of an unmet "hauth", does not)
      if (here.length) { const mineLemma = low(lemmaAndFeats(model.lexicon, w, g).lemma ?? ""); if (here.some((x) => x.of === mineLemma)) return; const known = here.filter((x) => x.all.length).map((x) => ({ ...x, sorts: x.all }));
        if (mineLemma === low(w) && known.length) { as.set(i, known[0]); if (known.length > 1) ties.push([i, known]); } else if (here.length === 1 && lemmaFits(w, g, here[0].of)) lemmaOnly.set(i, here[0].of); return; }
      // None of the words it may be a form of was ever met in the trees, so none can vouch for a sort; but the sort is given already, and the lemma the rule makes for a word it never met is a guess ("folterten" of
      // "folteren", where the dictionary says "foltern"). Where the dictionary holds it as a form of one word only of that sort, that word is the lemma; the sentence is parsed as it was.
      if (!mine && !all.some((x) => met.has(x.of))) { const of = baseOf(w, g); if (of && lemmaFits(w, g, of)) lemmaOnly.set(i, of); return; }
      // The sort given is one the dictionary does not know the word in at all ("hath" a noun): the sums at the word choose among what it does know, its own sorts beside the others'. On a tie the word is itself.
      const top = best(sums, O); let cands = all.filter((x) => x.sorts.length && best(sums, x.sorts) > top); if (!cands.length) return; const m = Math.max(...cands.map((x) => best(sums, x.sorts))); cands = cands.filter((x) => best(sums, x.sorts) === m);
      as.set(i, cands[0]); if (cands.length > 1) ties.push([i, cands]); });
    const read = () => { now = forms.map((w, i) => as.get(i)?.of ?? w); return weighedTags(model, now, W(now), T.weights, (i) => (as.has(i) ? CL.map((u) => (as.get(i).sorts.includes(u) ? push : 0)) : null)); };
    if (as.size || trials.length) { if (as.size) first = read();
      // several words it may be a form of ("dey": they, their, there): each is read in its place and the one the sentence is surest with stands
      for (const [i, cands] of ties) { let bestAt = sureness(first, scale), keep = cands[0]; for (const x of cands.slice(1)) { as.set(i, x); const r = read(), v = sureness(r, scale); if (v > bestAt) { bestAt = v; keep = x; } } as.set(i, keep); first = read(); }
      // no predicate, and a word given a sort it is known in may be a verb's form ("Thou art my friend."): it is read so, and kept only if the whole sentence is the surer for it ("The art of war." is not)
      for (const [i, cands] of trials) { let bestAt = sureness(first, scale), keep = null; for (const x of cands) { as.set(i, x); const r = read(), v = sureness(r, scale); if (v > bestAt && r.tags.some(verbal)) { bestAt = v; keep = x; } } if (keep) as.set(i, keep); else as.delete(i); first = as.size ? read() : weighedTags(model, (now = forms), W(forms), T.weights); } }
    const tags = tiesName(forms, namedFirst(forms, doingFirst(forms, opens(forms, onlyNames(forms, notSmall(forms, first.tags, first.sums, as), as), as), as), as), as), at = unmetAt(now, tags, unmet), out = tags.map((t, i) => (at.has(i) ? "PRON" : t)); out.unmet = at; if (as.size) { out.readAs = new Map([...as].map(([i, x]) => [i, x.of])); out.forms = now; } if (lemmaOnly.size) out.lemmaOf = lemmaOnly;
    out.base = new Set(forms.flatMap((w, i) => (tags[i] === "VERB" && !as.has(i) && !(`${low(w)}|VERB` in model.lexicon.form) && base(w) ? [i] : [])));
    out.ownLemma = new Set(forms.flatMap((w, i) => (!as.has(i) && ownLemma(w, out[i]) ? [i] : [])));   // main's own-lemma reading (feature-place.js) beside the base form above; a word read as another word is not its own lemma
    // what the dictionary lets each word be (the likeliest tree class of each of its sorts, the table's own count): a later rereading (ud-parser.js subjectByRole) tries no other
    const likely = new Map(Object.entries(T.sorts).map(([k, c]) => [k, Object.keys(c).reduce((a, b) => (c[b] > c[a] ? b : a))])), sortsOf = sortsFrom(lexicon);
    const nameHeld = (x) => casings(x).some((c) => (lexicon.get(c) ?? []).some((e) => (e.pos ?? []).includes("name"))); out.heldName = (phrase, after) => nameHeld(phrase) || !nameHeld(after);   // the dictionary holds the two as a name, or does not hold what follows the tie as a name in its own right ("Zoom", "Balkom")
    out.met = (i) => met.has(low(forms[i]));
    out.may = (i) => { const k = (sortsOf(low(forms[i])) ?? []).map((x) => likely.get(x)).filter(Boolean); return k.length ? new Set(k) : null; };
    return out;
  };
}
// TWO READINGS OF A SENTENCE THAT OPENS WITH ITS DOING, MENDED ON THE ROWS (2027-01-01). Trees hold few questions, so "Sliep Emil voor Paul?" was read with "Emil voor Paul" one name, and "Väntade Lucas före Helena?"
// with Lucas the one waited for; neither could then be reasoned from.
//   A TIE IS NO PART OF A NAME there, unless the dictionary holds the two as a name ("de Gaulle": asked as written) or does not hold what follows as a name in its own right ("op Zoom", "van Balkom"). Only on the one named
//   straight under a doing that opens the sentence: on Dutch dev sentences a first draft without these bounds undid "Bergen op Zoom" and two "van" names, and the trees' own counts do not tell ("op" is met in a name once in 1,661). A tying word hung on a name as a part of it, with the name after it hung there too:
//   the tie is that name's, and the name hangs by it on the doing where the doing stands before them both (else on the first name).
//   A DOING IN THE PAST IS NO ORDER: the sentence's first word, a finite doing in the past with nobody said to do it, and a name straight after it read as what it was done to: that name did it.
// DECLARED, not counted on trees: both rules; where the tied name hangs. TYPED GAPS: a doing not in the past ("Slaapt Emil?") is left as read, for an order looks the same; a sentence read by several grammars is not mended.
/** mendRows(rows, heldName) -> the rows, mended where either holds (new rows; untouched rows are the same objects). heldName(phrase, after) -> whether the tie stays in the name; without it only the second is looked at. */
export function mendRows(rows, heldName = null) {
  const rel = (r) => String(r.deprel ?? "").split(":")[0], at = new Map(rows.map((r, i) => [r.id, i])), out = [...rows], get = (id) => out[at.get(id)], set = (id, x) => { out[at.get(id)] = { ...get(id), ...x }; }; let changed = false;
  const opens = rows.find((r) => r.upos !== "PUNCT" && r.upos === "VERB" && r.id === rows.find((x) => x.upos !== "PUNCT")?.id) ?? null;   // the doing, where it is the sentence's first word
  if (heldName) for (const r0 of rows) { const r = get(r0.id), h = get(r.head), y = get(r.id + 1); if (r.upos !== "ADP" || rel(r) !== "flat" || h?.upos !== "PROPN" || y?.upos !== "PROPN" || y.head !== h.id || rel(y) !== "flat" || get(h.head)?.id !== opens?.id || heldName(`${r.form} ${y.form}`, y.form)) continue;
    const v = get(h.head), before = v?.upos === "VERB" && v.id < h.id; set(r.id, { head: y.id, deprel: "case" }); set(y.id, before ? { head: v.id, deprel: "obl" } : { head: h.id, deprel: "nmod" }); changed = true; }
  const first = out.find((r) => r.upos !== "PUNCT"), f = `|${first?.feats ?? ""}|`;
  if (first?.head === 0 && first.upos === "VERB" && f.includes("|Tense=Past|") && f.includes("|VerbForm=Fin|") && !out.some((r) => r.head === first.id && ["nsubj", "csubj", "expl"].includes(rel(r)))) { const y = get(first.id + 1);
    if (y?.upos === "PROPN" && y.head === first.id && ["obj", "iobj"].includes(rel(y))) { set(y.id, { deprel: "nsubj" }); changed = true; } }
  return changed ? out : rows;
}
/** firstWord(rows) -> null, or { word, doing, as, doer }: the sentence opens with one word, hung on the doing straight after it (finite, or after its helper, or a past form standing alone at the root: "Ilka marched."). as: "described" (ADJ, ADV), or "named" (a name that does it); doer: whether anybody is said to do it */
export function firstWord(rows) {
  const rel = (r) => String(r.deprel ?? "").split(":")[0], R = rows.filter((r) => r.upos !== "PUNCT"), [word, next, third] = R, past = next?.upos === "VERB" && next.head === 0 && ["|VerbForm=Part|", "|Tense=Past|"].every((x) => `|${next.feats ?? ""}|`.includes(x));
  if (!next || !(past || `|${next.feats ?? ""}|`.includes("|VerbForm=Fin|"))) return null;
  const doing = next.upos === "VERB" ? next : next.upos === "AUX" && third?.upos === "VERB" && next.head === third.id ? third : null; if (!doing || word.head !== doing.id || R.some((r) => r.head === word.id)) return null;
  const as = ["ADJ", "ADV"].includes(word.upos) ? "described" : word.upos === "PROPN" && rel(word) === "nsubj" ? "named" : null; return as ? { word, doing, as, doer: R.some((r) => r.head === doing.id && ["nsubj", "csubj", "expl"].includes(rel(r))) } : null;
}
// SOMEBODY DID IT ("Ilka mended the net. Who mended the net?", 2027-01-02, answered "I don't know"). The dictionary has "ilka" as a describing word alone (each, in Scots), so the one called Ilka was read as how the net was mended
// and nobody was said to have mended it. The first word of a sentence, which the trees never met, read as a describing word on the finite doing straight after it, with nobody said to do it: where this language's trees say such a
// stranger is nearly always a name that does it (tables/first-word.json: English 13 to 0, German 185 to 2, Spanish only 15 to 4, so Spanish is left), it is that name. A word the dictionary holds as standing alone (ADV) stays.
// No capital is looked at. DECLARED: nine in ten, one sentence added against. TYPED GAPS: a describing word put first for weight, never met, whose doer the parser missed ("Unscathed emerged the driver." is still taken for a name: "emerge" is met too seldom); a language with no count; only the first word; a name read as a thing ("Ansa") does it already and keeps its sort.
// And where the doing is one the trees met five times or more and never with anything it was done to ("Unscathed emerged the driver."), what was read as done to is the one who did it, and the first word stays what it is.
/** nobodyDid(rows, { count, alone, may, met, marks }) -> the rows, mended where that holds. count: [described, named] of this language, or null; alone: the doings never done to anything; may, met: of a word by its place, what the dictionary lets it be and whether the trees hold it; marks(form, sort) -> its lemma and features */
export function nobodyDid(rows, { count = null, alone = null, may = null, met = null, marks = null } = {}) {
  const at = firstWord(rows); if (at?.as !== "described" || at.doer) return rows; const done = rows.filter((r) => r.head === at.doing.id && String(r.deprel).split(":")[0] === "obj"), i = rows.indexOf(at.word);
  if (done.length && alone?.includes(at.doing.lemma)) return done.length === 1 && done[0].id > at.doing.id ? rows.map((r) => (r === done[0] ? { ...r, deprel: "nsubj" } : r)) : rows;
  const [d, n] = count ?? [0, 0]; if (!may || !met || n / (n + d + 1) < 0.9 || met(i) || may(i)?.has("ADV")) return rows;
  // A past form alone at the root was read as what had been done to somebody. It is a finite doing where its own form says so ("arrived"), or where the doing is never done to anything ("Ilka marched."); else it is left ("Ilka vanished.": a typed gap, met too seldom).
  const fin = (f) => `|${f ?? ""}|`.includes("|VerbForm=Fin|"), bare = at.doing.head === 0 && !fin(at.doing.feats) && !rows.some((r) => r.head === at.doing.id && r.upos === "AUX"), form = bare ? marks?.(at.doing.form, "VERB")?.feats : null, own = !bare ? null : fin(form) ? form : alone?.includes(at.doing.lemma) ? "Mood=Ind|Tense=Past|VerbForm=Fin" : ""; if (own === "") return rows;
  return rows.map((r, j) => (j === i ? { ...r, ...(({ lemma, feats }) => ({ lemma, feats }))(marks?.(r.form, "PROPN") ?? r), upos: "PROPN", deprel: "nsubj" } : r === at.doing && own ? { ...r, feats: own } : r));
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
export function weighedTags(model, forms, W, weights, more = null) {
  const lean = (i) => { const x = W[i], m = more?.(i) ?? null, a = x ? model.tagger.classes.map((_, c) => x.reduce((t, v, j) => t + (weights[j + 1] ?? 0) * v[c], 0) / weights[0]) : null; return a && m ? a.map((v, c) => v + m[c]) : a ?? m; };
  const r = tagSaid(model, forms, lean), V = model.tagger.classes.indexOf("VERB");   // sums: what chose each tag (the tagger's sums, the witnesses' lean, and the sentence's own push where it gave one)
  r.sums = r.scores.map((sc, i) => { const p = lean(i); return sc.map((x, c) => x + (p?.[c] ?? 0) + ((r.predicate ?? r.helped)?.at === i && c === V ? (r.predicate ?? r.helped).push : 0)); }); return r;   // the witnesses weighed in, and the sentence's own: a said thing has a predicate (ud-parser.js)
}
/** the dictionary's sorts of a word, off a lexicon organ already asked (want) */
export const sortsFrom = (lexicon) => (w) => { const s = new Set(); for (const c of casings(w)) for (const e of lexicon.get(c) ?? []) for (const p of e.pos ?? []) s.add(p); return s.size ? [...s] : null; };

// WHERE EACH STANDS IN THE CUBE (operator·grain, kernel/cube.js). Declared, never derived.
export const CELLS = Object.freeze({ sortTable: "INS·Ground", entryFor: "INS·Ground", casings: "SEG·Ground", wordsSeen: "SIG·Ground", witnessesOf: "SIG·Ground", tagAlone: "SIG·Ground", sortsReader: "EVA·Ground", sortsNow: "EVA·Ground", askForSorts: "SIG·Ground", weighedTags: "EVA·Ground", ownLemmas: "SIG·Ground", formsOfOthers: "SIG·Ground", baseVerb: "SIG·Ground", sortsFrom: "SIG·Ground", unmetPronouns: "SIG·Ground", mendRows: "DEF·Ground", firstWord: "SIG·Ground", nobodyDid: "DEF·Ground", unmetAt: "SIG·Ground", asSomeoneElse: "DEF·Ground" });
