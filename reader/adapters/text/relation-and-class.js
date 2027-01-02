// relation-and-class.js — WHERE THE RELATION A WORD WAS GIVEN AND THE WORD ITSELF CANNOT BOTH BE RIGHT. The tagger gives a class, the parser a relation, each by its own weights, and now and then they
// contradict each other, or what the trees counted of that very word. The one with the evidence stands. No word of any language is typed: everything is read off the codec's own word table (lexicon.form,
// "word|CLASS" -> dictionary form and marks) and off tables/subject-forms.json (scripts/build-subject-forms.mjs). Found 2027-01-02:
//   helper     "Enginn fugl er blár": "er" hung as the copula and classed as a joining word. A copula or helper is no joining word; the trees met this form as a helper, so it is that one, with its marks.
//   described  Afrikaans "Geen voël is blou nie": "blou" classed as a verb, though the trees met it as a describing word and never as a verb, and it has a helper and nothing it is done to. It is what is said of the subject.
//   named      "Is Otto blou?": "Otto" hung as a describing word on "blou". A name or a noun before what is said, in a clause with a copula and no subject, is its subject.
//   subject    "Mina dort-elle ?": "-elle" hung as the one slept. The trees have that form as subject, and not once as object.
// TYPED GAPS: a form the trees never met in the other class; two bare names before what is said; a pronoun met fewer than five times.
const low = (s) => String(s ?? "").normalize("NFC").toLowerCase(), base = (r) => String(r?.deprel ?? "").split(":")[0], under = (rows, id) => rows.filter((r) => r.head === id);
const met = (lexicon, form, upos) => { const e = lexicon?.form?.[`${low(form)}|${upos}`]; if (!e) return null; const [lemma, feats] = String(e).split("\t"); return { lemma, feats: feats || "_" }; };
const JOINS = new Set(["SCONJ", "CCONJ", "ADP", "ADV", "INTJ", "X"]), NAMES = new Set(["NOUN", "PROPN", "X"]), DONE_TO = new Set(["obj", "iobj", "ccomp", "xcomp"]);

export function helperIsHelper(rows, lexicon) {
  return rows.map((r) => { if (!["cop", "aux"].includes(base(r)) || !JOINS.has(r.upos)) return r; const e = met(lexicon, r.form, "AUX"); return e ? { ...r, ...e, upos: "AUX", readAs: r.upos } : r; });
}
/** cops: the forms the trees hang as a copula oftener than as any other helper (the table's `cops`); a helper that is none ("werd", "akan") says something is done or to come, and the verb stands */
export function describedNotDone(rows, lexicon, cops) {
  if (!cops) return rows;
  const P = rows.find((r) => r.head === 0); if (P?.upos !== "VERB" || String(P.feats).includes("VerbForm=Part") /* "fue abatido": a participle under a helper is a doing done to somebody */ || met(lexicon, P.form, "VERB") || under(rows, P.id).some((r) => DONE_TO.has(base(r)))) return rows;
  const e = met(lexicon, P.form, "ADJ"), helps = under(rows, P.id).filter((r) => ["aux", "cop"].includes(base(r))); if (!e || helps.length !== 1 || !Object.hasOwn(cops, low(helps[0].form))) return rows;
  return rows.map((r) => (r === P ? { ...r, ...e, upos: "ADJ", readAs: "VERB" } : r === helps[0] ? { ...r, deprel: "cop" } : r.head === P.id && r.deprel === "nsubj:pass" ? { ...r, deprel: "nsubj" } : r));
}
export function namedBefore(rows) {
  const P = rows.find((r) => r.head === 0); if (!P || P.upos !== "ADJ") return rows; const K = under(rows, P.id); if (!K.some((r) => base(r) === "cop") || K.some((r) => ["nsubj", "csubj", "expl"].includes(base(r)))) return rows;
  const bare = K.filter((r) => r.id < P.id && base(r) === "amod" && NAMES.has(r.upos)); return bare.length === 1 ? rows.map((r) => (r === bare[0] ? { ...r, deprel: "nsubj", readAs: r.deprel } : r)) : rows;
}
/** table: the language's { forms: { form: [as subject, as object] }, beside: the relation it takes where the verb has its subject already } */
export function subjectForms(rows, table) {
  if (!table?.forms) return rows; return rows.map((r) => { if (r.upos !== "PRON" || !["obj", "iobj"].includes(base(r)) || !Object.hasOwn(table.forms, low(r.form))) return r; const V = rows.find((x) => x.id === r.head); if (V?.upos !== "VERB" || !String(V.feats).includes("VerbForm=Fin")) return r;
    const has = under(rows, V.id).some((k) => k !== r && ["nsubj", "csubj"].includes(base(k))); return has && !table.beside ? r : { ...r, deprel: has ? table.beside : "nsubj", readAs: r.deprel }; });
}
export const settledClasses = (rows, { lexicon, subjects = null }) => subjectForms(namedBefore(describedNotDone(helperIsHelper(rows, lexicon), lexicon, subjects?.cops)), subjects);
/** counted for the table: which pronouns stand as subject and not as object, what one is called beside another subject, and which forms are a copula oftener than another helper */
export function countSubjectForms(sentences) {
  const F = {}, B = {}, C = {}; for (const rows of sentences) for (const r of rows) { if (["cop", "aux"].includes(base(r))) (C[low(r.form)] ??= [0, 0])[base(r) === "cop" ? 0 : 1]++; if (r.upos !== "PRON") continue; const d = base(r), subj = d === "nsubj" || r.deprel === "expl:subj", V = rows.find((x) => x.id === r.head); if (!V || !(subj || d === "obj" || d === "iobj") || V.upos !== "VERB") continue;
    (F[low(r.form)] ??= [0, 0])[subj ? 0 : 1]++; if (subj && under(rows, V.id).some((k) => k !== r && base(k) === "nsubj" && k.id < r.id)) B[r.deprel] = (B[r.deprel] ?? 0) + 1; }
  const forms = Object.fromEntries(Object.entries(F).filter(([, [s, o]]) => s >= 5 && o === 0).sort()), top = Object.entries(B).sort((a, b) => b[1] - a[1])[0]; const cops = Object.fromEntries(Object.entries(C).filter(([, [c, a]]) => c >= 5 && c > a).sort());
  return { forms, ...(Object.keys(cops).length ? { cops } : {}), ...(top && top[1] >= 5 ? { beside: top[0] } : {}) };
}
