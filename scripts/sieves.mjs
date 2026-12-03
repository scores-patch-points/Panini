// sieves.mjs — A READING PROCEDURE from prior art: the multi-pass sieve of Lee, Chang, Peirsman, Chambers, Surdeanu & Jurafsky (Computational Linguistics
// 39(4), 2013), the surest passes first, each seeing the beings the earlier ones built. Read from khora's mentions, the kāraka rows and Penelope's floors.
// A pass either names one antecedent (the first that matches, in the paper's order) or leaves the mention for a later pass.
//
// As in the paper: only the first mention of a cluster is resolved; a first mention that is indefinite or a bare plural is not (except by exact match);
// candidates are taken from the mention's own clause breadth-first and left to right, then the rest of the sentence, then earlier sentences, nearest first;
// a cluster pools its mentions' number, gender and animacy, all variants kept, and an unknown value matches anything; pronouns reach 3 sentences back
// (the paper's number).
//   1 speaker            I / you / we of one speaker are one; the speaker and the I in its frame are one; the speaker constraints bind every later pass
//   2 exact extent       3 extent without what follows the head
//   4 precise constructs apposition, predicate nominative, relative pronoun, acronym
//   5 strict head + word inclusion + compatible modifiers   6 without compatible modifiers   7 without word inclusion
//   8 proper head word   9 relaxed head   10 pronouns by agreement
//
// WHERE IT DEPARTS, named: heads and words are compared as lemmas, not surface strings (an inflecting language); the speaker is the kartṛ of a verb that
// opens a floor (learned), where the paper takes subjects of reporting verbs; animacy is only what the reading itself shows (a party of a floor; a
// masculine, feminine or neuter personal pronoun), where the paper has lists.
// WORD KNOWLEDGE is handed in with its givers (`knowledge`, see lists.mjs): a name's kind and sex from a dictionary; the kind a head lemma names and the sex
// of its pronouns, counted over a training half; who is speaking where a transcript says; quotations read off the marks. With kinds: role appositive (4),
// "both of one kind" (9), animacy for pronouns (10). Without knowledge the passes run on the grammar alone.
// TYPED GAPS: no demonym list (pass 4); no stop words or person titles beyond the function word classes; location modifiers beyond proper nouns; the
// corpus-specific post-processing; a language whose names no source covers has those checks off.
const FUNCTION = new Set(["ADP", "AUX", "CCONJ", "SCONJ", "DET", "PART", "PUNCT", "SYM", "INTJ", "X"]);
const CLAUSE = new Set(["root", "ccomp", "xcomp", "advcl", "acl", "csubj", "parataxis"]);
const base = (d) => String(d ?? "").split(":")[0];
const featsOf = (f) => Object.fromEntries(String(f ?? "").split("|").filter((x) => x.includes("=")).map((x) => x.split("=")));
const values = (v) => String(v ?? "").split(",").filter(Boolean);
export const PASSES = Object.freeze(["speaker", "exact extent", "relaxed extent", "precise constructs", "strict head A", "strict head B", "strict head C", "proper head", "relaxed head", "pronouns"]);

/**
 * sieves({ mentions, layer, passes }) → { joins: [{ from, to, pass }], root: Map entry → the cluster's earliest mention, chain: Map entry → the
 *                                        mention of its cluster before it, added: [mention], mentions }
 *   mentions: described, in reading order, each with .floor; layer: khora's { sentences }
 *   passes: the numbers of the passes to run (default all ten, always in the paper's order)
 *   added: predicate nominals the fourth pass linked, which khora's admission does not take
 */
export function sieves({ mentions, layer, passes = PASSES.map((_, i) => i + 1), knowledge = {} }) {
  const { names = new Map(), types = new Map(), genders = new Map(), speakers = new Map(), quotes = new Map(), quoteSpeakers = new Map() } = knowledge;
  const on = new Set(passes);
  const rowsBy = new Map(layer.sentences.map((s) => [s.order, s.rows])), idx = new Map(), kids = new Map();
  for (const [o, rows] of rowsBy) { idx.set(o, new Map(rows.map((r) => [r.id, r]))); const k = new Map(); for (const r of rows) (k.get(r.head) ?? k.set(r.head, []).get(r.head)).push(r); kids.set(o, k); }
  const subtree = (o, id) => { const out = [], todo = [id]; while (todo.length) { const x = todo.pop(); out.push(x); for (const c of kids.get(o).get(x) ?? []) todo.push(c.id); } return out.sort((a, b) => a - b); };
  const all = [...mentions], added = [];
  const written = new Map(all.filter((m) => m.written).map((m) => [`${m.order}.${m.row}`, m]));
  // predicate nominals: a noun with a copula and a subject stands in the clause as the same one; khora admits participants only, so it is added here
  for (const [o, rows] of rowsBy) for (const r of rows) {
    if ((r.upos !== "NOUN" && r.upos !== "PROPN") || written.has(`${o}.${r.id}`)) continue;
    const k = kids.get(o).get(r.id) ?? []; if (!k.some((c) => base(c.deprel) === "cop") || !k.some((c) => base(c.deprel) === "nsubj")) continue;
    const F = featsOf(r.feats), m = { entry: `pred:${o}.${r.id}`, order: o, row: r.id, written: true, upos: r.upos, word: String(r.lemma ?? r.form), form: String(r.form), named: true, number: F.Number ?? null, gender: F.Gender ?? null, person: "3", type: r.upos, role: "samānādhikaraṇa", relation: base(r.deprel), floor: null, predicative: true };
    added.push(m); all.push(m); written.set(`${o}.${r.id}`, m);
  }
  // what kind of being a head lemma names, where a source says
  const kindOf = (upos, lemma) => (upos === "PROPN" ? names.get(lemma)?.type ?? types.get(lemma) ?? null : upos === "NOUN" ? types.get(lemma) ?? null : null);
  // role appositive: a person noun standing as a modifier before the head of a person's name
  const roles = [];
  if (on.has(4)) for (const m of [...all]) {
    if (!m.written || m.upos !== "PROPN" || kindOf("PROPN", m.word) !== "person") continue;
    for (const c of kids.get(m.order).get(m.row) ?? []) {
      if (c.upos !== "NOUN" || c.id > m.row || !["compound", "nmod", "amod"].includes(base(c.deprel)) || (kids.get(m.order).get(c.id) ?? []).some((x) => base(x.deprel) === "case") || kindOf("NOUN", String(c.lemma)) !== "person") continue;
      let role = written.get(`${m.order}.${c.id}`);
      if (!role) { const F = featsOf(c.feats); role = { entry: `role:${m.order}.${c.id}`, order: m.order, row: c.id, written: true, upos: "NOUN", word: String(c.lemma ?? c.form), form: String(c.form), named: true, number: F.Number ?? null, gender: F.Gender ?? null, person: "3", type: "NOUN", role: "viśeṣaṇa", relation: base(c.deprel), floor: m.floor ?? null, predicative: true }; added.push(role); all.push(role); written.set(`${m.order}.${c.id}`, role); }
      roles.push([m, role]);
    }
  }
  all.sort((a, b) => a.order - b.order || a.row - b.row || (a.written ? -1 : 1));
  // who holds the floor at each mention: inside quotation marks, the quotation's speaker; otherwise the transcript's, where it gives one; otherwise the floor held
  const turns = new Map(); { let n = 0, was = null; for (const o of [...rowsBy.keys()].sort((a, b) => a - b)) { const g = speakers.get(o); if (!g) { was = null; continue; } if (g.speaker !== was) n++; was = g.speaker; turns.set(o, { n: `t${n}`, speaker: { entry: `given:${g.speaker}` }, listener: g.addressee ? { entry: `given:${g.addressee}` } : null, name: g.speaker }); } }
  const floorAt = (m) => { const q = quotes.get(`${m.order}.${m.row}`); if (q !== undefined) { const who = quoteSpeakers.get(q); return { n: `q${q}`, speaker: who ?? null, listener: null }; } return turns.get(m.order) ?? m.floor ?? null; };
  for (let i = 0; i < all.length; i++) all[i] = { ...all[i], floor: floorAt(all[i]), quoted: quotes.has(`${all[i].order}.${all[i].row}`) };
  written.clear(); for (const m of all) if (m.written) written.set(`${m.order}.${m.row}`, m);
  const at = new Map(all.map((m, i) => [m.entry, i])), by = new Map(all.map((m) => [m.entry, m]));
  const parent = new Map(), members = new Map(all.map((m) => [m.entry, [m]])), joins = [];
  const find = (e) => { while (parent.has(e)) e = parent.get(e); return e; };
  const cluster = (m) => members.get(find(m.entry));
  const info = new Map(all.map((m) => {
    const r = m.written ? idx.get(m.order).get(m.row) : null, F = featsOf(r?.feats), ids = r ? subtree(m.order, m.row) : [], word = (i) => idx.get(m.order).get(i);
    const text = (list) => list.map((i) => String(word(i).lemma ?? word(i).form)).join(" ");
    const clause = r ? ids.filter((i) => i !== m.row).map(word) : [];
    const children = r ? kids.get(m.order).get(m.row) ?? [] : [];
    const det = children.find((c) => base(c.deprel) === "det"), D = featsOf(det?.feats);
    const nominal = m.written && (m.upos === "NOUN" || m.upos === "PROPN");
    return [m.entry, { nominal, ids: new Set(ids), exact: text(ids), relaxed: text(ids.filter((i) => i <= m.row)), words: new Set(clause.concat(r ? [r] : []).filter((x) => !FUNCTION.has(x.upos)).map((x) => String(x.lemma ?? x.form))),
      mods: new Set(children.filter((c) => c.upos === "NOUN" || c.upos === "PROPN" || c.upos === "ADJ").map((c) => String(c.lemma ?? c.form))),
      propers: new Set(clause.filter((x) => x.upos === "PROPN").map((x) => String(x.lemma ?? x.form))), numbers: new Set(clause.filter((x) => x.upos === "NUM").map((x) => String(x.lemma ?? x.form))),
      indefinite: F.PronType === "Ind" || D.Definite === "Ind" || D.PronType === "Ind" || (m.upos === "NOUN" && m.number === "Plur" && !det && !children.some((c) => c.deprel === "nmod:poss")),
      pronoun: !m.written || m.upos === "PRON" || m.upos === "DET", relative: /Rel/.test(F.PronType ?? ""), // regex-ok: a UD feature value
      // what 3.1 of the paper leaves out: numbers, expletives, quantifiers over an "of" phrase
      excluded: m.written && (m.upos === "NUM" || base(r?.deprel) === "expl" || (m.upos === "DET" && children.some((c) => base(c.deprel) === "nmod"))) }];
  }));
  const I = (m) => info.get(m.entry), first = (m) => m.person === "1", second = (m) => m.person === "2", personal = (m) => I(m).pronoun && (first(m) || second(m));
  const speakerOf = (m) => (m.floor?.speaker ? find(m.floor.speaker.entry) : null);
  const animacy = new Map();
  for (const m of all) { const kind = m.written ? kindOf(m.upos, m.word) : null; if (kind) animacy.set(m.entry, kind === "person" || kind === "animal" ? "Anim" : "Inan"); }
  const sexOf = (m) => m.gender ?? (m.written && (m.upos === "NOUN" || m.upos === "PROPN") ? names.get(m.word)?.gender ?? genders.get(m.word) ?? null : null);
  for (const m of all) { for (const p of [m.floor?.speaker, m.floor?.listener]) if (p) animacy.set(p.entry, "Anim"); if (m.written && m.upos === "PRON") { if (m.gender === "Neut") animacy.set(m.entry, "Inan"); else if (m.gender && m.type === "Prs") animacy.set(m.entry, "Anim"); } }
  const pooled = (c, k) => new Set(c.flatMap((m) => values(k === "animacy" ? animacy.get(m.entry) : k === "gender" ? sexOf(m) : m[k])));
  const compatible = (a, b) => ["number", "gender", "animacy"].every((k) => { const x = pooled(a, k), y = pooled(b, k); return !x.size || !y.size || [...x].some((v) => y.has(v)); });
  const within = (a, b) => a.order === b.order && a.written && b.written && (I(a).ids.has(b.row) || I(b).ids.has(a.row));
  /** the speaker constraints of pass 1, on every later join */
  const forbidden = (a, b) => {
    for (const [x, y] of [[a, b], [b, a]]) {
      if (x.floor?.speaker && find(x.floor.speaker.entry) === find(y.entry) && !first(x)) return true;
      if (personal(x) && I(y).nominal && y.floor && x.floor && y.floor.n === x.floor.n) return true;
    }
    if (personal(a) && personal(b)) { const s = speakerOf(a), t = speakerOf(b); if (s && t && s !== t && a.person === b.person) return true; if (s && t && s === t && a.person !== b.person) return true; }
    return false;
  };
  // the constraints hold between every pair of the two clusters: sameness never chains
  const barred = (a, b) => cluster(a).some((x) => cluster(b).some((y) => forbidden(x, y)));
  const join = (from, to, pass) => {
    const a = find(from.entry), b = find(to.entry); if (a === b) return false;
    parent.set(a, b); members.get(b).push(...members.get(a)); members.delete(a); joins.push({ from: from.entry, to: to.entry, pass }); return true;
  };
  // ── candidate order ──
  const clauseHead = (o, id) => { let x = idx.get(o).get(id); while (x && !(CLAUSE.has(base(x.deprel)) || (base(x.deprel) === "conj" && x.upos === "VERB")) && idx.get(o).get(x.head)) x = idx.get(o).get(x.head); return x?.id; };
  const bfs = new Map();
  const carried = new Map(); for (const m of all) if (!m.written) carried.set(`${m.order}.${m.row}`, m);
  const walk = (o, from, stop) => { const out = [], q = [from]; while (q.length) { const x = q.shift(); for (const m of [written.get(`${o}.${x}`), carried.get(`${o}.${x}`)]) if (m) out.push(m); for (const c of [...(kids.get(o).get(x) ?? [])].sort((p, r) => p.id - r.id)) { if (stop && CLAUSE.has(base(c.deprel))) continue; q.push(c.id); } } return out; };
  const sentence = (o) => bfs.get(o) ?? bfs.set(o, (kids.get(o).get(0) ?? []).flatMap((r) => walk(o, r.id, false)).concat(all.filter((m) => m.order === o && !m.written))).get(o);
  const bySentence = new Map(); for (const m of all) (bySentence.get(m.order) ?? bySentence.set(m.order, []).get(m.order)).push(m);
  const candidates = (m, reach = Infinity) => {
    const own = walk(m.order, clauseHead(m.order, m.row), true), rest = sentence(m.order).filter((x) => !own.includes(x)), seen = new Set(), out = [];
    const take = (list) => { for (const x of list) if (at.get(x.entry) < at.get(m.entry) && !seen.has(x.entry)) { seen.add(x.entry); out.push(x); } };
    take(own); take(rest);
    for (let o = m.order - 1; o >= 0 && m.order - o <= reach; o--) if (bySentence.has(o)) take(sentence(o));
    return out;
  };
  const sieve = (pass, wants, match, { anyFirst = false, reach } = {}) => {
    if (!on.has(pass)) return;
    for (const m of all) {
      if (I(m).excluded || !wants(m)) continue;
      const c = cluster(m); if (c.some((x) => at.get(x.entry) < at.get(m.entry))) continue;   // only the first mention of a cluster
      if (!anyFirst && I(m).indefinite) continue;
      for (const b of candidates(m, reach)) { if (find(b.entry) === find(m.entry) || I(b).excluded) continue; if (match(m, b, cluster(m), cluster(b)) && !barred(m, b)) { join(m, b, pass); break; } }
    }
  };
  // 1 speaker
  if (on.has(1)) {
    const seat = new Map();
    for (const m of all) {
      if (!personal(m) || !m.floor?.speaker) continue; const who = first(m) ? m.floor.speaker : m.floor.listener; const speaker = m.floor.speaker; if (!speaker) continue;
      const seated = first(m) ? speaker : who ?? speaker, key = `${find(seated.entry)}|${m.person}|${m.number ?? ""}`, prior = seat.get(key);
      // the one speaking: a mention the floor names, or an earlier mention bearing the transcript's name for the speaker
      const named = first(m) && m.number !== "Plur" ? (who && by.has(who.entry) ? by.get(who.entry) : m.floor.name ? all.findLast((x) => at.get(x.entry) < at.get(m.entry) && I(x).nominal && I(x).exact.split(" ").join("") === m.floor.name) ?? null : null) : null;
      if (prior) join(m, prior, 1);
      else if (named && named.entry !== m.entry && !barred(m, named)) join(m, named, 1);
      seat.set(key, m);
    }
  }
  const nom = (m) => I(m).nominal;
  sieve(2, nom, (m, b) => I(b).nominal && I(m).exact === I(b).exact, { anyFirst: true });
  sieve(3, nom, (m, b) => I(b).nominal && I(m).relaxed === I(b).relaxed);
  // 4 precise constructs: read off the rows, not searched in candidate order
  if (on.has(4)) for (const m of all) {
    if (!m.written || I(m).excluded) continue; const r = idx.get(m.order).get(m.row), head = written.get(`${m.order}.${r.head}`), k = kids.get(m.order).get(m.row) ?? [];
    if (base(r.deprel) === "appos" && head && !barred(m, head)) join(m, head, 4);
    if (m.predicative) { const s = k.find((c) => base(c.deprel) === "nsubj"), subject = s && written.get(`${m.order}.${s.id}`); if (subject && !barred(m, subject)) { const [late, early] = at.get(subject.entry) < at.get(m.entry) ? [m, subject] : [subject, m]; join(late, early, 4); } }
    if (I(m).relative) { let x = r; while (x && base(x.deprel) !== "acl") x = idx.get(m.order).get(x.head); const noun = x && written.get(`${m.order}.${x.head}`); if (noun && noun !== m && !barred(m, noun)) join(m, noun, 4); }
  }
  if (on.has(4)) for (const [m, role] of roles) { const head = by.get(m.entry), mod = by.get(role.entry); if (head && mod && compatible(cluster(head), cluster(mod)) && !barred(head, mod)) join(head, mod, 4); }
  const initials = (m) => I(m).exact.split(" ").map((w) => w[0]).filter((c) => c !== c.toLowerCase()).join("");
  sieve(4, (m) => m.upos === "PROPN", (m, b) => b.upos === "PROPN" && ((m.word.length > 1 && m.word === initials(b)) || (b.word.length > 1 && b.word === initials(m))), { anyFirst: true });
  // 5-7 strict head
  const headMatch = (m, c) => c.some((x) => I(x).nominal && x.word === m.word);
  const included = (mine, theirs) => { const have = new Set(theirs.flatMap((x) => [...I(x).words])); return mine.every((x) => [...I(x).words].every((w) => have.has(w))); };
  const modifiers = (m, b) => [...I(m).mods].every((w) => I(b).mods.has(w));
  sieve(5, nom, (m, b, c, d) => headMatch(m, d) && included(c, d) && modifiers(m, b) && !within(m, b));
  sieve(6, nom, (m, b, c, d) => headMatch(m, d) && included(c, d) && !within(m, b));
  sieve(7, nom, (m, b, c, d) => headMatch(m, d) && modifiers(m, b) && !within(m, b));
  // 8 proper head word: no mismatch of proper modifiers or numbers
  sieve(8, (m) => m.upos === "PROPN", (m, b) => b.upos === "PROPN" && m.word === b.word && !within(m, b) && [...I(m).propers].every((w) => !I(b).propers.size || I(b).propers.has(w)) && [...I(m).numbers].every((w) => I(b).numbers.has(w)));
  // 9 relaxed head: the head is any word of the antecedent's cluster, both proper
  sieve(9, (m) => m.upos === "PROPN", (m, b, c, d) => b.upos === "PROPN" && (kindOf("PROPN", m.word) ?? "") === (kindOf("PROPN", b.word) ?? "") && d.some((x) => I(x).words.has(m.word)) && included(c, d) && !within(m, b));
  // 10 pronouns: agreement, within three sentences; person is not enforced between two pronouns when one stands inside a floor
  sieve(10, (m) => I(m).pronoun && !I(m).relative, (m, b, c, d) => {
    if (!compatible(c, d)) return false;
    const persons = (x) => new Set(x.filter((y) => I(y).pronoun).map((y) => y.person ?? "3")), p = persons(c), q = persons(d);
    if (p.size && q.size && ![...p].some((v) => q.has(v)) && !(m.quoted || b.quoted || (!quotes.size && (m.floor || b.floor)))) return false;
    return true;
  }, { reach: 3, anyFirst: true });
  const root = new Map(), chain = new Map();
  for (const c of members.values()) { const list = [...c].sort((a, b) => at.get(a.entry) - at.get(b.entry)); list.forEach((m, i) => { root.set(m.entry, list[0].entry); if (i) chain.set(m.entry, list[i - 1].entry); }); }
  return { joins, root, chain, added, mentions: all };
}
