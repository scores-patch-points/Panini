// second-reading.js — A SECOND READING OF WHAT WAS TYPED, kept beside the first, never in its place. (Owner, 2026-12-20: slang and typos; "keep exactly what was typed, add a second reading
// marked as her guess".) A token the reader's own word list has never seen is offered another form: slang by the dictionary ("imo" -> "IMO" -> "in my opinion"), a typo by nearness to a
// word the reader knows (one edit, at least four letters: "siad" -> "said"). The caller reads both and decides; this only nominates (rule 12: nearness nominates, the reader closes).
// A TIE IS REFUSED, NEVER GUESSED: two candidates one edit away nominate nothing. TYPED GAPS: a word the list knows but the parser handles badly ("sez") is not offered; the dictionary is
// handed in by whoever runs this (rule 15), and without it only nearness is used; nothing here knows what a sentence means, only what a word might have been.
//
// A NAME IS NO FORM OF ANOTHER WORD (2027-01-02: "Otto painted the fence." was taken for "attar painted the fence", the dictionary listing "otto" as another spelling of attar, and "Who painted the fence?" was answered
// "attar"). A word the first reading classed a name (`name(i)`, handed in: the reader's own class, not its behaviour, so "dey" standing where a name stands is still offered "they") is offered nothing for being near it.
// BUT THE CLASS IS A GUESS TOO ("Who wrote teh Odyssey?": teh, a name): where every word is weighed by its place (`every`), one classed a name may still be a word the dictionary lists it under, and only that. Otto stands as itself there (0.93), attar nowhere. Or the word that opens such a sentence, where that is all but certain (`opens`, organs/word-fit.mjs: "Were is Rome?", where .997).
// A NAME IS NOT A SLIP OF THE HAND (2026-12-29: "Fido ist ein Hund" was heard as "Fide", "Micio" as "micro", and what followed was reasoned of those). A word that stands where a name stands, by its behaviour in the first
// reading (`named(i)`, handed in), is expected to be new, so being near a word she knows says nothing. TYPED GAP: a misspelt name ("Frnace") is then left as typed.
// EVERY WORD IT MAY BE IS WEIGHED, AND KEPT (owner, 2026-12-24: "my mind iterates on it until I have a guess of what it is ... but I remember each of what I thought it was"). weigh(form, i) hands back the words an unmet one may
// be, each with how far it is believed, `form: null` standing for "a word of its own" (organs/pieces.js; the dictionary's forms where it lists some). One believed past SURE is read; short of that the word is left as typed.
// Either way all that were weighed stay in `tried`, for whoever settles later what was meant. DECLARED: SURE is typed in. Of 87 guesses past it on 400 words never learned from, 79 were the dictionary's word (2026-12-24, fresh).
import { isNearMissSpelling } from "../adapters/text/surfaces.js";
export const SURE = 0.9;
// EVERY WORD IS ASKED (2027-01-02), where the reader holds a table of how words stand together (organs/word-fit.mjs; `every`): a slip is as often a word of its own ("form" for from) as not. A word never met that stands where a name
// stands, and that no dictionary lists, is still left as typed. WORTH, declared: a guess believed less than one in twenty is not kept, or every word of every sentence would carry a list. That holds of words she knows: of one never met ("sho"), everything it was
// weighed as is kept, however little believed (2027-01-02: it was left as typed and nothing said so).
export const WORTH = 0.05;
// A WORD OF ITS OWN IS CHANGED ONLY WHERE THE DOUBT IS ALL BUT GONE (2027-01-02). On edited and spoken text (GUM) "billion" was taken for million and "then" for the: there a word the dictionary holds as itself was changed rightly 9 times for some 200 wrongly.
// Short of SURE_OWN the guess is kept beside it (`kept`) and the word is read as typed. Chosen on the two practice sets (experiments/meant/README.md): 28 right for about 8 wrong on casual writing.
export const SURE_OWN = 0.99;
/** tokens (surface forms) -> { forms, changes, forWhom, guess } or null. known(word) -> bool: the reader's own list. formOf(word) -> the word it is a form of, or null: the dictionary,
 *  handed in. near: the known words a typo may be one edit from, or null. named(i): does the i-th token stand as a name. name(i): did the first reading class it a name. every: weigh the known words too. forWhom: whose reading this is (required: nothing is assumed). */
export async function secondReading(tokens, { known, formOf = null, near = null, forWhom, hops = 2, weigh = null, every = false, named = null, name = null } = {}) {
  if (typeof forWhom !== "string" || !forWhom.trim()) throw new Error("second-reading: refused: no for-whom (whose reading is this? none is assumed)");
  if (!known) return null;
  const changes = [], forms = [], kept = []; // kept: words weighed and left as typed
  for (const form of tokens) {
    const low = String(form).toLowerCase(); let to = null, why = null, tried = null;
    if (/^['’]?\p{L}[\p{L}'’-]*$/u.test(low) && (every || !known(low)) && (every || !name?.(forms.length))) { // regex-ok: is this token a word at all, not what it says
      tried = weigh ? await weigh(form, forms.length) : null; const best = tried?.[0], called = !!name?.(forms.length), opens = !!best?.opens && best.belief >= SURE_OWN; let w = low; if (called && !opens && !tried?.some((x) => x.listed && x.belief >= WORTH)) tried = null;
      if (best?.form && !(called && !best.listed && !opens) && best.belief >= (best.own ? SURE_OWN : SURE) && !(every && !best.listed && !opens && !known(low) && named?.(forms.length))) { to = best.form; why = every && !best.listed ? `“${low}”, standing where it does, is most likely “${best.form}”` : best.listed ? `the dictionary lists “${low}” as a form of “${best.form}”` : `“${low}” taken apart is most likely “${best.form}”`; }
      if (!weigh && formOf) for (let i = 0; i < hops && w; i += 1) { const of_ = await formOf(w); if (!of_) break; to = of_; why = `the dictionary says “${w}” is a form of “${of_}”`; w = of_ === w ? null : of_; }
      if (!to && near && !called && !named?.(forms.length) && (!weigh || (tried && !tried.some((x) => x.listed)))) { // with a weigher, only a word it weighed and no dictionary lists: one it hands back nothing for is left alone
        const close = [...near].filter((c) => c !== low && isNearMissSpelling(low, c));
        if (close.length === 1) { to = close[0]; why = `one edit from “${close[0]}”, a word the reader knows`; } } // two or more: a tie, refused
    }
    if (to && !String(to).includes("[[")) { changes.push({ from: form, to, at: forms.length, why, ...(tried ? { tried } : {}) }); forms.push(to); } else { if (tried?.some((x) => x.form && (!every || !known(low) || x.belief >= WORTH))) kept.push({ from: form, at: forms.length, tried }); forms.push(form); } // regex-ok: dictionary markup, not language
  }
  return changes.length || kept.length ? { forms, changes, ...(kept.length ? { kept } : {}), forWhom, guess: true } : null;
}
