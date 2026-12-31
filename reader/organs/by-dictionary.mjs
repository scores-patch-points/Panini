// by-dictionary.mjs: A SAYING READ BY THE DICTIONARY ALONE (the owner, 2026-12-31: "get it to input and output in any language"). A grammar is held for some languages; the dictionary lists words of thousands. Where no grammar is held,
// what the dictionary says of each word is still known: what sort of word it is, which word it is a form of. That is enough to look a thing up by, and it is all that is claimed: no word is tied to another, and each row says so (`by`).
//   rowsByDictionary(D, text, code) → [{ id, form, lemma, upos, feats, by: "dictionary", met }]     D: wikt-slim.js#openSlim; met: false for a word it does not list
//   languageByDictionary(text, codesOf, device) → the code of the language that lists the most of the words, or null      codesOf: word → the codes it is listed under
// Which language: more of the words than any other lists, and at least half of them; where two list as many, the asker's own device decides if it names one of them, and otherwise nobody does.
// TYPED GAPS: where a word is of several sorts one is taken by a fixed order (ORDER, hand-set: the small words that hold a sentence together, then a name, a doing, a thing, a quality), not by what stands beside it. Words are cut by the
// platform's own cutter (Intl.Segmenter). How often either is right has not been measured.
const SORT = { article: "DET", det: "DET", pron: "PRON", prep: "ADP", postp: "ADP", circumpos: "ADP", conj: "CCONJ", particle: "PART", adv: "ADV", num: "NUM", name: "PROPN", verb: "VERB", noun: "NOUN", adj: "ADJ", intj: "INTJ", classifier: "NOUN", counter: "NOUN", root: "NOUN", phrase: "X", proverb: "X" };
const ORDER = ["DET", "PRON", "ADP", "CCONJ", "PART", "ADV", "NUM", "PROPN", "VERB", "NOUN", "ADJ", "X", "INTJ"];
const low = (s, code) => { try { return s.toLocaleLowerCase(code); } catch { return s.toLowerCase(); } }, cutter = (code) => { try { return new Intl.Segmenter(code, { granularity: "word" }); } catch { return new Intl.Segmenter(undefined, { granularity: "word" }); } };
const words = (text, code) => [...cutter(code).segment(String(text).normalize("NFC"))].filter((x) => x.segment.trim());
/** the word a form points to, as a page names it: a note after it and a mark of stress over it are no part of its spelling */
const pointed = (t) => String(t).split("<")[0].split(",")[0].trim(), plain = (t) => t.normalize("NFD").replace(/[\u0300\u0301]/g, "").normalize("NFC"); // regex-ok: two marks of stress
export function rowsByDictionary(D, text, code) {
  const ask = (w) => D.entries(code, w) ?? [];
  return words(text, code).map(({ segment: form, isWordLike }, i) => {
    if (!isWordLike) return { id: i + 1, form, lemma: form, upos: "PUNCT", feats: "", by: "dictionary", met: true };
    const small = low(form, code), E = [...ask(small), ...(small === form ? [] : ask(form))]; if (!E.length) return { id: i + 1, form, lemma: small, upos: "X", feats: "", by: "dictionary", met: false };
    const sorted = E.map((e) => ({ e, upos: SORT[e.pos] ?? "X" })).sort((a, b) => ORDER.indexOf(a.upos) - ORDER.indexOf(b.upos)), upos = sorted[0].upos, of = sorted.filter((x) => x.upos === upos).flatMap((x) => x.e.senses ?? []), own = of.some((s) => s.glosses?.length && !s.form_of), to = own ? null : of.find((s) => s.form_of)?.form_of;
    const t = to ? pointed(Array.isArray(to) ? to[0]?.word ?? to[0] : to) : null, lemma = !t ? small : ask(t).length ? t : ask(plain(t)).length ? plain(t) : t;
    return { id: i + 1, form, lemma, upos, feats: "", by: "dictionary", met: true };
  });
}
export function languageByDictionary(text, codesOf, device = null) {
  const W = words(text, device ?? undefined).filter((x) => x.isWordLike).map((x) => x.segment); if (!W.length) return null; const n = new Map();
  for (const w of W) for (const c of new Set([...codesOf(low(w, device ?? undefined)), ...codesOf(w)])) if (c !== "mul") n.set(c, (n.get(c) ?? 0) + 1);
  const most = Math.max(0, ...n.values()), best = [...n].filter(([, v]) => v === most).map(([c]) => c); if (most * 2 < W.length) return null; return best.includes(device) ? device : best.length === 1 && most > 1 ? best[0] : null;
}
