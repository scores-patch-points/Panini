// asked-within.mjs: WHAT IS ASKED INSIDE "TELL ME ..." (2027-01-02). "Tell me who painted the Mona Lisa" asks who painted it; whatever looks things up wants the question at the top of the sentence, found "tell" there, and answered nothing.
// Read from the reader's marks alone, no word of any language: an order with the one who speaks as its receiver ("tell me"), or a question put to the one spoken to (the helper before "you"; a language that asks in another order is a typed gap) that names the one who speaks as its receiver too ("can you tell me"), on which hangs a stretch that opens with an asking word and runs to
// the end of the sentence. That stretch is the question. A question about the one who speaks or the one spoken to ("tell me what my cat is called") is no matter for looking up, and is left whole. TYPED GAPS: "do you know where ..." (built as "do you like what ...", which asks of you); "I want to know what ...", "I wonder who ..." tell of the speaker, and are left ("I know what ..." is built the same and asks nothing); one sentence only.
const has = (r, f) => String(r?.feats ?? "").split("|").includes(f), rel = (r) => String(r?.deprel ?? "").split(":")[0];
/** askedWithin(rows) -> the rows of the question inside, in their order and as they stood, or null */
export function askedWithin(rows) {
  const R = (rows ?? []).filter((r) => r.upos !== "PUNCT"), roots = R.filter((r) => r.head === 0), root = roots[0]; if (roots.length !== 1 || root.upos !== "VERB") return null;
  const on = (r) => R.filter((x) => x.head === r.id), mine = on(root), me = mine.some((r) => ["iobj", "obj", "obl"].includes(rel(r)) && has(r, "Person=1")), you = mine.find((r) => rel(r) === "nsubj" && has(r, "Person=2")), put = you && mine.some((r) => rel(r) === "aux" && r.id < you.id); // "can you tell", not "you can tell"
  if (!me || !has(root, "Mood=Imp") && !put) return null;
  const from = R.findIndex((r) => r.id > root.id && has(r, "PronType=Int")); if (from < 0) return null;
  const Q = R.slice(from), ids = new Set(Q.map((r) => r.id)), tops = Q.filter((r) => !ids.has(r.head)); // one whole thing hung on the telling, with more in it than the asking word
  return Q.length > 1 && !Q.some((r) => has(r, "Person=1") || has(r, "Person=2")) && tops.length === 1 && tops[0].head === root.id && !R.some((r) => !ids.has(r.id) && ids.has(r.head)) ? Q : null;
}
/** questionWithin(text, rows) -> the words of that question as they stand in `text`, closed as a question, or null */
export function questionWithin(text, rows) { const Q = askedWithin(rows); if (!Q) return null; let at = 0, a = -1, z = 0; for (const r of rows) { const i = text.indexOf(r.form, at); if (i < 0) return null; at = i + r.form.length; if (r.id === Q[0].id) a = i; if (r.id === Q.at(-1).id) z = at; } return a < 0 ? null : `${text.slice(a, z)}?`; }
