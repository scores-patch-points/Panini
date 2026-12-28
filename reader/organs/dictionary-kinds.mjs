// reader/organs/dictionary-kinds.mjs — WHAT KIND THE DICTIONARY SAYS A THING IS: a goat is "Any ruminant of the genus", so a goat is a ruminant. Read two ways, both the
// dictionary's own: the noun a definition is about (the reader's parse of it: the head, and what stands beside it), and the broader words the entry lists.
// DECLARED: the first noun entry of a word, and in it the first meaning with the meanings the dictionary files under that one ("goat" the animal; not "a lecherous man",
// which it files apart). A definition the parse does not head with a noun gives none from its wording. Each comes with the definition it was read from.
const BESIDE = new Set(["conj", "appos", "parataxis"]);

/** kindsOfWord(word, { resolve, rowsOf }) → [{ is, gloss, tags, by }] ; resolve(word) → the dictionary's entry, rowsOf(text) → UD rows */
export function kindsOfWord(word, { resolve, rowsOf }) {
  const entry = (resolve(word)?.entries ?? []).find((e) => e.p === "noun"), senses = (entry?.s ?? []).filter((s) => s.g?.length), out = new Map();
  for (const s of senses.filter((s) => s.g[0] === senses[0].g[0])) {
    const gloss = s.g.at(-1), add = (is, by) => { const k = String(is).toLowerCase(); if (k !== word && !out.has(k)) out.set(k, { is: k, gloss, tags: s.tags ?? [], by }); };
    const rows = rowsOf(gloss), root = rows.find((r) => r.head === 0);
    if (root?.upos === "NOUN") for (const r of [root, ...rows.filter((r) => r.head === root.id && BESIDE.has(String(r.deprel).split(":")[0]))]) if (r.upos === "NOUN") add(r.lemma, "the definition");
    for (const h of s.hyper ?? []) if (typeof h === "string") add(h, "the dictionary's broader word");
  }
  return [...out.values()];
}

/** kindClosure(words, deps) → { word: kinds } for these words and every kind above them, so that whoever asks need ask once */
export function kindClosure(words, deps) {
  const got = {}, todo = [...words];
  while (todo.length) { const w = todo.pop(); if (Object.hasOwn(got, w)) continue; got[w] = kindsOfWord(w, deps); for (const k of got[w]) if (!Object.hasOwn(got, k.is)) todo.push(k.is); }
  return got;
}
