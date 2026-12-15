// negators.mjs — A WORD THAT DENIES SAYS SO. The neural English reader marks "not" and "n't" negative and leaves "never" and "nowhere" unmarked, so
// "Wren never called Emric." was read as a call and "Who did Wren call?" was answered "Emric" (found 2026-12-08). Our own codec's treebank annotates
// which forms negate, per word class (Polarity=Neg / PronType=Neg; Panini grammar-ud negatorMark: a giver, no word typed here), and that mark is put on
// the row. A row that already carries one is left as read.
//   TYPED GAP: without the codec, or with one that annotates none, nothing is added.
export function denying(row, codec) {
  const feats = String(row?.feats ?? "_");
  if (feats.includes("Polarity=Neg") || feats.includes("PronType=Neg")) return row;
  const mark = codec?.negatorMark?.(row.form, row.upos);
  return mark ? { ...row, feats: feats === "_" || !feats ? mark : `${feats}|${mark}` } : row;
}
