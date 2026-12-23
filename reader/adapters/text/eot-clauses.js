// adapters/text/eot-clauses.js — a sentence as who-did-what-to-what, and a question as the same thing with a hole in it. Reasoning happens on these. English is read in by Panini and aliased back out at the end. EXPLORATORY.
//
//   const E = eot(read, { refOf })       read(text) -> [{ sentence, rows, refOf? }]; refOf(row, nameRows, { sentence, order }) -> a referent id or null (an item's own refOf wins). With an id on both sides two participants are the same when the ids are; where either has none, when the lemmas of their words are. No refOf anywhere: the output is as it was.
//   E.clauses(text)                      -> [{ pred, roles: { agent, patient, ... }, denied, held, hole, text }]
//   E.voidOf(text)                       -> { pred, hole, slot, roles } | { gap }   a question's void, or a typed reason there is none. `hole` is what callers show and compare (the question word: "where"; "agent" for who); `slot` is the reader's own role mark for it (adhikaraṇa) and the key fill reads
//   E.fill(v, text, links)               -> [{ filler, text }]                   what this text puts in that hole, asserted, in the open
//   E.sameVoid(a, b, links)              -> boolean
//   E.alias(v)                           -> English, for a person
//   E.questions(text)                    -> [{ text, void }]   every question in a message: a sentence that asks nothing is left alone, and a coordinator followed by an asking word starts a new question
//
// Nothing here looks at what a word looks like. Roles come from the parse's relations (a passive's subject is the patient and its by-phrase the agent), denial from Polarity and PronType=Neg,
// and a clause under somebody's "think" or "say" is held by them and is not the page's own claim. TWO PREDICATES ARE DIFFERENT UNLESS A NAMED GIVER SAYS THEY ARE ONE: `links` is [{ from, to, by }].
// TYPED GAPS: referents are compared by the head of the phrase and its name parts, so two books with one title are one; one clause's roles only; a language with no codec is unreadable, never guessed.
const low = (s) => String(s ?? "").toLowerCase();
const has = (r, kv) => String(r.feats ?? "").split("|").includes(kv);
const NONCORE = new Set(["kāla", "adhikaraṇa", "hetu", "prayojana", "karaṇa", "apādāna", "sampradāna"]);   // the reader's own role marks (karaka-total.mjs) for a clause's adjuncts
const NOMINAL = new Set(["NOUN", "PROPN", "NUM", "PRON"]);   // a participant is a nominal: a clause ("because it rained") is not a thing that fills a time, place or reason
const kidsOf = (rows, id) => rows.filter((r) => r.head === id);
const nameOf = (rows, r) => [r, ...kidsOf(rows, r.id).filter((k) => k.deprel === "flat" || k.deprel === "compound" || k.deprel.startsWith("flat:"))].sort((a, b) => a.id - b.id);
// a relative adverb asks only when it OPENS the sentence ("Where was she born?"); inside one ("Is the town where she lives nice?") it relates, it does not ask
const asks = (rows, r) => has(r, "PronType=Int") || (has(r, "PronType=Rel") && rows.some((p) => p.upos === "PUNCT" && p.form === "?") && (r.upos === "PRON" || (r.upos === "ADV" && r.id === rows[0]?.id)));
// the phrase a participant is said in: the word, its dependents, without the case marker and punctuation that stand beside it ("thirty years", not "years")
const spanOfRows = (keep) => { const at = keep.filter((x) => Number.isFinite(x.start) && Number.isFinite(x.end)); return at.length === keep.length && at.length ? [Math.min(...at.map((x) => x.start)), Math.max(...at.map((x) => x.end))] : null; };
const phraseRows = (rows, r) => { const keep = [r], seen = new Set([r.id]), todo = [r]; while (todo.length) for (const k of kidsOf(rows, todo.shift().id)) if (!seen.has(k.id) && !["case", "mark", "punct"].includes(k.deprel)) { seen.add(k.id); keep.push(k); todo.push(k); } return keep; };   // `seen`: a cyclic parse must not loop forever
const phraseOf = (rows, r, sentence) => { const sp = spanOfRows(phraseRows(rows, r)); return sp ? sentence.slice(sp[0], sp[1]) : nameOf(rows, r).map((x) => x.form).join(" "); };
// what a participant is. `ref`: the REFERENT it is (a being of the read's cast, or a pronoun the read bound to one), found by the caller's `refOf(row, nameRows, { sentence, order })` and null when it is none;
// two participants are the same participant when they are the same referent (both have one); where either has none they are compared by the lemmas of their words (`key`), a typed fallback. `said`: how it was said. `at`: its character
// span in the sentence the parse read (an address, not an identity). `pron`: a pronoun nothing bound.
const agrees = (x, y) => (!x && !y) || (!!x && !!y && (x.ref && y.ref ? x.ref === y.ref : x.key === y.key));
// `key`, where no referent decides: a name is the lemmas of its name words; a pronoun its own lemma; anything else (a common noun) the lemmas of its WHOLE phrase minus determiners ("Elena Rossi's sister" is not "Paolo
// Bianchi's sister", "the farmer from Turin" is not "the farmer from Rome"): the head word alone is not the participant.
const keyOf = (rows, r) => (r.upos === "PROPN" || r.upos === "PRON" ? nameOf(rows, r) : phraseRows(rows, r).filter((x) => x.deprel !== "det").sort((a, b) => a.id - b.id)).map((x) => low(x.lemma)).join(" ");
const entityOf = (rows, r, sentence, phrase = false, refOf = null) => {
  const ref = refOf ? refOf(r, nameOf(rows, r)) ?? null : null;
  return { key: keyOf(rows, r), ref, viaPron: r.upos === "PRON" && !!ref, said: phrase ? phraseOf(rows, r, sentence) : nameOf(rows, r).map((x) => x.form).join(" "),
    at: spanOfRows(phrase ? phraseRows(rows, r) : nameOf(rows, r)), pron: r.upos === "PRON" && !ref };
};

function frameAt(rows, h, sentence, order = 0, refOf = null) {
  const kids = kidsOf(rows, h.id), by = (...rels) => kids.find((k) => rels.includes(k.deprel)) ?? null;
  const cop = by("cop"), passive = !!by("aux:pass", "nsubj:pass") || (!!cop && has(h, "VerbForm=Part") && has(h, "Voice=Pass"));   // a participle the parser marks Voice=Pass under a copula ("Where is it based?") is a passive too; a modifier participle is not read as a clause
  const marked = (k) => kidsOf(rows, k.id).find((c) => c.deprel === "case") ?? null;
  const roles = {}; let pred, hole = null, word = null;   // hole = the slot's key in `roles`; word = what callers call it (the question word, or the role for who/what)
  const put = (role, r) => { if (!r || roles[role]) return; if (asks(rows, r)) { hole = role; word = role; roles[role] = null; } else roles[role] = entityOf(rows, r, sentence, false, refOf); };
  if (h.upos === "VERB") {
    pred = low(h.lemma);
    if (passive) { put("patient", by("nsubj:pass", "nsubj")); put("agent", by("obl:agent") ?? kids.find((k) => k.deprel === "obl" && low(marked(k)?.lemma) === "by")); }
    else { put("agent", by("nsubj")); put("patient", by("obj")); }
    // a question word asks for the slot the reader's own role mark gives it (When = kāla, Where = adhikaraṇa, Why = hetu); one with no mark is named by its word. The clause's other non-core participants carry their reader marks as roles.
    for (const k of kids) if (k.deprel === "advmod" && asks(rows, k)) { hole = k.karaka && NONCORE.has(k.karaka) ? k.karaka : low(k.lemma); word = low(k.lemma); roles[hole] = null; }
    // The clause's other participants and the roles they carry. When the reader's rows carry the Pāṇini-faithful labels (`paniniRoles`, adapters/text/panini-roles.mjs: each label has a level, a status
    // "rule" or "interpretive", and a sūtra), those are the roles ("in 1886" is adhikaraṇa at level 1 and kāla at level 2; "in Amherst" is adhikaraṇa, a rule) and karaka-total's one mark is not read: its
    // mark for the same phrase is the weaker one. Rows without them keep karaka-total's mark. For one role: participants whose label is a "rule" are the ones that count; with none, the "interpretive"
    // ones. Exactly one is the participant; two or more are AMBIGUOUS and fill nothing ("born in Inverness in 1931": both are place at level 1, only Inverness is a rule), never the first one said.
    const labelled = rows.some((r) => r.paniniRoles);
    // A participant that also carries a level-2 label (the case-senses of 2.3: time, reason) IS that; its level-1 INTERPRETIVE label ("time as support", adhikaraṇa) is the tradition's second reading and does not make
    // "in 1931" the answer to "where". A level-1 label that is a rule stands.
    const rolesOf = (k) => { if (!labelled) return NONCORE.has(k.karaka) ? [{ name: k.karaka, rule: true }] : [];
      const ls = (k.paniniRoles ?? []).filter((x) => NONCORE.has(x.name)), second = ls.some((x) => x.level === 2);
      return ls.filter((x) => !(second && x.level === 1 && x.status !== "rule")).map((x) => ({ name: x.name, rule: x.status === "rule" })); };
    const claims = new Map();
    for (const k of kids) if (NOMINAL.has(k.upos) && !has(k, "PronType=Int") && !has(k, "PronType=Rel")) for (const l of rolesOf(k)) (claims.get(l.name) ?? claims.set(l.name, []).get(l.name)).push({ k, rule: l.rule });
    for (const [name, list] of claims) {
      if (name in roles) continue;                                                     // the question's own slot stays the hole
      const use = list.some((x) => x.rule) ? list.filter((x) => x.rule) : list;
      roles[name] = use.length === 1 ? entityOf(rows, use[0].k, sentence, true, refOf) : { key: null, ref: null, said: null, at: null, pron: false, ambiguous: true, candidates: use.map((x) => entityOf(rows, x.k, sentence, true, refOf)) };
    }
  } else if (cop && marked(h) && by("nsubj")) {
    pred = low(marked(h).lemma); put("patient", by("nsubj")); put("agent", h);
  } else return null;
  if (!Object.keys(roles).length) return null;
  const denied = kids.some((k) => k.deprel === "advmod" && (has(k, "Polarity=Neg") || has(k, "PronType=Neg")));
  let held = null;
  if (h.deprel === "ccomp" || h.deprel === "parataxis") { const up = rows.find((r) => r.id === h.head), who = up && kidsOf(rows, up.id).find((k) => k.deprel === "nsubj"); if (up && who) held = `${low(who.lemma)} ${low(up.lemma)}`; }
  // an adverbial clause under a subordinator ("If Paolo died in Rome, ...", "although ...") is not the page's own claim, as a reported one is not; hedging by an ADVERB ("probably") is not marked by the parse and is NOT detected
  if (!held && h.deprel === "advcl" && kids.some((k) => k.deprel === "mark")) held = "adverbial clause";
  return { pred, roles, denied, held, hole: word, slot: hole, text: sentence, order };
}

/** The name a caller gives the whole document when it hands the module FRAMES instead of a read: E.fill(v, DOC), E.check(v, DOC), E.why(v, DOC). */
export const DOC = "\u0000document";

export function eot(read, { refOf = null, frames = null } = {}) {
  // FRAMES: the frames of a document computed ONCE (by this function over a read's rows) and kept (a pharos entry, JSON): handed back as `frames`, E.fill(v, DOC) answers from them with no rows, no parse
  // and no read of the document; `read` is then only for the QUESTIONS. A frame carries `asked` (it comes from a sentence that is a question: not the page's own claim).
  const clauses = (text) => (frames && text === DOC ? frames : read(text).flatMap((item, order) => { const f = item.refOf ?? refOf; const ctx = { sentence: item.sentence, order }; const q = item.rows.some((r) => r.upos === "PUNCT" && r.form === "?");
    return item.rows.map((h) => frameAt(item.rows, h, item.sentence, order, f ? (row, names) => f(row, names, ctx) : null)).filter(Boolean).map((c) => ({ ...c, asked: q })); }));
  const asked = (c) => !!c.asked;   // a clause of a question is not the page's own claim
  const sameKeys = (v, c) => bound(v).every(([role, x]) => agrees(c.roles[role], x));
  const predOf = (p, links) => links.find((l) => l.from === p)?.to ?? p;
  const voidOf = (text) => {
    if (!read) return { gap: "unreadable: no codec for this language" };
    const cs = clauses(text), open = cs.find((c) => c.hole && !c.held);
    if (open && NONCORE.has(open.slot) && !Object.entries(open.roles).some(([role, x]) => role !== open.slot && x && !x.ambiguous))
      return { gap: `it asks for a ${open.hole} of something, and names nothing to ask it of (the parse may have dropped its subject): not read, so no answer is invented` };
    if (open) return { pred: open.pred, hole: open.hole, slot: open.slot, roles: open.roles };
    return { gap: cs.length ? "nothing in it is being asked for" : "unreadable: no clause with roles came out of the parse" };
  };
  const bound = (v) => Object.entries(v.roles).filter(([role]) => role !== (v.slot ?? v.hole));
  const sameVoid = (a, b, links = []) => !a.gap && !b.gap && predOf(a.pred, links) === predOf(b.pred, links) && a.hole === b.hole && (a.slot ?? a.hole) === (b.slot ?? b.hole)
    && bound(a).length === bound(b).length && bound(a).every(([role, x]) => agrees(x, b.roles[role]));
  const fill = (v, text, links = []) => clauses(text).filter((c) => !c.hole && !c.denied && !c.held && !asked(c)
    && predOf(c.pred, links) === predOf(v.pred, links) && c.roles[v.slot ?? v.hole] && !c.roles[v.slot ?? v.hole].ambiguous && sameKeys(v, c))
    .map((c) => ({ filler: c.roles[v.slot ?? v.hole], text: c.text, order: c.order, clause: c }));
  const fillAll = (v, text, links = []) => clauses(text).filter((c) => !c.hole && !c.denied && !c.held && !asked(c) && predOf(c.pred, links) === predOf(v.pred, links) && c.roles[v.slot ?? v.hole] && sameKeys(v, c))
    .map((c) => { const x = c.roles[v.slot ?? v.hole]; return { ambiguous: !!x.ambiguous, candidates: x.ambiguous ? x.candidates : [x], text: c.text, order: c.order }; });
  // A YES/NO QUESTION: the same thing with no hole ("Did Mara marry?"). It is answered by the polarity of the clause that says it: affirmed = yes, denied = no. No such clause is NO ANSWER, never "no".
  const askedOf = (text) => {
    if (!read) return { gap: "unreadable: no codec for this language" };
    const qs = read(text);
    if (!qs.some((s) => s.rows.some((r) => r.upos === "PUNCT" && r.form === "?"))) return { gap: "it is not a question" };
    const c = clauses(text).find((x) => !x.hole && !x.held && Object.values(x.roles).some((y) => y && !y.ambiguous));
    return c ? { pred: c.pred, roles: c.roles, yesno: true, denied: c.denied } : { gap: "no clause with a named participant came out of the parse" };
  };
  const check = (v, text, links = []) => {
    const mine = clauses(text).filter((c) => !c.hole && !asked(c) && predOf(c.pred, links) === predOf(v.pred, links) && sameKeys(v, c));
    const extra = (c) => Object.entries(c.roles).some(([role, x]) => NONCORE.has(role) && x && !(role in v.roles));   // an adjunct the question does not name
    return { yes: mine.filter((c) => !c.denied && !c.held), no: mine.filter((c) => c.denied && !c.held && !extra(c)), scoped: mine.filter((c) => c.denied && !c.held && extra(c)), held: mine.filter((c) => c.held) };
  };
  // WHY AN ANSWER IS EMPTY, in one typed word: the clause is not there, it is there under a pronoun nobody has bound, it is denied or only reported, or its role is ambiguous.
  const why = (v, text, links = []) => {
    const same = clauses(text).filter((c) => !c.hole && !asked(c) && predOf(c.pred, links) === predOf(v.pred, links));
    if (!same.length) return "no_clause";
    const named = same.filter((c) => sameKeys(v, c));
    if (named.length) {
      if (named.every((c) => c.held)) return "held";
      if (named.every((c) => c.denied)) return "denied";
      if (named.some((c) => c.roles[v.slot ?? v.hole]?.ambiguous)) return "ambiguous";
      return "no_clause";
    }
    // unresolved_pronoun only where the pronoun is the ONLY participant that does not meet the question's: a clause that also differs in another participant is simply not the one
    return same.some((c) => { const off = bound(v).filter(([role, x]) => !agrees(c.roles[role], x)); return off.length > 0 && off.every(([role]) => c.roles[role]?.pron); }) ? "unresolved_pronoun" : "no_clause";
  };
  const show = (v) => (v.gap ? v.gap : [v.pred, ...Object.entries(v.roles).map(([role, x], i, all) => `${i === all.length - 1 ? "  └─" : "  ├─"} ${role.padEnd(8)} ${role === (v.slot ?? v.hole) ? "▢" : x.said}`)].join("\n"));
  const alias = (v) => (v.gap ? v.gap : `something that fills "${v.hole}" in: ${v.pred} (${bound(v).map(([role, x]) => `${role}: ${x.said}`).join(", ")})`);
  const questions = (text) => read(text).flatMap(({ rows }) => {
    if (!rows.some((r) => r.upos === "PUNCT" && r.form === "?")) return [];
    const pieces = [[]];
    rows.forEach((r, i) => {
      if (r.upos === "CCONJ" && rows[i + 1] && asks(rows, rows[i + 1])) { if (pieces.at(-1).at(-1) === ",") pieces.at(-1).pop(); pieces.push([]); }
      else if (r.form !== "?") pieces.at(-1).push(r.form);
    });
    return pieces.filter((p) => p.length).map((p) => `${p.join(" ")}?`).map((t) => ({ text: t, void: voidOf(t) })).filter((q) => !q.void.gap);
  });
  return { clauses, voidOf, questions, sameVoid, fill, fillAll, askedOf, check, why, show, alias };
}
