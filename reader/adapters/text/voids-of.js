// adapters/text/voids-of.js — HOW MANY QUESTIONS A SENTENCE IS, from a dependency parse.  (2026-12-17)
//
// Clauses are not questions. "Who painted the sunflowers and cut off his ear?" is two clauses and one question; "Who discovered penicillin and when did he die?" is two questions, and the second
// cannot be asked until the first is answered. The unit is the VOID: an open slot. nested-clauses.js gives the clause tree; this says where the holes in it are.
//
//   voidsOf(rows, fillers) → { voids: [{ head, asking, clauses, waits, about, unresolved, open }] }
//     fillers     what each void has been filled with so far, by index: a name, or { name, gender, number } with UD feature values. Binding is read again with them.
//     open        true where who the void is about cannot be decided until the void it waits on is filled
//     rows        UD rows of ONE sentence: { id, form, lemma, upos, head, deprel, feats }
//     head        the predicate that opens the void;  asking: the id of its asking word
//     clauses     the predicate heads that are conditions on this void (the opener first)
//     waits       index of an earlier void whose filler this one needs before it can be asked, or null
//     about       lemma of an earlier clause's argument this void is about (shared, nothing to wait for), or null
//     unresolved  true where the sentence does not settle who or what the void is about. It is never assumed.
//
// The rule, on UD relations and features only, no word of any language:
//   - candidates are the root and the root's conjuncts;
//   - a candidate opens a void if an asking word (PronType=Int) stands in its own material, not counting adnominal clauses or the other conjuncts. A pronoun tagged PronType=Rel counts in a sentence that
//     ends as a question, because a relative pronoun outside any relative clause is not one (some codecs tag a sentence-initial interrogative pronoun Rel); so does an adverb tagged Rel that stands directly under the candidate (where, gdzie);
//   - a candidate with no asking word of its own is another CONDITION on the void before it;
//   - a clause underneath is WITHIN its void and opens nothing;
//   - a later void with no subject of its own takes it from agreement (Gender and Number). An asking word agrees as a form, not as whoever will answer it, so it is never agreed WITH: while the hole is open
//     the later void waits, and once it is filled the agreement is checked against the filler. The filler alone, and it is them; one earlier argument alone, and it is about that; neither or both, and it is
//     unresolved. A personal-pronoun subject binds by its gender: Masc or Fem to an asking subject, Neut to the one non-asking argument there is.
//
// This SIGNALS a void. It does not define one: nothing here says what could fill it.
const feat = (r, k) => { for (const kv of String(r?.feats ?? "").split("|")) { const i = kv.indexOf("="); if (i > 0 && kv.slice(0, i) === k) return kv.slice(i + 1); } return null; };
const base = (d) => String(d ?? "").split(":")[0];
const PREDICATE = new Set(["VERB", "AUX", "ADJ", "NOUN", "PROPN"]);

export function voidsOf(rows, fillers = []) {
  const root = rows.find((r) => r.head === 0);
  if (!root) return { voids: [] };
  const kids = new Map(); for (const r of rows) { if (!kids.has(r.head)) kids.set(r.head, []); kids.get(r.head).push(r); }
  const children = (r) => kids.get(r.id) ?? [];
  // conj is followed all the way down: a parser may hang the third clause off the second, and a question must not vanish because of where it was hung.
  const candidates = [root];
  for (let k = 0; k < candidates.length; k += 1) candidates.push(...children(candidates[k]).filter((r) => base(r.deprel) === "conj" && PREDICATE.has(r.upos) && !candidates.includes(r)));
  candidates.sort((a, b) => a.id - b.id);
  const taken = new Set(candidates.map((c) => c.id));
  const asksSentence = rows.some((r) => r.upos === "PUNCT" && (r.form === "?" || feat(r, "PunctType") === "Qest"));
  const material = (c) => { const out = []; const walk = (r) => { out.push(r); for (const k of children(r)) if (base(k.deprel) !== "acl" && !taken.has(k.id)) walk(k); }; walk(c); return out; };
  const askingIn = (c) => material(c).find((r) => feat(r, "PronType")?.split(",").includes("Int") || (asksSentence && feat(r, "PronType") === "Rel" && (r.upos === "PRON" || (r.upos === "ADV" && r.head === c.id && base(r.deprel) === "advmod")))) ?? null;
  const subjectOf = (c) => children(c).find((r) => ["nsubj", "csubj"].includes(base(r.deprel))) ?? null;
  const agreementOf = (c) => {
    for (const r of [c, ...children(c).filter((k) => ["aux", "cop"].includes(base(k.deprel)))]) if (feat(r, "Gender")) return { gender: feat(r, "Gender"), number: feat(r, "Number") };
    return null;
  };
  const argumentsOf = (c) => children(c).filter((r) => ["nsubj", "obj", "iobj", "obl"].includes(base(r.deprel)) && ["NOUN", "PROPN"].includes(r.upos));

  const voids = [];
  for (const c of candidates) {
    const asking = askingIn(c);
    if (!asking) { if (voids.length) voids.at(-1).clauses.push(c.id); continue; }
    const v = { head: c.id, asking: asking.id, clauses: [c.id], waits: null, about: null, unresolved: false, open: false };
    // a dropped subject is carried from the nearest earlier void that has one; a void that dropped its own is not an antecedent.
    let waitFor = voids.length - 1; while (waitFor > 0 && !subjectOf(rows.find((r) => r.id === voids[waitFor].head))) waitFor -= 1;
    const before = voids[waitFor] ?? null;
    if (before) {
      const earlier = rows.find((r) => r.id === before.head), hole = rows.find((r) => r.id === before.asking);
      const holeIsSubject = subjectOf(earlier)?.id === hole.id, args = argumentsOf(earlier), subject = subjectOf(c);
      if (!subject) {
        const want = agreementOf(c);
        const fits = (r) => want && feat(r, "Gender") === want.gender && (!want.number || !feat(r, "Number") || feat(r, "Number") === want.number);
        const rivals = args.filter(fits), filler = fillers[waitFor] ?? null;
        if (!want) v.unresolved = true;
        else if (!holeIsSubject) { if (rivals.length === 1) v.about = rivals[0].lemma; else v.unresolved = true; }
        else if (filler == null) { v.waits = waitFor; v.open = rivals.length > 0; }
        else {
          const g = filler.gender ?? null, them = g ? g === want.gender && (!want.number || !filler.number || filler.number === want.number) : rivals.length === 0;
          if (them && !rivals.length) v.waits = waitFor;
          else if (g && !them && rivals.length === 1) v.about = rivals[0].lemma;
          else v.unresolved = true;
        }
      } else if (subject.id !== asking.id && subject.upos === "PRON" && feat(subject, "PronType") === "Prs") {
        const g = feat(subject, "Gender");
        if ((g === "Masc" || g === "Fem") && holeIsSubject) v.waits = waitFor;
        else if (g === "Neut" && args.length === 1) v.about = args[0].lemma;
        else v.unresolved = true;
      }
    }
    voids.push(v);
  }
  return { voids };
}

// notationOf(rows, fillers) — the same sentence in Polish (prefix) notation: ?x opens a hole, ∧ takes the next two, ιu is "the u such that". No brackets: every operator has a fixed arity.
// fillers[i] is what void i has been filled with; a filled hole loses its ? and its filler stands wherever its variable stood, including in a void that waited on it.
export function notationOf(rows, fillers = []) {
  const { voids } = voidsOf(rows, fillers);
  const by = (id) => rows.find((r) => r.id === id), kids = (id) => rows.filter((r) => r.head === id);
  const is = (r, k, x) => feat(r, k) === x;
  let n = 0;
  const vars = voids.map((v) => (by(v.asking).upos === "ADV" ? "t" : "xyz"[n++] ?? `x${n}`));
  const val = (i) => (fillers[i] == null ? vars[i] : fillers[i].name ?? fillers[i]);
  const term = (r) => {
    const rel = kids(r.id).find((k) => base(k.deprel) === "acl");
    return rel ? ["ιu ∧", r.lemma, "u", rel.lemma, "u", ...kids(rel.id).filter((k) => ["obj", "obl", "nsubj"].includes(base(k.deprel)) && !is(k, "PronType", "Rel") && k.upos !== "PRON").map((k) => k.lemma)].join(" ") : r.lemma;
  };
  const clauses = [];
  voids.forEach((v, i) => {
    const bound = v.open || v.unresolved ? "_" : v.waits !== null ? val(v.waits) : v.about ?? "";
    for (const h of v.clauses) {
      const args = kids(h).filter((k) => ["nsubj", "obj", "obl", "csubj"].includes(base(k.deprel)));
      const subj = args.find((k) => ["nsubj", "csubj"].includes(base(k.deprel)));
      const s = subj ? (subj.id === v.asking ? val(i) : subj.upos === "PRON" && is(subj, "PronType", "Prs") ? bound || "_" : term(subj)) : h !== v.head ? val(i) : bound;
      const rest = args.filter((k) => k !== subj).map((k) => (k.id === v.asking ? val(i) : term(k)));
      clauses.push([by(h).lemma, s, ...rest, by(v.asking).upos === "ADV" && h === v.head ? val(i) : ""].filter(Boolean).join(" "));
    }
  });
  if (!clauses.length) return "";
  const open = vars.filter((_, i) => fillers[i] == null).map((x) => "?" + x);
  return [...open, "∧ ".repeat(clauses.length - 1) + clauses.join(" ")].join(" ").trim();
}

// actFromPrior(prior) → lemma → operator, from an ActPrior@1 the caller loaded: one code where the prior is unanimous, its candidates joined by ∥ where it is contested, null where it has nothing.
export function actFromPrior(prior) {
  return (lemma) => {
    const f = prior?.forms && Object.hasOwn(prior.forms, lemma) ? prior.forms[lemma] : null;
    if (!f) return null;
    const ops = [...new Set((f.candidates ?? [f]).map((c) => c.op).filter(Boolean))];
    return ops.length ? ops.join("∥") : null;
  };
}

// eotOf(rows, fillers, actOf) — the same voids in EOT: operator(target, operand), clauses joined by +SYN. ▢x is a hole and takes no type mark; a named referent is marked + (Figure); ▢? is a subject the
// sentence has not settled. The operator is whatever actOf(lemma) says; where it says nothing the lemma stands in the operator's place, unresolved. Nothing here chooses an operator.
// `outside` is who a personal-pronoun subject is when the sentence itself does not say: the caller's, from earlier messages. without it the subject prints ▢?.
export function eotOf(rows, fillers = [], actOf = () => null, { outside = null } = {}) {
  const { voids } = voidsOf(rows, fillers);
  if (!voids.length) return "";
  const by = (id) => rows.find((r) => r.id === id), kids = (id) => rows.filter((r) => r.head === id);
  const is = (r, k, x) => feat(r, k) === x, op = (r) => actOf(r.lemma) ?? r.lemma;
  let n = 0, a = 0;
  const vars = voids.map((v) => (by(v.asking).upos === "ADV" ? `t${++a > 1 ? a : ""}` : "xyz"[n++] ?? `x${n}`));
  const val = (i) => (fillers[i] == null ? `▢${vars[i]}` : `${fillers[i].name ?? fillers[i]}+`);
  const named = (r) => (r.upos === "PROPN" ? [r, ...kids(r.id).filter((k) => base(k.deprel) === "flat")].sort((p, q) => p.id - q.id).map((k) => k.form).join(" ") : r.lemma) + "+";
  const term = (r) => {
    const rel = kids(r.id).find((k) => base(k.deprel) === "acl");
    if (!rel) return named(r);
    const inner = kids(rel.id).filter((k) => ["obj", "obl", "nsubj"].includes(base(k.deprel)) && !is(k, "PronType", "Rel") && k.upos !== "PRON").map(named);
    return `+SYN(${named(r)}, ${op(rel)}(${[...inner, named(r)].join(", ")}))`;
  };
  const clauses = [];
  voids.forEach((v, i) => {
    const bound = v.open || v.unresolved ? "▢?" : v.waits !== null ? val(v.waits) : v.about ? `${v.about}+` : null;
    for (const h of v.clauses) {
      const args = kids(h).filter((k) => ["nsubj", "obj", "obl", "csubj"].includes(base(k.deprel)));
      const subj = args.find((k) => ["nsubj", "csubj"].includes(base(k.deprel)));
      const operand = subj ? (subj.id === v.asking ? val(i) : subj.upos === "PRON" && is(subj, "PronType", "Prs") ? bound ?? (outside ? `${outside}+` : "▢?") : term(subj)) : h !== v.head ? val(i) : bound;
      const [target, ...more] = args.filter((k) => k !== subj).map((k) => (k.id === v.asking ? val(i) : term(k)));
      const slots = [target, operand, ...more, by(v.asking).upos === "ADV" && h === v.head ? val(i) : null].filter(Boolean);
      clauses.push(`${op(by(h))}(${slots.join(", ")})`);
    }
  });
  return clauses.length === 1 ? clauses[0] : `+SYN(\n${clauses.map((c) => `  ${c}`).join(",\n")}\n)`;
}
