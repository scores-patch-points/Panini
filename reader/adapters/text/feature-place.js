// feature-place.js — the PLACE a verbal word stands in, as the parse shows it: its own relation and the relations of what hangs from it.
// ONE definition, used to learn a language's verbal features from its treebank (build-featctx.mjs) and to read them back after a parse (ud-parser.js).
// A form met in this place takes what it took there; a form the treebank read more than one way takes, of its OWN readings, the one the place most often asks for; any other form is left as the lexicon read it.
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
/** applyPlace(table, rows) -> rows with VERB/AUX features set from the word's place. rows: [{id,form,upos,feats(string),head,deprel}] */
export function applyPlace(table, rows) {
  if (!table) return rows;
  const kids = new Map(); for (const r of rows) (kids.get(r.head) ?? kids.set(r.head, []).get(r.head)).push(r.deprel);
  return rows.map((r) => {
    if (!/^(VERB|AUX)$/.test(r.upos)) return r;
    const k = placeKey(r.deprel, kids.get(r.id) ?? []), w = `${String(r.form).toLowerCase()}|${r.upos}`;
    // met in this very place: what it took there. Otherwise, a form the treebank gave more than one reading takes, of ITS OWN readings, the one that place most often asks for.
    let v = table.form[`${w}|${k}`];
    // a form the treebank never met takes the readings its ENDING takes (the last three letters, else two), the lexicon's own back-off, now chosen by place
    const f = String(r.form).toLowerCase(), own = table.word[w] ?? (table.form[`${w}|${k}`] == null && !(w in table.seen) ? table.end3[`${f.slice(-3)}|${r.upos}`] ?? table.end2[`${f.slice(-2)}|${r.upos}`] : null), at = table.place[`${r.upos}|${k}`];
    if (v == null && own && at) v = own.reduce((best, c) => ((at[c] ?? 0) > (at[best] ?? 0) ? c : best), own[0]);
    if (v == null) return r;
    const have = r.feats && r.feats !== "_" ? Object.fromEntries(r.feats.split("|").map((x) => x.split("="))) : {};
    for (const n of table.verbal) delete have[n];
    v.split("|").forEach((x, i) => { if (x) have[table.verbal[i]] = x; });
    const feats = Object.keys(have).sort().map((n) => `${n}=${have[n]}`).join("|");
    return { ...r, feats: feats || "_" };
  });
}
