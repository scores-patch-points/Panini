// by-dictionary.mjs: A SAYING READ BY THE DICTIONARY ALONE (the owner, 2026-12-31: "get it to input and output in any language"). A grammar is held for some languages; the dictionary lists words of thousands. Where no grammar is held,
// what the dictionary says of each word is still known: what sort of word it is, which word it is a form of. That is enough to look a thing up by, and it is all that is claimed: no word is tied to another, and each row says so (`by`).
//   rowsByDictionary(D, text, code, { tally }) → [{ id, form, lemma, upos, feats, by: "dictionary", met }]     D: wikt-slim.js#openSlim; met: false for a word it does not list
//   languageByDictionary(text, listed, device) → the code of the language that lists the most of the words, or null      listed: word → its entries in every language, [{ c: code, p: part of speech }]
// Which language: more of the words than any other lists, and at least half of them; where two list as many (English lists "chi", "ha", "dipinto" and "la" too, as things it has borrowed), the one in which more of them are small words that hold a
// sentence together; then the asker's own device, if it names one of them; otherwise nobody decides.
// TYPED GAPS: where a word is of several sorts one is taken by a fixed order (ORDER, hand-set: the small words that hold a sentence together, then a name, a doing, a thing, a quality), not by what stands beside it. Words are cut by the
// platform's own cutter (Intl.Segmenter). How often either is right has not been measured.
const SORT = { article: "DET", det: "DET", pron: "PRON", prep: "ADP", postp: "ADP", circumpos: "ADP", conj: "CCONJ", particle: "PART", adv: "ADV", num: "NUM", name: "PROPN", verb: "VERB", noun: "NOUN", adj: "ADJ", intj: "INTJ", classifier: "NOUN", counter: "NOUN", root: "NOUN", phrase: "X", proverb: "X" };
const ORDER = ["DET", "PRON", "ADP", "CCONJ", "PART", "ADV", "NUM", "PROPN", "VERB", "NOUN", "ADJ", "X", "INTJ"];
const SMALL = new Set(["DET", "PRON", "ADP", "CCONJ", "PART"]), TIES = new Set(["ADP", "CCONJ", "PART"]); // a joining word that is a doing in more of its senses is that (Thai "เกิด": to be born, and in one sense "if")
const low = (s, code) => { try { return s.toLocaleLowerCase(code); } catch { return s.toLowerCase(); } }, cutter = (code) => { try { return new Intl.Segmenter(code, { granularity: "word" }); } catch { return new Intl.Segmenter(undefined, { granularity: "word" }); } };
const words = (text, code) => [...cutter(code).segment(String(text).normalize("NFC"))].filter((x) => x.segment.trim());
/** a word nobody lists, in a writing that puts no space between words ("什么时候"), is cut into the longest pieces that are listed, if they make up the whole of it. Which writing that is, is not typed here: the platform is
 *  given the word twice over, and where it finds a second word with nothing between, the writing needs no space ("KeplerKepler" stays one word) */
const unspaced = (w, code) => words(w + w, code).length > words(w, code).length;
const pieces = (w, has) => { const C = [...w], out = []; for (let i = 0; i < C.length;) { let j = C.length; while (j > i && !(j - i < C.length && has(C.slice(i, j).join("")))) j--; if (j === i) return null; out.push(C.slice(i, j).join("")); i = j; } return out.some((x) => [...x].length > 1) ? out : null; };
/** the word a form points to, as a page names it: a note after it and a mark of stress over it are no part of its spelling */
const pointed = (t) => String(t).split("<")[0].split(",")[0].trim(), plain = (t) => t.normalize("NFD").replace(/[\u0300\u0301]/g, "").normalize("NFC"); // regex-ok: two marks of stress
/** A LINKING WORD IS NO DOING (2027-01-01: "O que é um lago?" was hunted as a doing, "é", done to a lake). A verb is one where the dictionary marks a sense of it, or of the word it is a form of, as linking, and where sentences of the
 *  language were counted (`tally`: form → { class: times }) it stood as a helper more often than as a doing: "become" links too, and is a doing. Where nothing was counted the dictionary's mark is enough */
const LINKS = new Set(["copulative", "copular"]); // the dictionary's own two marks for it
const links = (E, tally) => E.some((e) => e.pos === "verb" && (e.senses ?? []).some((s) => (s.tags ?? []).some((t) => LINKS.has(t)))) && (!tally || (tally.AUX ?? 0) > (tally.VERB ?? 0));
/** A WORD WRITTEN WITH A MARK IN IT IS ONE WORD WHERE THE DICTIONARY LISTS IT WHOLE (2027-01-01: "arc-en-ciel", "peut-être", "guarda-chuva" and "Jean-Jacques" were read as their pieces). The cutter parts a word at its mark; words and marks with
 *  nothing between them are put together again, the longest that is listed first. What is listed only as several words ("est-il", a phrase; "s-a", a contraction) stays parted */
const whole = (W, has) => { const out = []; for (let i = 0; i < W.length;) { let end = i; if (W[i].isWordLike) while (W[end + 2]?.isWordLike && !W[end + 1].isWordLike && W[end + 1].index === W[end].index + W[end].segment.length && W[end + 2].index === W[end + 1].index + W[end + 1].segment.length) end += 2;
  const said = (z) => W.slice(i, z + 1).map((x) => x.segment).join(""); while (end > i && !has(said(end))) end -= 2; out.push(end > i ? { ...W[i], segment: said(end), whole: true } : W[i]); i = end + 1; } return out; };
/** OF THE SORTS THE DICTIONARY LISTS, THE ONE THE WORD WAS MOST OFTEN MET AS, where sentences of the language were counted (2027-01-01: "was" in "When was Yale founded?" was taken for the doing, "né" for a particle and "wann" for a joining word, by the fixed
 *  order alone). Nothing is taken from the counts that the dictionary does not list. → a sort, AUX where a listed doing mostly helps, or null where nothing was counted */
const COUNTED = { AUX: "VERB", SCONJ: "CCONJ" }; // what the counts tell apart and the dictionary lists as one
const metAs = (sorts, counts) => { const [top] = Object.entries(counts ?? {}).filter(([u]) => sorts.has(COUNTED[u] ?? u)).sort((a, b) => b[1] - a[1]); return !top ? null : sorts.has("PROPN") && ["NOUN", "ADJ"].includes(top[0]) ? "PROPN" /* "Bach" is a stream too: between a name and a thing the counts do not say which is meant here, and a name not looked for is not found */ : top[0] === "SCONJ" ? "CCONJ" : top[0]; };
export function rowsByDictionary(D, text, code, { tally = null } = {}) {
  const ask = (w) => D.entries(code, w) ?? [], word = (w) => [w, low(w, code)].some((x) => ask(x).some((e) => (SORT[e.pos] ?? "X") !== "X"));
  return whole(words(text, code), word).flatMap((x) => (x.isWordLike && !x.whole && !ask(x.segment).length && unspaced(x.segment, code) ? pieces(x.segment, (y) => ask(y).length > 0)?.map((segment) => ({ segment, isWordLike: true })) : null) ?? [x]).map(({ segment: form, isWordLike }, i) => {
    if (!isWordLike) return { id: i + 1, form, lemma: form, upos: "PUNCT", feats: "", by: "dictionary", met: true };
    const small = low(form, code), E = [...ask(small), ...(small === form ? [] : ask(form))]; if (!E.length) return { id: i + 1, form, lemma: small, upos: "X", feats: "", by: "dictionary", met: false };
    const sorted = E.map((e) => ({ e, upos: SORT[e.pos] ?? "X" })).sort((a, b) => ORDER.indexOf(a.upos) - ORDER.indexOf(b.upos)), many = (f) => sorted.filter((x) => f(x.upos)).reduce((n, x) => n + (x.e.senses?.length ?? 0), 0), most = metAs(new Set(sorted.map((x) => x.upos)), tally?.(small)), upos = most ? COUNTED[most] ?? most : TIES.has(sorted[0].upos) && many((u) => u === "VERB") > many((u) => SMALL.has(u)) ? "VERB" : sorted[0].upos, of = sorted.filter((x) => x.upos === upos).flatMap((x) => x.e.senses ?? []), own = of.some((s) => s.glosses?.length && !s.form_of), to = own ? null : of.find((s) => s.form_of)?.form_of;
    const t = to ? pointed(Array.isArray(to) ? to[0]?.word ?? to[0] : to) : null, lemma = !t ? small : ask(t).length ? t : ask(plain(t)).length ? plain(t) : t;
    return { id: i + 1, form, lemma, upos: most ?? (upos === "VERB" && links([...E, ...(lemma === small ? [] : ask(lemma))], null) ? "AUX" : upos), feats: "", by: "dictionary", met: true };
  });
}
export function languageByDictionary(text, listed, device = null) {
  const W = words(text, device ?? undefined).filter((x) => x.isWordLike).map((x) => x.segment); if (!W.length) return null; const n = new Map(), small = new Map(), up = (m, c) => m.set(c, (m.get(c) ?? 0) + 1);
  for (const w of W) { const E = [...listed(low(w, device ?? undefined)), ...listed(w)].filter((e) => e.c && e.c !== "mul"); for (const c of new Set(E.map((e) => e.c))) up(n, c); for (const c of new Set(E.filter((e) => SMALL.has(SORT[e.p])).map((e) => e.c))) up(small, c); }
  const most = Math.max(0, ...n.values()), all = [...n].filter(([, v]) => v === most).map(([c]) => c), held = Math.max(0, ...all.map((c) => small.get(c) ?? 0)), best = all.filter((c) => (small.get(c) ?? 0) === held); if (most * 2 < W.length) return null; return best.includes(device) ? device : best.length === 1 && most > 1 ? best[0] : null;
}
