// date-marks.js — the dates the reader already knows how to recognise, marked on the row so a meaning carries them wherever they hang.
// In the EOT meaning a date is only a lemma and a part of speech; nothing says it is a date. Where it hangs directly under the verb the reader labels it `kāla`; in "on April 30, 1955" the month and
// the year hang under the day as `sambandha` and are not seen. This marks them. A MONTH is a word of the language pack's own closed list (PACKS.<lang>.months) that is a noun or a proper noun (so the
// modal "may" is not one). A YEAR is a digit number of the reader's own year shape (grammar-packs.js YEAR_SHAPE, the one pointYear uses). No word list and no number range are added here.
// PAGE-SAFE: it imports only the packs (no imports of their own) and language-grammar, which the front door already loads; it must not import grammar-ud.js, which reads files.
// The mark is the feature Calendar=Month or Calendar=Year on the row. Rows come back as new objects; nothing else about a row changes (removing the Calendar feature restores the input exactly); a row
// that already carries a Calendar mark is left as it is.
// NOT MARKED, by design: day numbers, weekdays, relative dates ("last week"), dates in words, ranges, and every language whose pack has no `months` (its rows come back unchanged).
// KNOWN FALSE POSITIVE: a four-digit number in the year's range that is not a year ("Resolution 1559") is marked; the year shape cannot tell the two apart.
// MEASURED ON ENGLISH ONLY (dmd-at-forwhom, Rounds 16 and 35): the call in read-core.mjs is English-only for that reason, though this module reads whatever pack has months.
import { PACKS, YEAR_SHAPE } from "./grammar-packs.js";
import { iso1Of } from "../../the-fold/language-grammar.js";

/** markDates(rows, language) → the same rows, a date's feats gaining Calendar=Month or Calendar=Year. `language` is a pack key ("en") or a stem the reader holds ("eng"). */
export function markDates(rows, language = "en") {
  const pack = PACKS[language] ? language : iso1Of(language) ?? language, months = PACKS[pack]?.months;
  if (!months || !Array.isArray(rows)) return rows;
  return rows.map((r) => {
    const feats = r.feats && r.feats !== "_" ? r.feats.split("|") : [];
    if (feats.some((f) => f.startsWith("Calendar="))) return r;
    const word = String(r.lemma ?? r.form ?? "").toLowerCase();
    const kind = (r.upos === "PROPN" || r.upos === "NOUN") && months.has(word) ? "Month" : r.upos === "NUM" && feats.includes("NumForm=Digit") && YEAR_SHAPE.test(String(r.form)) ? "Year" : null;
    return kind ? { ...r, feats: [...feats, `Calendar=${kind}`].sort().join("|") } : r;
  });
}
