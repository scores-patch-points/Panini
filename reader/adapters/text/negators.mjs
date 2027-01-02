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

// ── WHERE A DENIAL LANDS. The mark says a word denies; the grammar says whether it is the CLAUSE that is denied. Older read-off, same rules of evidence: Zenodotus
// native/adapters/text/negation-read.js (no word of a language typed; a scope that cannot be placed is not guessed).
const has = (r, f) => String(r?.feats ?? "").split("|").includes(f), dep = (r) => String(r?.deprel ?? "").split(":")[0];
export const denies = (r) => has(r, "Polarity=Neg") || has(r, "PronType=Neg");
const drop = (r) => ({ ...r, feats: String(r.feats).split("|").filter((f) => f !== "Polarity=Neg" && f !== "PronType=Neg").join("|") || "_" });
const add = (r, f) => ({ ...r, feats: [...String(r.feats ?? "").split("|").filter((x) => x && x !== "_" && !x.startsWith("PronType=")), f].sort().join("|") });
const NOMINAL = new Set(["NOUN", "PROPN", "PRON"]), CLOSED = new Set(["PRON", "DET", "ADV", "NUM"]), POS = { PRON: ["pron"], DET: ["det", "pron"], ADV: ["adv"], NOUN: ["pron", "det"], NUM: ["num", "pron"], ADJ: ["det", "adj"] };

/** the dictionary on closed-class words: whether one denies, and what it ranges over ("none": "Not any of a given number"; "nobody": "Not any person"). A giver beside the codec.
 *  codec: { negatorMark }, lexicon: { want, get } (wiktionary-pack.js). Nothing is looked up that `want` was not asked for first. */
export function closedWords({ codec = null, lexicon = null } = {}) {
  const gloss = (word, upos, hop = 0) => {
    const e = (lexicon?.get?.(String(word).toLowerCase()) ?? []).find((x) => (POS[upos] ?? []).includes(x.pos)); const s = e?.senses?.find((x) => x.gloss || x.of);
    return s?.gloss ?? (s?.of && hop < 2 ? gloss(s.of, upos, hop + 1) : null);
  };
  const words = (g) => String(g ?? "").toLowerCase().split(/[^\p{L}]+/u).filter(Boolean);
  const pairs = (rows) => rows.flatMap((r, i) => { const n = rows[i + 1]; return n?.id === r.id + 1 && ((r.upos === "ADV" && n.upos === "ADV") || (r.upos === "DET" && n.upos === "PRON")) ? [`${r.form} ${n.form}`.toLowerCase()] : []; });
  const opens = (w) => !!w && ["PART", "DET"].some((p) => codec?.negatorMark?.(w, p));   // the definition's own first word, judged by the codec
  // a piece of a definition that is adverbs and then a denying word: "almost not" (hardly), "probably not" (scarcely), "almost never" (hardly ever). "If not" (else) is no such piece
  const adverb = (w) => (lexicon?.get?.(w) ?? []).some((x) => x.pos === "adv"), ends = (g) => String(g ?? "").toLowerCase().split(/[,;:.()]/u).map(words).some((c) => c.length > 1 && (opens(c.at(-1)) || codec?.negatorMark?.(c.at(-1), "ADV")) && c.slice(0, -1).every(adverb)); // regex-ok: the marks a dictionary parts its meanings with
  return {
    want: (rows) => lexicon?.want?.([...new Set([...pairs(rows), ...rows.filter((r) => CLOSED.has(r.upos) || (r.upos === "NOUN" && !has(r, "Number=Plur"))).map((r) => String(r.lemma).toLowerCase())])]),
    // two adverbs that are one word of their own ("no longer": the dictionary has it, and says it denies)
    together: (a, b) => { const g = gloss(`${a.form} ${b.form}`, "ADV"); return opens(words(g)[0]) || ends(g); },
    // "than": its first meaning as a joining word is to introduce a comparison
    compares: (r) => ["conj", "prep"].some((pos) => words((lexicon?.get?.(String(r.form).toLowerCase()) ?? []).find((x) => x.pos === pos)?.senses?.find((x) => x.gloss)?.gloss).some((w) => w === "comparison" || w === "comparisons")),
    negates: (w) => opens(w),
    joined: (a, b) => !!gloss(`${a.form} ${b.form}`, "ADV"),
    almost: (r) => r.upos === "ADV" && !(lexicon?.closed && !lexicon.get(String(r.lemma).toLowerCase())) && ends(gloss(r.lemma, "ADV")),
    // a noun is asked only about its use as a pronoun, and only where nothing determines it ("None of the players", never "a none")
    // a word with no pronoun or determiner entry has no such definition: not looked up
    denies: (r, rows) => !(lexicon?.closed && !lexicon.closed.has(String(r.lemma).toLowerCase())) && (["PRON", "DET"].includes(r.upos) || (r.upos === "NOUN" && !rows.some((k) => k.head === r.id && dep(k) === "det"))) && opens(words(gloss(r.lemma, r.upos))[0]),
    // person | thing: the two kinds a pronoun's definition names; anything else is not said
    // "no one" is an entry of its own
    rangeOf: (r, before = null) => { const w = words((before && gloss(`${before.form} ${r.form}`, r.upos)) || gloss(r.lemma, r.upos)); return w.some((x) => x === "person" || x === "people") ? "person" : w.includes("thing") ? "thing" : null; },
  };
}

/** whole(rows, r) -> the noun a counting word ranges over ("three of the students", "none of the files"), or null */
export function whole(rows, r) {
  if (NOMINAL.has(r.upos) && !denies(r) && r.upos !== "PRON") return null;
  return rows.find((k) => k.head === r.id && k.id > r.id && ["nmod", "obl"].includes(dep(k)) && NOMINAL.has(k.upos) && rows.some((c) => c.head === k.id && dep(c) === "case")) ?? null;
}

/** denyingRows(rows, { codec, words, helped }) -> the rows with every negator marked, and the mark only where it denies its clause.
 *  helped: this language denies a finite verb only through a helper ("did not sign"), so "not" straight before one denies a word, not the clause ("not only signed"). */
export function denyingRows(rows, { codec = null, words = null, helped = false } = {}) {
  const out = rows.map((r) => { const d = denying(r, codec); return denies(d) || dep(r) === "discourse" || !words?.denies(r, rows) ? d : add(d, "PronType=Neg"); });
  const at = new Map(out.map((r, i) => [r.id, i])), of = (id) => out[at.get(id)], kids = (r) => out.filter((k) => k.head === r.id), set = (r, v) => { out[at.get(r.id)] = v; };
  // AN ADVERB THAT DENIES BY ITS DEFINITION (reading/defined-adverbs): "no longer", where neither word alone is marked; "hardly". It denies its clause where it hangs on what the clause says, or on one taking part ("hardly anyone came").
  // "No more than a pound": the two have more beneath them, and are not that word. "She had hardly sat down when the phone rang": the sitting was done. Typed gaps: "scarcely did he know" beside another clause; a language other than English.
  for (const r of out.filter((x) => x.upos === "ADV" && !denies(x) && dep(x) === "advmod")) {
    const first = out[at.get(r.id) - 1], pair = first?.head === r.id && ["ADV", "DET", "PART"].includes(first.upos) && kids(r).length === 1 && !(out[at.get(r.id) + 1] && words?.compares?.(out[at.get(r.id) + 1])) && words?.together({ ...first, upos: "ADV" }, r); if (!pair && (kids(r).length || !words?.almost?.(r))) continue;
    const h = of(r.head), said = h && (kids(h).some((k) => ["nsubj", "cop", "csubj"].includes(dep(k))) || dep(h) === "root"), part = h && ["PRON", "DET"].includes(h.upos) && h.id === r.id + 1; if (!said && !part) continue;
    if (!pair && said && out.some((k) => k.id > h.id && dep(k) === "advcl" && out.find((x) => x.id > r.id && x.head === k.id)?.upos === "ADV")) continue;
    set(r, add(r, "Polarity=Neg")); if (pair && denies(first)) set(first, drop(first));
  }
  // "Not only children play", "not just Peter signed it": before the subject, with no helper, "not" narrows with the adverb after it. "Not even Tom" is a word of its own, and denies; in "not very many" the adverb goes with "many"
  if (helped && words?.joined) for (const r of out.filter((x) => denies(x) && x.upos === "PART" && dep(x) === "advmod")) { const b = out[at.get(r.id) + 1], h = of(r.head); if (!h || b?.upos !== "ADV" || (b.head !== r.head && r.head !== b.id) || words.joined(r, b)) continue;
    let v = h; for (let k = 0; k < 4 && v && !kids(v).some((x) => dep(x) === "nsubj"); k++) v = of(v.head); const s = v && kids(v).find((x) => dep(x) === "nsubj"); if (s && r.id < s.id && !kids(v).some((x) => ["aux", "cop"].includes(dep(x)) && x.id < s.id)) set(r, drop(r)); }
  // "No doubt he signed": the two are an adverb of their own, and what it means does not deny. "No doubt remained" has it for its subject, "there is no doubt" says it
  if (words?.joined) for (const r of out.filter((x) => denies(x) && dep(x) === "det")) { const h = of(r.head); if (!h || h.upos !== "NOUN" || h.id !== r.id + 1 || out.some((x) => x.id < r.id && x.upos !== "PUNCT") || !words.joined(r, h) || words.together(r, h)) continue;
    if (dep(h) === "root" ? kids(h).some((x) => ["cop", "aux", "expl", "nsubj"].includes(dep(x))) || !kids(h).some((x) => x.upos === "VERB" || kids(x).some((y) => dep(y) === "nsubj")) : dep(h) === "nsubj" && !kids(of(h.head)).some((x) => x.id !== h.id && dep(x) === "nsubj")) continue; set(r, drop(r)); }
  // "No sooner had she left", "no faster than the bus": "no" on an adverb that makes no denying word with it says how much, not that it was not
  for (const r of out.filter((x) => denies(x) && x.upos === "DET")) { const h = of(r.head); if (h?.upos === "ADV" && h.id === r.id + 1 && !denies(h)) set(r, drop(r)); }
  for (const r of [...out].filter(denies)) {
    const h = of(r.head); if (!h) continue;
    if (helped && r.upos === "PART" && dep(r) === "advmod" && r.id < h.id && h.upos === "VERB" && has(h, "VerbForm=Fin") && !kids(h).some((k) => ["aux", "cop"].includes(dep(k)) || (dep(k) === "nsubj" && k.id > r.id && k.id < h.id))) { set(r, drop(r)); continue; }
    // "Nobody but Lincoln": a bare negative joined to one that is not. "Nobody and nothing" denies still
    if (["nsubj", "obj"].includes(dep(r)) && !["DET"].includes(r.upos)) {
      const other = kids(r).find((k) => dep(k) === "conj" && kids(k).concat(kids(r)).some((c) => dep(c) === "cc")) ?? (kids(h).some((c) => dep(c) === "cc" && c.id > r.id && c.id < h.id) ? kids(h).find((k) => k.id !== r.id && dep(k) === dep(r)) : null);
      if (other && !denies(other) && !kids(other).some(denies)) { set(r, drop(r)); for (const d of kids(r).filter((k) => dep(k) === "det" && denies(k))) set(d, drop(d)); continue; }
    }
    // "Not one senator opposed it": not on the one of a single thing taking part denies it of any
    const n = h.upos === "NUM" && dep(h) === "nummod" && r.id === h.id - 1 ? of(h.head) : null;
    if (n && has(n, "Number=Sing") && ["nsubj", "obj", "iobj"].includes(dep(n))) { set(n, add(n, "PronType=Neg")); continue; }
    if (r.upos === "ADV" && h.upos === "ADV" && r.id === h.id - 1 && words?.together(r, h)) { set(h, add(h, "Polarity=Neg")); continue; }
    // "At no time did the guard stamp it": a negative phrase, then the helper before its subject. "With no fuss he signed" does not turn round, and does not deny
    const v = dep(r) === "det" && dep(h) === "obl" ? of(h.head) : null;
    if (v) { const aux = kids(v).find((k) => ["aux", "cop"].includes(dep(k))), s = kids(v).find((k) => dep(k) === "nsubj"); if (aux && s && h.id < aux.id && aux.id < s.id && !rows.some((x) => x.form.includes("?"))) set(h, add(h, "PronType=Neg")); }
  }
  return out;
}

// ── A SECOND WITNESS, FOR ANY LANGUAGE: ITS DEFINITION. Many treebanks never mark which words deny (Danish "ingen", Afrikaans "niemand"), so "no one shall be held in slavery" was read as if someone shall (found 2026-12-29: 30 of 51 bans
// in the Declaration, 17 languages). The dictionary says what such a word is in English ("no one, nobody"), and whether THAT word denies is the English codec's to say. No word of any language is typed here.
//   Only small words are asked (a pronoun, determiner, adverb or particle), only by their first meaning, and only by the word it opens with: "no matter who" and "not only" are longer than their first word, and are not denials.
//   TYPED GAPS: a word the dictionary does not hold; a denial built into a longer word; which of two readings a word has where its first meaning is not the one meant.
const SMALL = { PRON: ["pron", "det"], DET: ["det", "pron", "adj"], ADV: ["adv", "particle"], PART: ["particle", "adv"], AUX: ["particle", "adv", "verb"], INTJ: ["particle", "adv"] };
/** definedDenials({ lexicon, english }) -> (row) => "Polarity=Neg" | "PronType=Neg" | null. lexicon: this language's (wiktionary-pack.js readyLexicon); english: the English codec's negatorMark */
export function definedDenials({ lexicon, english }) {
  const had = new Map(), says = (w) => ["PRON", "DET", "PART", "ADV"].map((p) => english(w, p)).find(Boolean) ?? null;
  // a small word entered only as a form of another ("nessun" of "nessuno", "keine" of "kein") is defined where that one is; one with a meaning of its own beside it is not taken so
  const ask = (word, upos, hops = 2) => { const E = (lexicon.get(word) ?? []).filter((x) => SMALL[upos].includes(x.pos)), g = E[0]?.senses?.find((s) => s.gloss)?.gloss, of = E.some((x) => x.senses?.some((s) => s.gloss)) ? null : E[0]?.senses?.find((s) => s.of)?.of; if (!g) return of && hops ? ask(String(of).toLowerCase(), upos, hops - 1) : null; const first = String(g).toLowerCase().split(/[,;:(]/u)[0].trim(); return says(first) ?? (first === "no one" ? says("nobody") : null); };
  return (r) => { if (!SMALL[r.upos]) return null; const k = `${r.form}\t${r.lemma}\t${r.upos}`; if (!had.has(k)) { const m = ask(String(r.form).toLowerCase(), r.upos) ?? ask(String(r.lemma).toLowerCase(), r.upos); had.set(k, m && (["PRON", "DET"].includes(r.upos) ? "PronType=Neg" : "Polarity=Neg")); } return had.get(k); };
}

/** denialOf(sents, { learn, lexicon, english }) -> { deny, denyBy, denySelf, open, marked, sents } | null: HOW A LANGUAGE DENIES A CLAUSE, where its trees never mark the word it does it with. The reader knew "niet" for a denial by its definition
 *  and the grammar did not, so "no" could not be said in 22 of 81 languages (found 2027-01-02). learn: eot-realize.js learnConstructions; lexicon, english: as for definedDenials. The rows handed in are not changed.
 *  Only a word defined as English's denying PARTICLE is taken ("not"): "never" denies and says when besides, and Turkish came out with "asla", Latvian with "nekad". Only where it hangs on what the sentence itself says: Welsh "na" denies in
 *  the clauses under it. A word with no dictionary form is not taken.
 *  TYPED GAPS: a denial the verb carries; a language whose trees hang the word elsewhere; of two words that deny, the dictionary may hold only one as "not" (French "pas"). */
export function denialOf(sents, { learn, lexicon, english }) {
  const not = definedDenials({ lexicon, english: (w, p) => (p === "PART" ? english(w, p) : null) }); let marked = 0;
  const put = (where) => sents.map((s) => { const root = s.tokens.find((t) => t.head === 0)?.id; return { ...s, tokens: s.tokens.map((t) => { const f = String(t.feats ?? "_"); if (!where(t, root) || !t.lemma || t.lemma === "_" || f.includes("Polarity=Neg") || String(t.deprel).split(":")[0] === "discourse" || not(t) !== "Polarity=Neg") return t; marked++; return { ...t, feats: [...f.split("|").filter((x) => x && x !== "_"), "Polarity=Neg"].sort().join("|") }; }) }; });
  const S = put((t, root) => t.head === root), n = marked; if (!n) return null; const C = learn(S); if (!C.deny) return null;
  return { deny: C.deny, denyBy: C.denyBy, denySelf: C.denySelf, open: C.open, marked: n, sents: put(() => true) }; // sents: the word marked wherever it stands. The forms are learnt from these, so a form is filed under the marks it is asked for by (Welsh "ni", "nid" before a vowel, was filed under none and never found)
}

// ── "HARDLY" AND "NOT ONLY", IN ANY LANGUAGE (reading/defined-adverbs). "Kaum" is defined as "barely, hardly", and that "hardly" denies is English's to say (closedWords almost). It lands as in English: on what the clause says, and not where
// another clause hangs on that after it ("had hardly sat down when"). A denying word joined with an adverb, or before one that hangs on a noun, narrows ("non seulement", "niet alleen Piet"), unless the dictionary has the two as one that denies ("nicht einmal": "not even").
//   TYPED GAPS: a word whose first meaning is another ("mal": "badly"); "nicht nur" where the parser hangs "nur" on the verb; a clause of cause after "hardly".
/** landsElsewhere({ lexicon, words }) -> (rows) => rows. lexicon: this language's; words: English's closedWords */
export function landsElsewhere({ lexicon, words }) {
  const row = (w, upos) => ({ form: w, lemma: w, upos }), pieces = (w) => { const g = (lexicon.get(w) ?? []).filter((x) => ["adv", "particle", "phrase", "conj"].includes(x.pos)).flatMap((x) => x.senses ?? []).find((x) => x.gloss)?.gloss; return String(g ?? "").toLowerCase().split(/[,;:()]/u).map((x) => x.trim()).filter(Boolean); }; // regex-ok: the marks a dictionary parts its English words with
  const almost = (w) => pieces(w).some((x) => words.almost(row(x, "ADV"))), twoDeny = (w) => pieces(w).some((x) => { const t = x.split(" "); return t.length === 2 && words.negates(t[0]) && (words.joined(row(t[0]), row(t[1])) || words.together(row(t[0]), row(t[1]))); });
  return (rows) => { const out = [...rows], at = new Map(out.map((r, i) => [r.id, i])), of = (id) => out[at.get(id)], kids = (r) => out.filter((k) => k.head === r.id), set = (r, v) => { out[at.get(r.id)] = v; }, subject = (v) => kids(v).find((x) => dep(x) === "nsubj");
    const joinedWith = (r) => { const n = out[at.get(r.id) + 1]; return n?.head === r.id && dep(n) === "fixed" ? n : null; }, said = (h) => dep(h) === "root" || kids(h).some((k) => ["nsubj", "cop", "csubj"].includes(dep(k)));
    for (const r of rows) { const h = of(r.head), n = joinedWith(r), w = (n ? `${r.form} ${n.form}` : r.form).toLowerCase(); if (!h || denies(r) || !(n ? ["advmod", "dep", "obl", "cc"].includes(dep(r)) : r.upos === "ADV" && dep(r) === "advmod")) continue;
      if (n && twoDeny(w)) { set(r, add(r, "Polarity=Neg")); continue; } if (said(h) && almost(w) && !out.some((k) => dep(k) === "advcl" && k.id > h.id)) set(r, add(r, "Polarity=Neg")); }
    for (const r of rows) { if (!denies(of(r.id)) || !["PART", "ADV"].includes(r.upos)) continue; const n = out[at.get(r.id) + 1]; if (!n || twoDeny(`${r.form} ${n.form}`.toLowerCase())) continue; let v = of(r.head); for (let k = 0; k < 4 && v && !subject(v); k++) v = of(v.head); const s = v && subject(v); if (!s || r.id > s.id) continue;
      const on = of(n.head); if (joinedWith(r) || (["ADV", "PART"].includes(n.upos) && [n.id, n.head, v.id].includes(r.head) && on && (dep(n) === "cc" || (NOMINAL.has(on.upos) && on.id > n.id)))) set(r, drop(of(r.id))); }
    return out; };
}

// ── WHAT AN ASKING WORD ASKS AFTER, FOR ANY LANGUAGE: ITS DEFINITION TOO. English says it in its pack (`asks`: who a person, what not); in every other language the word went unmarked, so "¿Qué es un lago?" and "Was ist ein See?" were not
// seen to ask what a lake is, and nobody looked it up (found 2027-01-01). The dictionary says which English asking word such a word is ("quién": "who?", "co": "interrogative pronoun; what"), and English says what that one asks after.
//   Only its meanings as a pronoun are asked, in their order. The first English asking word in a meaning is what it means; one that says neither ("which") settles nothing, and the next meaning is looked at.
//   TYPED GAPS: a word the dictionary does not hold (simplified Chinese 什么); one whose English is neither.
/** definedAsks({ lexicon, asks }) -> (row) => "Hum" | "Nhum" | null. asks: the English pack's { word: "Hum" | "Nhum" | null } */
export function definedAsks({ lexicon, asks }) {
  const had = new Map(), opens = (g) => String(g).toLowerCase().split(/[,;:(?!]| - /u).map((x) => x.trim().split(" ")[0]).find((w) => Object.hasOwn(asks, w));   // regex-ok: the marks a dictionary parts its English words with
  const ask = (word, hops = 2) => { const E = lexicon.get(word) ?? [], S = (E.some((x) => x.pos === "pron") ? E.filter((x) => x.pos === "pron") : E.filter((x) => x.pos === "det")).flatMap((x) => x.senses ?? []);
    for (const s of S) { const w = s.gloss ? opens(s.gloss) : null; if (w && asks[w]) return asks[w]; }
    const of = S.some((s) => s.gloss) ? null : S.find((s) => s.of)?.of; return of && hops ? ask(String(of).toLowerCase(), hops - 1) : null; };
  return (r) => { const k = `${r.form}\t${r.lemma}`; if (!had.has(k)) had.set(k, ask(String(r.form).toLowerCase()) ?? ask(String(r.lemma).toLowerCase())); return had.get(k); };
}
