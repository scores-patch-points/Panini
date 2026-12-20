// second-reading.js — A SECOND READING OF WHAT WAS TYPED, kept beside the first, never in its place. (Owner, 2026-12-20: slang and typos; "keep exactly what was typed, add a second reading
// marked as her guess".) A token the reader's own word list has never seen, which the dictionary files as a form of another word ("imo" -> "IMO" -> "in my opinion"), is offered as that
// word. The caller reads both and decides; this only nominates (rule 12: nearness nominates, the reader closes). TYPED GAPS: a typo has no dictionary entry, so it is not offered; a word
// the reader's list does know but the parser handles badly ("sez") is not offered; the dictionary is handed in by whoever runs this (rule 15), without it nothing is offered.
/** tokens (surface forms) -> { forms, changes } or null. known(word) -> bool: the reader's own list. formOf(word) -> the word it is a form of, or null: the dictionary, handed in. */
export async function secondReading(tokens, { known, formOf, hops = 2 }) {
  if (!known || !formOf) return null;
  const changes = [], forms = [];
  for (const form of tokens) {
    const low = String(form).toLowerCase(); let to = null;
    if (/^\p{L}[\p{L}'’-]*$/u.test(low) && !known(low)) { // regex-ok: is this token a word at all, not what it says
      let w = low; for (let i = 0; i < hops && w; i += 1) { const of_ = await formOf(w); if (!of_) break; to = of_; w = of_ === w ? null : of_; }
    }
    if (to && !String(to).includes("[[")) { changes.push({ from: form, to }); forms.push(to); } else forms.push(form); // regex-ok: dictionary markup, not language
  }
  return changes.length ? { forms, changes } : null;
}
