// lexicon-heads.mjs — WHAT THE HYPERLEXICON'S GIVER SAYS A NOUN IS, read by the reader. EXPLORATORY.
// Asked through the lexicon organ (organs/lexicon.js over the local English Wiktionary pack, CC BY-SA 4.0: adapters/text/wiktionary-pack.js#localLexicon;
// janus's door on loopback is not asked here). EVERY noun sense stays possible: each sense's gloss is parsed, and the noun at the root of that parse is
// what the sense says the word is ("A committee that leads or governs" -> committee). Never a pattern on the gloss. A "form of" sense follows its target.
// One further step: what the first sense of each of those head nouns says in turn. Nothing here decides who can be "she": the heads are handed on as clues.
// TYPED, named: two steps; a form-of chain of at most two. Nothing is written or learned.
export async function lexiconHeads({ zenodotus, rowsOf }) {
  const { pathToFileURL } = await import("node:url"), path = await import("node:path");
  const { localLexicon } = await import(pathToFileURL(path.join(zenodotus, "native/adapters/text/wiktionary-pack.js")).href);
  const lex = localLexicon("en"), parsed = new Map();
  const rootOf = (gloss) => {
    if (parsed.has(gloss)) return parsed.get(gloss);
    let h = null; try { const root = rowsOf(gloss).find((r) => String(r.deprel).split(":")[0] === "root"); if (root && /^(NOUN|PROPN|PRON|NUM)$/.test(root.upos)) h = String(root.lemma || root.form).toLowerCase(); } catch { /* a gloss the parser cannot read says nothing */ } // regex-ok: UD part-of-speech names
    parsed.set(gloss, h); return h;
  };
  const nouns = (w) => (lex.get(w) ?? []).filter((e) => e.pos === "noun").flatMap((e) => e.senses);
  const first = new Map(); // word -> { heads: [head per sense, in the dictionary's order] }
  async function ready(words) {
    let todo = [...new Set(words)].filter((w) => !first.has(w));
    for (let depth = 0; depth < 3 && todo.length; depth++) {
      await lex.want(todo);
      todo = [...new Set(todo.flatMap((w) => nouns(w).map((s) => s.of).filter(Boolean)))].filter((w) => !lex.get(w));
    }
    if (!lex.giver) throw new Error("the local lexicon gave no answer: is the Wiktionary pack on this machine?");
    const headsOf = (w, d = 0) => nouns(w).flatMap((s) => (s.of && d < 2 ? headsOf(s.of, d + 1).slice(0, 1) : s.gloss ? [rootOf(s.gloss)] : [])).filter(Boolean);
    const asked = [...new Set(words)].filter((w) => !first.has(w));
    for (const w of asked) first.set(w, headsOf(w));
    const next = [...new Set(asked.flatMap((w) => first.get(w)))].filter((w) => !first.has(w));
    await lex.want(next);
    for (const w of next) first.set(w, headsOf(w));
  }
  /** of(word) -> { first: head of the first sense, all: heads of every sense, further: what those heads' first senses say } | null */
  const of = (w) => {
    const h = first.get(w); if (!h?.length) return null;
    const all = [...new Set(h)];
    return { first: h[0], all, further: [...new Set(all.map((x) => first.get(x)?.[0]).filter(Boolean))] };
  };
  return { ready, of, get giver() { return lex.giver; } };
}
