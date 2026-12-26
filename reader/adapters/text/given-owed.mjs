// given-owed.mjs: IS SOMEBODY ALREADY KNOWN OWED BY THIS WORD? (2026-12-25). For one word that could point back ("she", "the temple", a doer no word says), the share of such words that have an earlier one in
// their text: a counted belief from the word's own form and the word itself. It NEVER looks at what stands before: whom the word is on, and how likely it is on nobody, is points-back.js's to say.
// One recipe for every language; no language and no word is named here. The table is handed in (scripts/build-given-owed.mjs makes it); with none, the answer is a typed gap.
//   givenKey(m)                  m: a word as points-back.js::pointingWords gives it -> { sort, form, mods, part, word }
//   givenOwed(table, lang, key)  { share, form, adds, n, counted }: log-odds(share) = log-odds(the form) + what this word adds
const logit = (p) => Math.log(p / (1 - p)), sigmoid = (x) => 1 / (1 + Math.exp(-x)), clamp = (p) => Math.min(1 - 1e-4, Math.max(1e-4, p));   // a declared floor: no share is ever nought or one
export const LEVELS = Object.freeze(["sort", "form", "mods", "part"]);
export function givenKey(m) { const mods = `${m.t}|${m.mods ? Math.min(2, m.mods.length) : 0}`; return { sort: m.sort, form: m.t, mods, part: `${mods}|${m.role}`, word: `${m.sort}:${m.r.lemma}` }; }
/** the form's share, backed off (Witten-Bell). A language that was counted starts from what all languages do with this sort of word; one that was not goes all the way down on all languages together */
export function formShare(T, lang, key) {
  const step = (p, c) => { if (!c) return p; const k = (c[0] > 0) + (c[0] < c[1]); return (c[0] + k * p) / (c[1] + k); }, L = T.languages[lang]; let p = T.all.share;
  for (const l of L ? ["sort"] : LEVELS) p = step(p, T.all[l][key[l]]);
  if (L) for (const l of LEVELS) p = step(p, L[l][key[l]]);
  return clamp(p);
}
export function givenOwed(T, lang, key) {
  if (!T) return { gap: "no_given_owed_table" };
  const L = T.languages[lang], form = formShare(T, lang, key), w = L?.word[key.word] ?? null, adds = w ? w[0] : L ? T.unseen : 0;
  return { share: sigmoid(logit(form) + adds), form, adds, n: w ? w[1] : 0, counted: !!L };
}
export { logit, sigmoid };
