// adapters/text/dictionary-words.js — A WORD THE TREEBANK NEVER SAW IS LOOKED UP BEFORE IT IS GUESSED AT (2026-12-22).
//
// The part-of-speech prior holds the words its treebank happened to contain. A word outside it was classed by its neighbours alone: "whined", never seen, stood where a name often stands and became one,
// and "The Call of the Wild" gained a being called "Buck whined". The hyperlexicon knows whined is a verb and was never asked. Now every word of the text the prior has not attested is asked, once, and the
// classes the givers list stand in the prior for this read: each class counts one, so a word with one class is settled and a word with several is still decided by its frame, among those classes only.
// What the treebank attests is left as it is, and a word the givers do not list either is still the frame's to guess.
//
//   wordsOf(text, language) -> Map<lower-case word, Set<as written>>        dictionaryWords(text, lexicon, { posPrior, language }) -> Promise<{ posPrior, report }>
// The giver's class names → Universal POS: a closed set of the giver's own labels, no word and no language in it. A label that says nothing of the word's class (phrase, root, character) is not mapped.
const UPOS = Object.freeze({ name: "PROPN", noun: "NOUN", verb: "VERB", participle: "VERB", adj: "ADJ", adv: "ADV", pron: "PRON", det: "DET", article: "DET", num: "NUM", conj: "CCONJ", prep: "ADP", postp: "ADP", particle: "PART", intj: "INTJ", ideophone: "INTJ", classifier: "NOUN", counter: "NOUN" });

export function wordsOf(text, language = null) {
  let seg; try { seg = new Intl.Segmenter(language ?? "und", { granularity: "word" }); } catch { seg = new Intl.Segmenter("und", { granularity: "word" }); }
  const out = new Map(); for (const s of seg.segment(String(text ?? ""))) { if (!s.isWordLike || !/\p{L}/u.test(s.segment)) continue; const k = s.segment.toLowerCase(); (out.get(k) ?? out.set(k, new Set()).get(k)).add(s.segment); } return out;
}

export async function dictionaryWords(text, lexicon, { posPrior = null, language = null } = {}) {
  if (!lexicon || !posPrior?.forms) return { posPrior, report: null };
  const has = (w) => Object.hasOwn(posPrior.forms, w), unseen = [...wordsOf(text, language)].filter(([w]) => !has(w)); if (!unseen.length) return { posPrior, report: { asked: 0, known: 0 } };
  await lexicon.want(unseen.flatMap(([w, written]) => [w, ...written]));
  const added = []; let known = 0;
  for (const [w, written] of unseen) { const cls = {}; for (const f of new Set([w, ...written])) for (const e of lexicon.get(f) ?? []) for (const p of e.pos ?? []) if (UPOS[p]) cls[UPOS[p]] = 1; if (Object.keys(cls).length) { added.push([w, cls]); known++; } }
  const fromDictionary = Object.fromEntries(added); // never `added[w] =`: under "__proto__" that sets a prototype and the word is lost
  return { posPrior: known ? { ...posPrior, forms: { ...posPrior.forms, ...fromDictionary }, fromDictionary } : posPrior, report: { asked: unseen.length, known, giver: lexicon.giver ?? null } };
}

// WHERE EACH STANDS IN THE CUBE (operator·grain, kernel/cube.js). Declared, never derived.
export const CELLS = Object.freeze({ wordsOf: "SEG·Ground", dictionaryWords: "SIG·Ground" });
