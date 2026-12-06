// near-parse.mjs — LAYER ZERO OF THE READER: what the nearest remembered parses say about a word, before any parser runs.
// A remembered parse is a sentence somebody read well (a treebank's, or Stanza's, kept with its rows). For a word in a new sentence, the remembered words that stood in the
// same place (its own letters, its tag, the tags on either side) vote on how it hung: which relation, and how far to its head (−n left, +n right, 0 the root). The vote is a
// PRIOR, not a parse: it nominates, and a parser or Stanza judges. Where the prior and a parser disagree, that is surprise, and it decides who is asked next.
//   const ix = newIndex(); addSentence(ix, rows);  priorOf(ix, forms, tags) -> per word { rel, off, share, n, level } | null
// DECLARED, typed in: how far a head may be before it is "far" (CLAMP), and how few remembered words may stand for a prior (MIN). Nothing is matched against a spelling list.
export const DIALS = Object.freeze({ clamp: 6, min: 3 });
const base = (d) => String(d ?? "").split(":")[0];
const lw = (w) => (/\d/.test(w) ? w.replace(/\d/g, "#") : w).toLowerCase();
const move = (id, head, rel) => (head === 0 ? "root|0" : `${base(rel)}|${Math.max(-DIALS.clamp, Math.min(DIALS.clamp, head - id))}`);
const keys = (forms, tags, i) => { const t = tags[i], l = tags[i - 1] ?? "^", r = tags[i + 1] ?? "$", l2 = tags[i - 2] ?? "^", r2 = tags[i + 2] ?? "$"; return [`3|${lw(forms[i])}|${t}|${l}|${r}`, `2|${t}|${l2}|${l}|${r}|${r2}`, `1|${t}|${l}|${r}`, `0|${t}|${l}`]; };
export const newIndex = () => ({ m: new Map(), sentences: 0, words: 0 });
/** addSentence(ix, rows) — rows are { form, upos, head, deprel } in order, ids 1..n */
export function addSentence(ix, rows) {
  const forms = rows.map((r) => r.form), tags = rows.map((r) => r.upos); ix.sentences++;
  for (let i = 0; i < rows.length; i++) { const mv = move(i + 1, rows[i].head, rows[i].deprel); ix.words++;
    for (const k of keys(forms, tags, i)) { let c = ix.m.get(k); if (!c) ix.m.set(k, (c = new Map())); c.set(mv, (c.get(mv) ?? 0) + 1); } }
}
/** priorOf(ix, forms, tags) -> for each word the vote of the most specific place with at least DIALS.min remembered words */
export function priorOf(ix, forms, tags) {
  return forms.map((_, i) => {
    const ks = keys(forms, tags, i);
    for (let lv = 0; lv < ks.length; lv++) { const c = ix.m.get(ks[lv]); if (!c) continue; let n = 0, top = null, tn = 0; for (const [mv, k] of c) { n += k; if (k > tn) { tn = k; top = mv; } } if (n >= DIALS.min) { const [rel, off] = top.split("|"); return { rel, off: +off, share: tn / n, n, level: 3 - lv, move: top }; } }
    return null;
  });
}
/** movesOf(rows) -> the same coding for a parser's rows, so a parser and the prior can be compared word by word */
export const movesOf = (rows) => rows.map((r, i) => move(i + 1, r.head, r.deprel));
