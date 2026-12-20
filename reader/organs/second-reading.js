// second-reading.js — A SECOND READING OF WHAT WAS TYPED, kept beside the first, never in its place. (Owner, 2026-12-20: slang and typos; "keep exactly what was typed, add a second reading
// marked as her guess".) A token the reader's own word list has never seen is offered another form: slang by the dictionary ("imo" -> "IMO" -> "in my opinion"), a typo by nearness to a
// word the reader knows (one edit, at least four letters: "siad" -> "said"). The caller reads both and decides; this only nominates (rule 12: nearness nominates, the reader closes).
// A TIE IS REFUSED, NEVER GUESSED: two candidates one edit away nominate nothing. TYPED GAPS: a word the list knows but the parser handles badly ("sez") is not offered; the dictionary is
// handed in by whoever runs this (rule 15), and without it only nearness is used; nothing here knows what a sentence means, only what a word might have been.
import { isNearMissSpelling } from "../adapters/text/surfaces.js";
/** tokens (surface forms) -> { forms, changes, forWhom, guess } or null. known(word) -> bool: the reader's own list. formOf(word) -> the word it is a form of, or null: the dictionary,
 *  handed in. near: the known words a typo may be one edit from, or null. forWhom: whose reading this is (required: nothing is assumed). */
export async function secondReading(tokens, { known, formOf = null, near = null, forWhom, hops = 2 } = {}) {
  if (typeof forWhom !== "string" || !forWhom.trim()) throw new Error("second-reading: refused: no for-whom (whose reading is this? none is assumed)");
  if (!known) return null;
  const changes = [], forms = [];
  for (const form of tokens) {
    const low = String(form).toLowerCase(); let to = null, why = null;
    if (/^\p{L}[\p{L}'’-]*$/u.test(low) && !known(low)) { // regex-ok: is this token a word at all, not what it says
      let w = low;
      if (formOf) for (let i = 0; i < hops && w; i += 1) { const of_ = await formOf(w); if (!of_) break; to = of_; why = `the dictionary says “${w}” is a form of “${of_}”`; w = of_ === w ? null : of_; }
      if (!to && near) { const close = [...near].filter((c) => c !== low && isNearMissSpelling(low, c));
        if (close.length === 1) { to = close[0]; why = `one edit from “${close[0]}”, a word the reader knows`; } } // two or more: a tie, refused
    }
    if (to && !String(to).includes("[[")) { changes.push({ from: form, to, at: forms.length, why }); forms.push(to); } else forms.push(form); // regex-ok: dictionary markup, not language
  }
  return changes.length ? { forms, changes, forWhom, guess: true } : null;
}
