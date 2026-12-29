// feature-place.js — the PLACE a verbal word stands in, as the parse shows it: its own relation and the relations of what hangs from it.
// ONE definition, used to learn a language's verbal features from its treebank (build-featctx.mjs) and to read them back after a parse (ud-parser.js).
// A form met in this place takes what it took there; a form the treebank read more than one way, or never met, takes the reading weighed heaviest by its counts and the place; a form met only one way is weighed the same way where the table files its count, and otherwise left as the lexicon read it.
// No word and no language is named: UD's relation names are the universal vocabulary, and a language that has none of them simply learns a smaller place.
export const VERBAL = ["VerbForm", "Mood", "Tense", "Voice", "Aspect"];
const PLACED = /^(aux|cop|nsubj|csubj|expl|mark|obj)(:pass)?$/;
export const placeKey = (deprel, kidRels) => `${String(deprel).split(":")[0]}~${[...new Set(kidRels.filter((r) => PLACED.test(r)))].sort().join(",")}`;
/** misread(table, rows) -> [index of a token the tagger read as a common noun that has an auxiliary hanging from it]. UD attaches aux to verbs only; where the treebank names the place a verb's
 *  (>= 90% of at least 10 words) the tag was wrong, and the sentence is parsed again with it a verb ("What did Nadia water?" had "water" a noun and "Nadia" its compound). */
export function misread(table, rows) {
  if (!table?.uposAt) return [];
  const kids = new Map(); for (const r of rows) (kids.get(r.head) ?? kids.set(r.head, []).get(r.head)).push(r.deprel);
  return rows.flatMap((r, i) => { if (r.upos !== "NOUN") return []; const u = table.uposAt[placeKey(r.deprel, kids.get(r.id) ?? [])], n = u ? Object.values(u).reduce((a, b) => a + b, 0) : 0; return u && n >= 10 && (u.VERB ?? 0) / n >= 0.9 ? [i] : []; });
}
// WITTEN-BELL: counts c seen over a wider distribution p are trusted by their own number n against the T kinds they showed, n/(n+T). Nothing is typed in.
function over(c, p) {
  const T = Object.keys(c).length, n = Object.values(c).reduce((a, b) => a + b, 0), out = {};
  for (const v of new Set([...Object.keys(p), ...Object.keys(c)])) out[v] = ((c[v] ?? 0) + T * (p[v] ?? 0)) / (n + T);
  return out;
}
const shares = (c) => { const n = Object.values(c).reduce((a, b) => a + b, 0); return Object.fromEntries(Object.entries(c).map(([v, x]) => [v, x / n])); };
/** weigh(table, form, upos, place) -> {reading: weight}, or null when no ending of the form is held. HOW OFTEN each reading was taken: by every word of the class, then by each longer ending two or more
 *  forms share (table.end), then by the word itself (table.wordN), each step over the one before. The place multiplies by how much more it asks for the reading than the class does; it never decides alone. */
export function weigh(table, form, upos, place, ownLemma = false) {
  const all = table.end?.[`|${upos}`]; if (!all) return null;
  const base = shares(all), chars = [...String(form).toLowerCase()];
  let p = base, held = 0;
  // A WORD THAT IS ITS OWN LEMMA HAS NO ENDING TO READ: "sing" is not "pas-sing". Where the dictionary holds the form as a lemma and as no inflected form (ownLemma), it takes what the
  // forms that ARE their own lemma took in the trees (table.lemmaForm), not what the words that end like it took; the place weighs that as it weighs anything. A table without the count reads as before.
  const own0 = ownLemma ? table.lemmaForm?.[upos] : null;
  if (own0) { p = over(own0, p); held = 1; }
  else for (let k = 1; k <= chars.length; k++) { const c = table.end[`${chars.slice(-k).join("")}|${upos}`]; if (!c) break; p = over(c, p); held = k; }
  const own = table.wordN?.[`${chars.join("")}|${upos}`]; if (own) p = over(own, p);
  if (!held && !own) return null;
  const at = table.place?.[`${upos}|${place}`], q = at ? over(at, base) : base;
  return Object.fromEntries(Object.entries(p).map(([v, x]) => [v, base[v] ? (x * q[v]) / base[v] : 0]));
}
const heaviest = (among, w) => among.reduce((best, c) => ((w[c] ?? 0) > (w[best] ?? 0) ? c : best), among[0]);
/** applyPlace(table, rows, ownLemma?) -> rows with VERB/AUX features set from the word's place. rows: [{id,form,upos,feats(string),head,deprel}]. ownLemma: the places (from 0) of the words the dictionary holds as their own lemma and no inflected form (word-sorts.js), or null */
export function applyPlace(table, rows, ownLemma = null) {
  if (!table) return rows;
  const kids = new Map(); for (const r of rows) (kids.get(r.head) ?? kids.set(r.head, []).get(r.head)).push(r.deprel);
  return rows.map((r, at) => {
    if (!/^(VERB|AUX)$/.test(r.upos)) return r;
    const k = placeKey(r.deprel, kids.get(r.id) ?? []), w = `${String(r.form).toLowerCase()}|${r.upos}`;
    // met in this very place: what it took there. Otherwise, a form the treebank gave more than one reading takes, of ITS OWN readings, the one that place most often asks for.
    let v = table.form[`${w}|${k}`];
    // a form the treebank never met takes a reading its ENDING takes, weighed by how often it takes each (weigh), together with the place
    const unmet = table.form[`${w}|${k}`] == null && !(w in table.seen);
    // The form's own readings are not a fence: they are already in the weight (wordN, trusted by their number). "baked", met twice and only as a participle, still takes the finite reading in
    // a clause with a subject and an object ("Anna baked the bread"). English dev: 13 words gained, none lost.
    // a form met only ONE way is weighed too, where the table counts it (wordN): one sighting must not outvote the place ("chased", seen once as a passive
    // participle, in a clause with a subject and an object). A table that counts only the forms met two ways or more reads exactly as before.
    if (v == null && table.end && (table.word[w] || unmet || table.wordN?.[w])) { const wt = weigh(table, r.form, r.upos, k, unmet && !!ownLemma?.has(at)); if (wt) v = heaviest(table.wordN?.[w] ? Object.keys(wt) : table.word[w] ?? Object.keys(wt), wt); }
    // a table filed without counts: the readings of the last three letters, else two, chosen by place alone
    if (v == null && !table.end) {
      const f = String(r.form).toLowerCase(), own = table.word[w] ?? (unmet ? table.end3[`${f.slice(-3)}|${r.upos}`] ?? table.end2[`${f.slice(-2)}|${r.upos}`] : null), at = table.place[`${r.upos}|${k}`];
      if (own && at) v = heaviest(own, at);
    }
    if (v == null) return r;
    const have = r.feats && r.feats !== "_" ? Object.fromEntries(r.feats.split("|").map((x) => x.split("="))) : {};
    for (const n of table.verbal) delete have[n];
    v.split("|").forEach((x, i) => { if (x) have[table.verbal[i]] = x; });
    const feats = Object.keys(have).sort().map((n) => `${n}=${have[n]}`).join("|");
    return { ...r, feats: feats || "_" };
  });
}
