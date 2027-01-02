// asking-words.js — A WORD THE DICTIONARY DEFINES BY AN ASKING WORD ASKS, wherever its treebank forgot to say so (tables/asking-words.json, scripts/build-asking-words.mjs).
// The trees of many languages write no asking mark on some or all of their asking words (Russian "где", German "wie", every Turkish one), and a form they never held is read by its ending (Spanish "cuántas",
// a pointing word). Nothing downstream could then tell that anything was asked. What is done, for every language alike, by the table, the parse and the marks:
//   the mark     a word of the table with no PronType, standing in the saying's own clause, is marked: Int where the dictionary itself calls it interrogative, else "Int,Rel" (it may do either, as the Spanish and
//                Portuguese trees write it). A mark its trees gave stands, but for a form they never held, and for one read in a class the dictionary does not give it while in another it surely asks (Spanish "cómo", read as a pronoun for
//                just anybody).
//   two as one   "wie viele", "kuinka monta": two neighbouring words the dictionary holds as one asking word of number. The first hangs on the second, and both carry the mark.
//   no owner     an asking word of place, time or reason that the parse made the determiner of a noun in another case, or the subject, is an adverb of what is asked ("Missä raha on?", "Wo ist das Geld?").
//   who has      in a question of number, a subject whose number the verb denies and an object whose number it has are the other way about ("Wie viele Äpfel hat Tom?").
//   whether      a particle the dictionary says makes a yes-or-no question ("czy", "est-ce que") is no part of what is asked: it is marked PartType=Int and hangs on the clause as a particle, and where it is several words
//                ("est", "-ce", "que", which the trees read as a copula, a dummy subject and a joining word) they are one, the later ones hanging on the first.
//   asks after all  in a saying that ends in a question mark, an asking word of place, time or reason read as a joining word of the saying's own main doing ("Quand le toit fut-il réparé ?", "Quando a Joana vendeu o carro?") joins
//                nothing, for there is no other doing it could join to; and a word that surely asks, read as a relative in the main clause, relates to nothing ("Quem consertou a janela?"). Both are marked "Int,Rel" or Int, as above. Counted in
//                fifteen treebanks' train files: experiments/times-any-language/RESULT.md. Read as a joining word that hangs as an adverb does (Dutch "Wanneer verkocht Marta de auto?"), it is the same word.
//   who does it  where a word that asks for a thing and never for somebody ("was", "vad") was read as the doer and a name, a personal pronoun or a word in the doer's case as the done-to, they are the other way about ("Was reparierte Lukas?"),
//                unless the verb's number or the other's case denies it. In the trees of fourteen languages such a word is the object beside a name 26 times of 29, beside a pronoun 209 of 228; beside any other noun 108 of 156, which is left as read.
//   the slot     `askSlot` { slot, sort } goes on the row: karaka-total.mjs reads it where the older question-word table is silent.
const low = (s) => String(s ?? "").normalize("NFC").toLowerCase(), base = (d) => String(d ?? "").split(":")[0], attr = (f, n) => String(f ?? "").split("|").find((x) => x.startsWith(`${n}=`))?.slice(n.length + 1) ?? null;
const put = (feats, n, v) => [...String(feats ?? "").split("|").filter((x) => x && x !== "_" && !x.startsWith(`${n}=`)), `${n}=${v}`].sort().join("|");
const CLAUSE = new Set(["ccomp", "csubj", "advcl", "acl", "xcomp"]), APART = new Set(["advcl", "acl", "csubj"]), PLACED = new Set(["place", "time", "reason", "source", "purpose"]), CLASSES = ["ADV", "DET", "PRON", "PART"], PART = new Set(["nsubj", "csubj", "obj", "iobj", "obl"]);
/** askingWords(rows, { table: the language's entries, known: (form, upos) => did its trees hold it }) -> the rows */
export function askingWords(rows, { table, known = () => true }) {
  if (!table || !rows?.length) return rows; const out = rows.map((r) => ({ ...r })), by = new Map(out.map((r) => [r.id, r]));
  const whole = new Map(Object.entries(table).filter(([k, x]) => x.sort === "whether" && k.includes(" ")).map(([k]) => k.split("|")[0]).map((w) => [w.replaceAll(" ", ""), w]));
  const at = (w, u) => table[`${w}|${u}`] ?? null, own = (r) => { for (let x = r, i = 0; x && i < 40; x = by.get(x.head), i++) if (APART.has(base(x.deprel))) return false; return true; };
  let counted = null; const asked = out.some((r) => r.upos === "PUNCT" && /[?？؟՞]/.test(r.form)); // regex-ok: the marks a question is written with. Typed gap: Greek's own, which reads as a semicolon
  if (asked) for (const r of out) { const up = by.get(r.head); if (r.upos === "SCONJ" && ["mark", "advmod"].includes(base(r.deprel)) && up?.head === 0 && PLACED.has(at(low(r.form), "ADV")?.sort)) { r.upos = "ADV"; r.deprel = "advmod"; } else if (up?.head === 0 && ["PRON", "DET"].includes(r.upos) && attr(r.feats, "PronType") === "Rel" && at(low(r.form), r.upos)?.sure) r.feats = put(r.feats, "PronType", "Int,Rel"); }
  for (let i = 0; i < out.length; i++) for (let n = Math.min(4, out.length - i); n > 1; n--) { const run = out.slice(i, i + n), said = run.map((r) => low(r.form)).join(""), e = whole.get(said); if (!e) continue;
    const ids = new Set(run.map((r) => r.id)), top = run.find((r) => r.head === 0), under = top && out.find((r) => ids.has(r.head) && !ids.has(r.id) && CLAUSE.has(base(r.deprel))), head = top ? under?.id : run.find((r) => !ids.has(r.head))?.head; if (!head) continue;
    if (top) { under.head = 0; under.deprel = "root"; } // read as what is said ("Où est-ce que Lena dort ?"): the clause under it is
    for (const r of out) if (ids.has(r.head) && !ids.has(r.id)) r.head = head; // what hung on one of them hangs on what is asked
    Object.assign(run[0], { lemma: e, upos: "PART", feats: "PartType=Int", head, deprel: "discourse" }); for (const r of run.slice(1)) Object.assign(r, { upos: "PART", feats: "_", head: run[0].id, deprel: "fixed" }); 
    const w = by.get(head), c = w && base(w.deprel) === "root" && /\bInt\b/.test(attr(w.feats, "PronType") ?? "") ? out.find((r) => r.head === w.id && CLAUSE.has(base(r.deprel))) : null; // regex-ok: a mark's closed value
    if (c) { for (const r of out) if (r.head === w.id && r !== c) r.head = c.id; c.head = 0; c.deprel = "root"; w.head = c.id; w.deprel = out.some((r) => r.head === c.id && ["nsubj", "csubj"].includes(base(r.deprel))) ? "obj" : "nsubj"; } // "Qu'est-ce que Lena mange ?": what is asked for is in the doing
    i += n - 1; break; }
  for (let i = 0; i + 1 < out.length; i++) { const a = out[i], b = out[i + 1], e = [`${low(a.form)} ${low(b.form)}`, `${low(a.form)} ${low(b.lemma)}`].flatMap((w) => ["DET", "PRON", "ADV"].map((u) => at(w, u))).find((x) => x?.sort === "number");
    if (!e || !["ADV", "PRON", "DET", "ADJ"].includes(a.upos) || !["DET", "PRON", "ADJ", "ADV"].includes(b.upos) || !own(b)) continue;
    if (a.head !== b.id) { for (const r of out) if (r.head === a.id) r.head = r === b ? a.head : b.id; if (b.head === a.head && a.head === 0) b.deprel = "root"; a.head = b.id; a.deprel = "advmod"; } // the first was the head: the second takes its place
    b.feats = put(b.feats, "PronType", "Int"); if (!attr(a.feats, "PronType")) a.feats = put(a.feats, "PronType", "Int"); a.asksWith = b.id; counted = b; }
  for (const r of out) { if (r.asksWith || r === counted) continue;
    const same = at(low(r.form), r.upos), e = same ?? (CLASSES.includes(r.upos) ? CLASSES.map((u) => at(low(r.form), u)).find((x) => x?.slot && (PLACED.has(x.sort) || x.sure)) ?? null : null); if (!e || !own(r)) continue; if (e.sort === "whether") { if (r.upos === "PART") r.feats = put(r.feats, "PartType", "Int"); continue; }
    const has = attr(r.feats, "PronType"), met = known(r.form, r.upos); if (has === "Exc") r.feats = put(r.feats, "PronType", "Exc,Int"); else if (!has || ((!met || !same) && e.sure && !/Int|Rel/.test(has))) r.feats = put(r.feats, "PronType", e.sure ? "Int" : "Int,Rel"); // regex-ok: a mark's closed values
    const mark = attr(r.feats, "PronType").split(","); if (!mark.includes("Int") && !mark.includes("Rel")) continue; if (e.sort === "number") counted ??= r;
    // A WORD STANDING IN A PART OF THE DOING ASKS FOR WHO OR WHAT STANDS THERE ("What was installed?", "What did Tom paint?"): the slot of the same spelling in another class ("what", how much: an adverb) is not its own,
    // and the part it stands in says what is asked (2027-01-01). A word of place, time or reason is another matter: read as a subject it is a misreading, mended below
    if (!same && !PLACED.has(e.sort) && ["PRON", "DET"].includes(r.upos) && PART.has(base(r.deprel))) continue;
    if (!e.slot) continue; r.askSlot = { slot: e.slot, sort: e.sort };
    if (!PLACED.has(e.sort)) continue; const up = by.get(r.head), b = base(r.deprel), stray = b === "det" && up && attr(r.feats, "Case") && attr(up.feats, "Case") && attr(r.feats, "Case") !== attr(up.feats, "Case");
    if (stray || (b === "nsubj" && r.upos === "ADV")) { r.deprel = "advmod"; r.upos = "ADV"; } }
  for (const r of asked ? out : []) { if (r.upos !== "PRON" || r.deprel !== "nsubj" || !at(low(r.form), "PRON")?.what || !own(r)) continue; const v = by.get(r.head); if (v?.upos !== "VERB" || out.some((x) => x.head === v.id && /:pass$/.test(x.deprel))) continue; // regex-ok: a relation's closed subtype
    const o = out.filter((x) => x !== r && x.head === v.id && (["obj", "iobj"].includes(base(x.deprel)) || (base(x.deprel) === "obl" && ["NOUN", "PROPN", "PRON"].includes(x.upos)))), c = o[0], n = (x) => attr(x?.feats, "Number"), shown = c && !(c.upos === "PROPN" && low(c.lemma) === low(c.form)), C = shown ? attr(c.feats, "Case") : null; /* a name in its plain form does not show its case: what stands on it is the parse's own guess */ if (o.length !== 1 || out.some((x) => x.head === c.id && base(x.deprel) === "case") || (n(v) && n(c) && n(v) !== n(c)) || (C && !C.split(",").includes("Nom"))) continue;
    if (c.upos === "PROPN" || (c.upos === "PRON" && attr(c.feats, "PronType") === "Prs") || (C === "Nom" && out.some((x) => x.head === c.id && base(x.deprel) === "det" && attr(x.feats, "Case") === "Nom"))) { // on a noun alone "Nom" may be no more than "not a genitive" (Swedish): its article has to say it too
       r.deprel = "obj"; c.deprel = "nsubj"; } }
  if (counted) { const t = ["det", "amod", "nummod", "advmod"].includes(base(counted.deprel)) ? by.get(counted.head) : null, v = t && base(t.deprel) === "nsubj" ? by.get(t.head) : null, n = (r) => attr(r?.feats, "Number"), o = v ? out.filter((r) => r.head === v.id && ["obj", "iobj"].includes(base(r.deprel))) : [];
    if (v && ["VERB", "AUX"].includes(v.upos) && o.length === 1 && n(v) && n(t) && n(t) !== n(v) && n(o[0]) === n(v)) { t.deprel = "obj"; o[0].deprel = "nsubj"; } }
  return out;
}
