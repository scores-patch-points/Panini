// word-fit-held.mjs: how the dictionary holds a word, for word-fit.mjs: { own, of }, or null where it is not listed or was not asked for. One place, so the table is counted by the same question the reader asks.
// A WORD IS LISTED UNDER THE WRITING IT HAS THERE: "argentinian" stands under "Argentinian", "iphone" under what was typed, and "ok" is listed as a form of "OK", which is the same word. An entry as a name makes it no word of its own ("Teh", a surname).
import { casings } from "../the-fold/passage-language.js";
/** the writings a word is asked for under */
export const writings = (form) => casings(String(form).replaceAll("’", "'"));
/** heldBy(lexicon, typed) -> (word) => { own: has it an entry of its own, of: [the words it is listed as a form of] } | null. typed: the forms of the text as they were typed (a word is then also looked for as it was written). defined: word-fit.mjs's, the words given as its whole definition: as good as being listed as a form of them */
export const heldBy = (lex, typed = [], defined = () => []) => { const as = new Map(); for (const f of typed) { const l = String(f).replaceAll("’", "'").toLowerCase(); if (f !== l) (as.get(l) ?? as.set(l, new Set()).get(l)).add(f); }
  return (w) => { const rows = [...new Set([...casings(w), ...(as.get(w) ?? [])])].flatMap((x) => { const r = lex?.get(x); return Array.isArray(r) ? r.filter((y) => x === w || (y.pos ?? []).some((p) => p !== "name")) : []; }); if (!rows.length) return null;
    const of = [...(lex.aliasOf(w) ?? []), ...defined(w)].map((x) => String(x).toLowerCase()); return { own: rows.some((x) => x.kind !== "form-of") || of.includes(w), of: [...new Set(of)].filter((x) => x !== w && !/[\s[:#<]/.test(x)) }; }; }; // regex-ok: is it one token, without the dictionary's markup
