// the-fold/passage-language.js — THE LANGUAGE OF A PASSAGE, VOUCHED BY THE DICTIONARY (2026-12-24).
//
// The fault: language was asked of one sentence at a time (languageContextFor(sentence)). The detector rightly abstains on a short
// text, and the caller took "not told" for English: isiXhosa, isiZulu, Sesotho, Hungarian went to the English parser and were saved
// as read. The detector also knows only the languages it has priors for, so it named isiXhosa Indonesian or English.
//
// Here the language is decided per PASSAGE (a run of neighbouring sentences long enough to tell, never a whole book and never one
// short sentence; for a sentence read by itself, the passage around it: passageAround), and a claim of a language is VOUCHED by that language's dictionary: the share of the passage's words the
// dictionary holds. The floor is counted, with a seed, from labelled text (tables/language-vouch.json; scripts/build-language-vouch.mjs),
// never typed. Old and dialect English is English by this evidence: the dictionary holds "hath", "dat", "gwine".
//
// Three outcomes, and "not told" is none of them:
//   read     a language vouched by its dictionary: the caller may read it if it holds a codec for it
//   named    the detector names a language no dictionary here vouches: refused, and the row says which language was named
//   unknown  nothing vouches and nothing is named: refused, and said so
// A caller that reads `named` or `unknown` text as English is wrong; the text is UNREAD and must be marked so.
import { readFileSync } from "node:fs";
import { detectLanguage } from "./language-grammar.js";

let table = null; const READ_IN = ["eng"];
/** the counted floors a read may vouch by. WHICH LANGUAGES ARE ASKED ABOUT IS THE CALLER'S TO SAY: each costs its dictionary and its codec for every passage, so a library read for English asks English alone; whoever asks in Spanish of somebody's own
 *  notes names Spanish beside it, and the passage still has to earn it: of the languages named, the one whose dictionary holds most of it, above that language's own floor. Until 2027-01-01 only English had a floor: a Spanish note was left unread and
 *  "Lukas reparierte das Fenster." was read as English. A language named with no counted floor cannot be vouched and is said (`noFloor`). */
export const vouchTable = (languages = READ_IN) => { table ??= JSON.parse(readFileSync(new URL("../../tables/language-vouch.json", import.meta.url), "utf8")); const L = [...new Set([...READ_IN, ...languages])]; const told = (l) => table.languages[l] && !table.languages[l].gap; /* a floor its own count calls unfit (Turkish, Basque: more than one passage in a hundred wrong) vouches nothing */ return { ...table, languages: Object.fromEntries(L.filter(told).map((l) => [l, table.languages[l]])), noFloor: L.filter((l) => !told(l)) }; };
const wordsOf = (s) => String(s ?? "").match(/[\p{L}][\p{L}\p{M}'’]*/gu) ?? [];   // regex-ok: letters, of any script; not a reading of language
/** the writings a dictionary may hold a word under: as given, in small letters, and with a capital */
export const casings = (w) => { const l = w.toLowerCase(); return [...new Set([w, l, l.slice(0, 1).toUpperCase() + l.slice(1)])]; };

/** the share of these words the dictionary holds an entry for (the lexicon organ must already have been asked: want) */
export function heldShare(words, lexicon) { if (!words.length) return 0; let n = 0; for (const w of words) if (casings(w).some((c) => (lexicon.get(c) ?? []).length)) n++; return n / words.length; }

/** passagesOf(sentences, minWords) -> [[from, to)]: neighbouring sentences gathered until they hold minWords words; a short tail joins the passage before it */
export function passagesOf(sentences, minWords) {
  const out = []; let from = 0, n = 0;
  sentences.forEach((s, i) => { n += wordsOf(s).length; if (n >= minWords) { out.push([from, i + 1]); from = i + 1; n = 0; } });
  if (from < sentences.length) { if (out.length) out[out.length - 1][1] = sentences.length; else out.push([from, sentences.length]); }
  return out;
}

/** A SENTENCE'S OWN PASSAGE (2026-12-24): the bounded context a sentence is read in. The sentence and its neighbours on both sides, one more on each side at a time, until together they hold minWords
 *  words; never more than `reach` sentences on a side (by default minWords: where that many sentences do not hold minWords words, the passage is too short to tell). Nothing beyond `reach` sentences
 *  either way is looked at, so a caller may hand in a whole book or only that neighbourhood and gets the same passage.
 *    passageAround(sentences, i, minWords, reach?) -> [from, to) */
export function passageAround(sentences, i, minWords, reach = minWords) {
  let a = i, b = i + 1, n = wordsOf(sentences[i]).length;
  for (let k = 1; n < minWords && k <= reach && (i - k >= 0 || i + k < sentences.length); k++) {
    if (i - k >= 0) { a = i - k; n += wordsOf(sentences[a]).length; }
    if (i + k < sentences.length) { b = i + k + 1; n += wordsOf(sentences[i + k]).length; }
  }
  return [a, b];
}
/** the fewest words a passage must hold to be told, over the table's languages */
export const minWordsOf = (T = vouchTable()) => Math.max(...Object.keys(T.languages).map((s) => T.languages[s].minWords));
/** every form a passage's words are asked of the dictionaries under */
export const formsToAsk = (sentences) => [...new Set(sentences.flatMap(wordsOf).flatMap(casings))];

/** THE DECISION, IN ONE PLACE: the language of ONE passage. Everything that decides a language is in this function; a better uniform rule replaces it and nothing else.
 *    languageOfPassage(sentences, { lex, T?, detect? }) -> { language, outcome: "read" | "named" | "unknown", held, named?, near?, gap? }
 *  sentences: the passage's own sentences. lex: { <stem>: a lexicon organ already asked for these words (formsToAsk), or null }. */
export function languageOfPassage(sentences, { lex, T = vouchTable(), detect = detectLanguage } = {}) {
  const stems = Object.keys(T.languages), minWords = minWordsOf(T), text = sentences.join("\n"), words = wordsOf(text), d = detect(text); let best = null;
  for (const s of stems) { if (!lex[s]) continue; const held = heldShare(words, lex[s]); if (held >= T.languages[s].floor && (!best || held > best.held)) best = { language: s, held }; }
  // ONE RULE FOR EVERY LANGUAGE (owner, 2026-12-24: nothing makes a creole or a pidgin work differently). A passage is read only where a dictionary vouches it at its counted floor. Under every floor it is
  // unread, whatever it is; `near` only records that the detector named a language that has a floor (the dictionary's share is given), and changes nothing. LIMIT: only the languages the caller named are
  // asked about (vouchTable), so a passage of any other, Nigerian Pidgin and German alike, is vouched English if the English dictionary holds enough of it, and is otherwise named by the detector or unknown.
  const near = !best && d.language && stems.includes(d.language) && lex[d.language] ? d.language : null;
  return best ? { language: best.language, outcome: "read", held: +best.held.toFixed(3) }
    : near ? { language: null, outcome: "unknown", held: +heldShare(words, lex[near]).toFixed(3), near, gap: words.length < minWords ? "passage_too_short_to_tell" : "no_dictionary_vouches" }
    : d.language && !stems.includes(d.language) ? { language: null, named: d.language, outcome: "named", held: null }
    : { language: null, outcome: "unknown", held: lex[stems[0]] ? +heldShare(words, lex[stems[0]]).toFixed(3) : null, gap: words.length < minWords ? "passage_too_short_to_tell" : lex[stems[0]] ? "no_dictionary_vouches" : "language_vouch_no_dictionary" };
}

/** languageOfPassages(sentences, { lexiconFor, T?, detect? }) -> Promise<[{ language, outcome, held, passage, named }]>, one per sentence: a text cut into passages one after another from its start
 *  (passagesOf). A sentence's passage then depends on all that stands before it; a caller that keeps rows by sentence reads each in its own passage instead (passageAround; reading.js openSentences).
 *  lexiconFor(stem) -> a lexicon organ ({ want, get }) or null. Only languages the table holds a counted floor for can be vouched. */
export async function languageOfPassages(sentences, { lexiconFor, T = vouchTable(), detect = detectLanguage } = {}) {
  const out = new Array(sentences.length), stems = Object.keys(T.languages), minWords = minWordsOf(T);
  const lex = {}; for (const s of stems) { lex[s] = lexiconFor?.(s) ?? null; if (lex[s]) { const all = formsToAsk(sentences); for (let i = 0; i < all.length; i += 500) await lex[s].want(all.slice(i, i + 500)); } }
  passagesOf(sentences, minWords).forEach(([a, b], k) => { const r = languageOfPassage(sentences.slice(a, b), { lex, T, detect }); for (let i = a; i < b; i++) out[i] = { ...r, passage: k }; });
  return out;
}

// WHERE EACH STANDS IN THE CUBE (operator·grain, kernel/cube.js). Declared, never derived.
export const CELLS = Object.freeze({ vouchTable: "INS·Ground", heldShare: "SIG·Ground", passagesOf: "SEG·Ground", passageAround: "SEG·Ground", minWordsOf: "SIG·Ground", formsToAsk: "SEG·Ground", languageOfPassage: "EVA·Ground", languageOfPassages: "EVA·Ground" });
