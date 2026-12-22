// adapters/text/eot-clauses.js — a sentence as who-did-what-to-what, and a question as the same thing with a hole in it. Reasoning happens on these. English is read in by Panini and aliased back out at the end. EXPLORATORY.
//
//   const E = eot(read)                  read(text) -> [{ sentence, rows }]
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
const phraseOf = (rows, r, sentence) => {
  const keep = [r], todo = [r];
  while (todo.length) for (const k of kidsOf(rows, todo.shift().id)) if (!["case", "mark", "punct"].includes(k.deprel)) { keep.push(k); todo.push(k); }
  const at = keep.filter((x) => Number.isFinite(x.start) && Number.isFinite(x.end));
  return at.length === keep.length ? sentence.slice(Math.min(...at.map((x) => x.start)), Math.max(...at.map((x) => x.end))) : nameOf(rows, r).map((x) => x.form).join(" ");
};

function frameAt(rows, h, sentence) {
  const kids = kidsOf(rows, h.id), by = (...rels) => kids.find((k) => rels.includes(k.deprel)) ?? null;
  const cop = by("cop"), passive = !!by("aux:pass", "nsubj:pass") || (!!cop && has(h, "VerbForm=Part") && has(h, "Voice=Pass"));   // a participle the parser marks Voice=Pass under a copula ("Where is it based?") is a passive too; a modifier participle is not read as a clause
  const marked = (k) => kidsOf(rows, k.id).find((c) => c.deprel === "case") ?? null;
  const roles = {}; let pred, hole = null, word = null;   // hole = the slot's key in `roles`; word = what callers call it (the question word, or the role for who/what)
  const put = (role, r) => { if (!r || roles[role]) return; if (asks(rows, r)) { hole = role; word = role; roles[role] = null; } else roles[role] = { key: nameOf(rows, r).map((x) => low(x.lemma)).join(" "), said: nameOf(rows, r).map((x) => x.form).join(" ") }; };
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
    const rolesOf = (k) => (labelled ? (k.paniniRoles ?? []).filter((x) => NONCORE.has(x.name)).map((x) => ({ name: x.name, rule: x.status === "rule" })) : (NONCORE.has(k.karaka) ? [{ name: k.karaka, rule: true }] : []));
    const claims = new Map();
    for (const k of kids) if (NOMINAL.has(k.upos) && !has(k, "PronType=Int") && !has(k, "PronType=Rel")) for (const l of rolesOf(k)) (claims.get(l.name) ?? claims.set(l.name, []).get(l.name)).push({ k, rule: l.rule });
    for (const [name, list] of claims) {
      if (name in roles) continue;                                                     // the question's own slot stays the hole
      const use = list.some((x) => x.rule) ? list.filter((x) => x.rule) : list;
      roles[name] = use.length === 1 ? { key: nameOf(rows, use[0].k).map((x) => low(x.lemma)).join(" "), said: phraseOf(rows, use[0].k, sentence) } : { key: null, said: null, ambiguous: true };
    }
  } else if (cop && marked(h) && by("nsubj")) {
    pred = low(marked(h).lemma); put("patient", by("nsubj")); put("agent", h);
  } else return null;
  if (!Object.keys(roles).length) return null;
  const denied = kids.some((k) => k.deprel === "advmod" && (has(k, "Polarity=Neg") || has(k, "PronType=Neg")));
  let held = null;
  if (h.deprel === "ccomp" || h.deprel === "parataxis") { const up = rows.find((r) => r.id === h.head), who = up && kidsOf(rows, up.id).find((k) => k.deprel === "nsubj"); if (up && who) held = `${low(who.lemma)} ${low(up.lemma)}`; }
  return { pred, roles, denied, held, hole: word, slot: hole, text: sentence };
}

export function eot(read) {
  const clauses = (text) => read(text).flatMap(({ sentence, rows }) => rows.map((h) => frameAt(rows, h, sentence)).filter(Boolean));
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
    && bound(a).length === bound(b).length && bound(a).every(([role, x]) => x?.key === b.roles[role]?.key);
  const fill = (v, text, links = []) => clauses(text).filter((c) => !c.hole && !c.denied && !c.held && !read(c.text).some((s) => s.rows.some((r) => r.upos === "PUNCT" && r.form === "?"))
    && predOf(c.pred, links) === predOf(v.pred, links) && c.roles[v.slot ?? v.hole] && !c.roles[v.slot ?? v.hole].ambiguous && bound(v).every(([role, x]) => c.roles[role]?.key === x?.key))
    .map((c) => ({ filler: c.roles[v.slot ?? v.hole], text: c.text }));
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
  return { clauses, voidOf, questions, sameVoid, fill, show, alias };
}
