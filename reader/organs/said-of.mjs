// reader/organs/said-of.mjs: WHAT OTHERS SAY OF A PHRASE THE DICTIONARY CANNOT EXPLAIN (the owner, 2026-12-30: "she should always be trying to research something that doesn't make any sense to her, and should be able to find
// out with that context what's going on"). "The popular German xenophobic slogan X"; "X, a 1949 stage play written by Arthur Miller". Whoever looked it up hands in what stands around it on each page; the reading is here.
//   describes(text, phrase, { rowsOf }) -> string | null     what one sentence says the phrase IS: the noun it is set beside, or is said to be, with that noun's own words, as they stand there. What else the sentence tells is nothing said of it
//   saidOf(told, phrase, { rowsOf, english, walk, language }) -> { reach: [{ ref, sign, near, path, pages }], alias, is: { t, title, url, of } | null, pages }
//     told    [{ t, title, url, of, defines? }]   defines: the entry is the dictionary's own explanation of the phrase, and is taken as it is
//     walk    (explanation) -> { reach, alias }: from an explanation to what is looked for (stands-for.mjs)
//     reach   only what is come to from AGREE pages or more, or from a dictionary's own explanation: one page may be about anything
//     is      a page that is ABOUT the phrase (its title), or the dictionary's explanation, and what it says it is: for whoever asks what it means
// It is one more giver of explanations beside the dictionary, walked the same way: no slogan, movement or topic is named here.
// TYPED GAPS: English pages only; a page that repeats another counts as a second; who says it is not weighed.
export const AGREE = 2; // DECLARED: the fewest separate pages
const NAME = "Gorpblik", kin = (r) => String(r.deprel).split(":")[0], flat = (t) => String(t).replace(/[’‘]/g, "'").replace(/\s+/g, " "), low = (t) => flat(t).toLowerCase(); // regex-ok: blanks, and two writings of one mark
const OWN = new Set(["amod", "compound", "nmod", "acl", "obl", "case", "det", "conj", "cc", "flat", "nummod", "fixed", "advmod", "mark", "obj"]);
export function describes(text, phrase, { rowsOf, plain = false }) { // plain: only where the sentence says outright that it is that ("X is a ...", "X, a ...")
  const t = flat(text), i = low(t).indexOf(low(phrase)); if (i < 0) return null; // the phrase is one name here, whatever its own words are
  const at = []; for (let k = i; k >= 0; k = low(t).indexOf(low(phrase), k + phrase.length)) at.push(k); let T = t; for (const k of at.reverse()) T = T.slice(0, k) + NAME + T.slice(k + flat(phrase).length);
  T = T.replace(new RegExp(`${NAME}[!?¡¿]+`, "gu"), NAME).replace(new RegExp(`${NAME}(?:[,;]?\\s+${NAME})+`, "g"), NAME).replace(/\s+/g, " ").trim(); // regex-ok: the phrase's own closing mark, and the phrase said several times over. The marks of quotation stay: they tell the parser where it begins
  const R = rowsOf(T) ?? []; for (const x of R.filter((r) => String(r.form).startsWith(NAME))) { const g = saysItIs(R, x, plain); if (g) return g; } return null;
}
/** the noun one sentence sets the phrase beside, or says it is, with that noun's own words */
function saysItIs(R, x, plain) {
  const kids = (r) => R.filter((y) => y.head === r.id), noun = (r) => !!r && ["NOUN", "PROPN"].includes(r.upos), up = R.find((r) => r.id === x.head), before = R.findLast((r) => r.id < x.id && r.upos !== "PUNCT");
  // the noun it stands right beside, where both have one place in the sentence ("singing the slogan X": two objects of one doing are one thing; "wrote on the wall X" are two), or where it was tied to what that noun hangs on ("reprise of the slogan, X")
  const beside = noun(before) && before.head === x.head && ((kin(before) === kin(x) && kin(x) !== "conj") || kin(x) === "appos") ? before : null;
  const after = kids(x).find((y) => kin(y) === "appos" && noun(y) && y.id > x.id) ?? null; let n = null; // what it is said outright to be comes before what it is only set beside
  if (kin(x) === "nsubj" && noun(up) && kids(up).some((y) => kin(y) === "cop")) n = up; else if (plain) n = after && kids(after).some((y) => kin(y) === "det" && /Definite=Ind/.test(y.feats ?? "")) ? after : null; /* regex-ok: a feature column of the reader's own rows */ /* "X, a play", and not a list of titles */ else if (beside) n = beside; else if (noun(up) && (["appos", "flat", "compound"].includes(kin(x)) || (kin(x) === "nmod" && !kids(x).some((y) => kin(y) === "case")))) n = up;
  else if (kids(x).some((y) => kin(y) === "cop")) n = kids(x).find((y) => kin(y) === "nsubj" && noun(y)) ?? null; else n = after;
  if (!n) return null; const S = new Set([n.id]), take = (r, d) => { for (const y of kids(r)) if (y.id !== x.id && !S.has(y.id) && OWN.has(kin(y))) { S.add(y.id); if (d < 4) take(y, d + 1); } }; take(n, 0);
  const own = R.filter((r) => S.has(r.id)).sort((a, b) => a.id - b.id); return own.map((r, k) => (k && !/^['’]/.test(r.form) ? " " : "") + r.form).join(""); // regex-ok: a mark joined to the word before it
}
/** "pro-segregation": a word written together that the dictionary has not, as its parts */
const apart = (g, english) => g.replace(/\p{L}+(?:-\p{L}+)+/gu, (w) => (english(w.toLowerCase()).length ? w : w.replaceAll("-", " "))); // regex-ok: letters of any script and the mark between them
export function saidOf(told, phrase, { rowsOf, english, walk }) {
  const by = new Map(), alias = {}, pages = new Set(); let is = null; const same = (a, b) => low(a).replace(/[^\p{L} ]/gu, "").trim() === low(b).replace(/[^\p{L} ]/gu, "").trim(); // regex-ok: letters of any script
  for (const x of told ?? []) { const g = x.defines ? x.t : describes(x.t, phrase, { rowsOf }); if (!g) continue; pages.add(x.url);
    const own = x.defines ? g : same(x.title, phrase) ? describes(x.t, phrase, { rowsOf, plain: true }) : null; if (own && (x.defines ? !is?.defines : !is)) is = { t: own, title: x.title, url: x.url, of: x.of, ...(x.defines ? { defines: true } : {}) };
    const w = walk(apart(g, english)); for (const r of w?.reach ?? []) { if (!r.near || r.sign == null) continue; const k = `${r.ref}|${r.sign}`, e = by.get(k) ?? by.set(k, { ...r, on: new Set(), sure: false }).get(k); e.on.add(x.url); if (x.defines) e.sure = true; Object.assign(alias, w.alias); } }
  const reach = [...by.values()].filter((e) => e.sure || e.on.size >= AGREE).map(({ on, sure, ...r }) => ({ ...r, pages: [...on].slice(0, 5) })); // pages that disagree on which way it goes settle nothing
  const both = new Set(reach.filter((r) => reach.some((o) => o.ref === r.ref && o.sign !== r.sign)).map((r) => r.ref)); return { reach: reach.filter((r) => !both.has(r.ref)), alias, is, pages: pages.size };
}
