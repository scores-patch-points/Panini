// adapters/text/eot-clauses.js — a sentence as who-did-what-to-what, and a question as the same thing with a hole in it. Reasoning happens on these. English is read in by Panini and aliased back out at the end. EXPLORATORY.
//
//   const E = eot(read)                  read(text) -> [{ sentence, rows }]
//   E.clauses(text)                      -> [{ pred, roles: { agent, patient, ... }, denied, held, hole, text }]
//   E.voidOf(text)                       -> { pred, hole, roles } | { gap }      a question's void, or a typed reason there is none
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
const NONCORE = new Set(["kāla", "adhikaraṇa", "hetu", "prayojana", "karaṇa", "apādāna", "sampradāna"]);
const kidsOf = (rows, id) => rows.filter((r) => r.head === id);
const nameOf = (rows, r) => [r, ...kidsOf(rows, r.id).filter((k) => k.deprel === "flat" || k.deprel === "compound" || k.deprel.startsWith("flat:"))].sort((a, b) => a.id - b.id);
const asks = (rows, r) => has(r, "PronType=Int") || (["PRON", "ADV"].includes(r.upos) && has(r, "PronType=Rel") && rows.some((p) => p.upos === "PUNCT" && p.form === "?"));

function frameAt(rows, h, sentence) {
  const kids = kidsOf(rows, h.id), by = (...rels) => kids.find((k) => rels.includes(k.deprel)) ?? null;
  const passive = !!by("aux:pass", "nsubj:pass") || (has(h, "VerbForm=Part") && has(h, "Voice=Pass")), cop = by("cop");   // a participle the parser marks Voice=Pass under a copula ("Where is it based?") is a passive too
  const marked = (k) => kidsOf(rows, k.id).find((c) => c.deprel === "case") ?? null;
  const roles = {}; let pred, hole = null;
  const put = (role, r) => { if (!r || roles[role]) return; if (asks(rows, r)) { hole = role; roles[role] = null; } else roles[role] = { key: nameOf(rows, r).map((x) => low(x.lemma)).join(" "), said: nameOf(rows, r).map((x) => x.form).join(" ") }; };
  if (h.upos === "VERB") {
    pred = low(h.lemma);
    if (passive) { put("patient", by("nsubj:pass", "nsubj")); put("agent", by("obl:agent") ?? kids.find((k) => k.deprel === "obl" && low(marked(k)?.lemma) === "by")); }
    else { put("agent", by("nsubj")); put("patient", by("obj")); }
    // a question word asks for the slot the reader's own role mark gives it (When = kāla, Where = adhikaraṇa, Why = hetu); one with no mark is named by its word. The clause's other non-core participants carry their reader marks as roles.
    for (const k of kids) if (k.deprel === "advmod" && asks(rows, k)) { hole = k.karaka && NONCORE.has(k.karaka) ? k.karaka : low(k.lemma); roles[hole] = null; }
    for (const k of kids) if (NONCORE.has(k.karaka) && !asks(rows, k)) put(k.karaka, k);
  } else if (cop && marked(h) && by("nsubj")) {
    pred = low(marked(h).lemma); put("patient", by("nsubj")); put("agent", h);
  } else return null;
  if (!Object.keys(roles).length) return null;
  const denied = kids.some((k) => k.deprel === "advmod" && (has(k, "Polarity=Neg") || has(k, "PronType=Neg")));
  let held = null;
  if (h.deprel === "ccomp" || h.deprel === "parataxis") { const up = rows.find((r) => r.id === h.head), who = up && kidsOf(rows, up.id).find((k) => k.deprel === "nsubj"); if (up && who) held = `${low(who.lemma)} ${low(up.lemma)}`; }
  return { pred, roles, denied, held, hole, text: sentence };
}

export function eot(read) {
  const clauses = (text) => read(text).flatMap(({ sentence, rows }) => rows.map((h) => frameAt(rows, h, sentence)).filter(Boolean));
  const predOf = (p, links) => links.find((l) => l.from === p)?.to ?? p;
  const voidOf = (text) => {
    if (!read) return { gap: "unreadable: no codec for this language" };
    const cs = clauses(text), open = cs.find((c) => c.hole && !c.held);
    if (open) return { pred: open.pred, hole: open.hole, roles: open.roles };
    return { gap: cs.length ? "nothing in it is being asked for" : "unreadable: no clause with roles came out of the parse" };
  };
  const bound = (v) => Object.entries(v.roles).filter(([role]) => role !== v.hole);
  const sameVoid = (a, b, links = []) => !a.gap && !b.gap && predOf(a.pred, links) === predOf(b.pred, links) && a.hole === b.hole
    && bound(a).length === bound(b).length && bound(a).every(([role, x]) => x?.key === b.roles[role]?.key);
  const fill = (v, text, links = []) => clauses(text).filter((c) => !c.hole && !c.denied && !c.held && !read(c.text).some((s) => s.rows.some((r) => r.upos === "PUNCT" && r.form === "?"))
    && predOf(c.pred, links) === predOf(v.pred, links) && c.roles[v.hole] && bound(v).every(([role, x]) => c.roles[role]?.key === x?.key))
    .map((c) => ({ filler: c.roles[v.hole], text: c.text }));
  const show = (v) => (v.gap ? v.gap : [v.pred, ...Object.entries(v.roles).map(([role, x], i, all) => `${i === all.length - 1 ? "  └─" : "  ├─"} ${role.padEnd(8)} ${role === v.hole ? "▢" : x.said}`)].join("\n"));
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
