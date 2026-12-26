// word-denial.js: A WORD THAT IS DENIED IN ITS OWN LETTERS (2026-12-26). Many languages write "not" into the word (Czech "nevím", Latvian "nestrādājam", Turkish "yapmadım", Persian "نخواندم"). The parser's word
// list keeps one reading of a form and gives an unmet form what one short ending took, so such denials were often lost. The trees count, for every form of a class, how often it stood with no polarity, positive
// and denied (tables/word-denial.json, scripts/build-word-denial.mjs), and the same by the verb form. Here the counts are added up by a form's last one to four and first one to three letters (the tagger's own
// lengths), and the heaviest reading stands: the class's shares, each longer ending over the shorter, the form's own counts over those, times how much more the first letters and the verb form ask for a reading
// than the class does. One way for every language in the table; no language, word or ending is named. A class the trees never deny a word in is left as it was read, and nothing but Polarity is ever set.
export const READINGS = ["", "Pos", "Neg"], LAST = 4, FIRST = 3, VERBS = ["VERB", "AUX"];
/** letters(form) -> { word, last: [the last 1..4 letters], first: [the first 1..3 letters] }, each only of a longer word */
export function letters(form) {
  const word = String(form).toLowerCase(), chars = [...word], last = [], first = [];
  for (let n = 1; n <= LAST && chars.length > n; n++) last.push(chars.slice(-n).join(""));
  for (let n = 1; n <= FIRST && chars.length > n; n++) first.push(chars.slice(0, n).join(""));
  return { word, last, first };
}
const sum = (c) => c[0] + c[1] + c[2], shares = (c) => c.map((x) => x / sum(c));
// WITTEN-BELL, as feature-place.js: counts over a wider distribution are trusted n in n + the kinds they showed
const over = (c, p) => { const n = sum(c), kinds = c.filter((x) => x > 0).length; return c.map((x, i) => (x + kinds * p[i]) / (n + kinds)); };
const split = (key) => { const at = key.lastIndexOf("|"); return [key.slice(0, at), key.slice(at + 1)]; };
const add = (map, key, c) => { const m = map.get(key); if (!m) map.set(key, [...c, 1]); else { for (let i = 0; i < 3; i++) m[i] += c[i]; m[3]++; } };
/** prepareDenial(entry) -> the entry with its counts added up by class and by letters (an ending only one form has says no more than the form does, and is left out) */
export function prepareDenial(entry) {
  if (!entry?.word) return null;
  const classes = new Map(), last = new Map(), first = new Map();
  for (const [key, c] of Object.entries(entry.word)) { const [form, upos] = split(key), L = letters(form); add(classes, upos, c); for (const e of L.last) add(last, `${e}|${upos}`, c); for (const e of L.first) add(first, `${e}|${upos}`, c); }
  const shared = (m) => new Map([...m].filter(([, c]) => c[3] >= 2).map(([k, c]) => [k, c.slice(0, 3)]));
  return { classes: new Map([...classes].map(([k, c]) => [k, c.slice(0, 3)])), last: shared(last), first: shared(first), word: entry.word, verbForm: entry.verbForm ?? {} };
}
/** weighDenial(T, form, upos, verbForm) -> [no polarity, positive, denied] weights, or null for a class the table does not hold. verbForm: the row's VerbForm ("" for none), null for a class that is no verb */
export function weighDenial(T, form, upos, verbForm = null) {
  const all = T.classes.get(upos); if (!all) return null;
  const L = letters(form), base = shares(all), key = `${L.word}|${upos}`, own = Object.hasOwn(T.word, key) ? T.word[key] : null; let p = base;
  for (const e of L.last) { const c = T.last.get(`${e}|${upos}`); if (!c) break; p = over(c, p); }
  if (own) p = over(own, p);
  let q = null; for (const e of L.first) { const c = T.first.get(`${e}|${upos}`); if (!c) break; q = over(c, q ?? base); }
  const f = verbForm == null ? null : T.verbForm[`${upos}|${verbForm}`], asks = [...(q ? [q] : []), ...(f ? [over(f, base)] : [])];
  return p.map((x, i) => asks.reduce((w, a) => (base[i] ? (w * a[i]) / base[i] : 0), base[i] ? x : 0));
}
/** deniedWords(T, rows) -> the rows, Polarity set as the letters weigh it. T: prepareDenial's, or null (the rows as they are) */
export function deniedWords(T, rows) {
  if (!T) return rows;
  return rows.map((r) => {
    const feats = r.feats && r.feats !== "_" ? String(r.feats).split("|") : [], value = (n) => feats.find((f) => f.startsWith(`${n}=`))?.slice(n.length + 1) ?? "";
    const w = weighDenial(T, r.form, r.upos, VERBS.includes(r.upos) ? value("VerbForm") : null); if (!w) return r;
    const v = READINGS[w.indexOf(Math.max(...w))]; if (v === value("Polarity")) return r;
    const kept = feats.filter((f) => !f.startsWith("Polarity=")); if (v) kept.push(`Polarity=${v}`);
    return { ...r, feats: kept.sort().join("|") || "_" };
  });
}
