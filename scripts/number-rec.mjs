// number-rec.mjs — THE NUMBER ON A NAME IS A HELD DESIGNATION, CONCEDED ONLY WHERE IT MAKES A DIFFERENCE (DMD: Bateson's difference that makes a difference).
// The parser marks "NES" singular. That is a designation, not a fact about the being: a utility is called "they". It is held, and it can be taken back (REC).
// It is a difference that makes a difference only if holding it the other way changes what the reading concludes. So, reading left to right:
//   DEF  at a plural third-person anaphor, judge it as held, and judge it again with one singular name's singular let go (it then agrees with both).
//        If the answer was not that name's being and now is, the singular made a difference here: the name is opened, provisionally.
//   EVA  every later plural anaphor is judged the same way, the pronouns already landed on the name counting as part of its being.
//   REC  if one in ANOTHER SENTENCE lands on it again, only because of the release, the singular is conceded: the name's mentions carry both numbers
//        from then on and what rested on the singular is judged again (the caller holds again over `release(...)`).
// "Again" is the structure of the word, not a typed count. A name opened and never made a difference again stays exactly as held. A name with no such
// pronoun keeps its singular. Nothing says "names have no number"; "he", "she" and "it" still agree with the released mark.
// No score, share or threshold of this organ's own: it asks the caller's ranker twice and compares who was chosen. It reads marks (Number, the part of
// speech), never words. A reading with no number mark at all is a typed gap, not a silent pass.
// Pure: it is handed the mentions, the offers, the ranker and the holder. It imports nothing.
//
// TYPED GAPS: the released mark is "Sing,Plur" (the reader's own way of writing both); whether the answer changed is the ranker's say, so this is only as
// good as the ranker; the reach of the offers is the caller's; the concession is recorded here, not yet as a REC entry in Penelope's log.

const BOTH = "Sing,Plur";
const isSingularName = (m) => m.written && m.upos === "PROPN" && m.number === "Sing";

/** numberRec({ order, offers, anaphors, score, hold }) → { conceded: Map name → { def, rec }, events: [{ kind, name, order, entry }], gap }
 *   order      the mentions in reading order ({ entry, order, written, upos, word, number })
 *   offers     Map anaphor entry → [earlier entries, nearest first]
 *   anaphors   the plural third-person anaphors (entries) the reading may ask about
 *   score      (a, [{ b, being }], beingOf) → { logs: [number], none: number | null }: the caller's ranker
 *   hold       ({ order, offers, score }) → Map entry → entry: the first reading, with nothing let go */
export function numberRec({ order, offers, anaphors, score, hold }) {
  const conceded = new Map(), events = [];
  if (!order.some((m) => m.number === "Sing" || m.number === "Plur")) return { conceded, events, gap: "no_number_mark" };
  const pointer = hold({ order, offers, score }), by = new Map(order.map((m) => [m.entry, m])), at = new Map(order.map((m, i) => [m.entry, i]));
  const root = (e) => { let n = 0; while (pointer.get(e) && n++ < order.length) e = pointer.get(e); return e; };
  const open = new Map();
  for (const a of order) {
    if (!anaphors.has(a.entry) || !offers.has(a.entry)) continue;
    const t = at.get(a.entry), members = new Map();
    for (let i = 0; i < t; i++) { const r = root(order[i].entry); (members.get(r) ?? members.set(r, []).get(r)).push(order[i]); }
    const offs = offers.get(a.entry).filter((e) => at.get(e) < t), names = [];
    for (const e of [...offs].reverse()) { const b = by.get(e); if (isSingularName(b) && !conceded.has(b.word) && !names.includes(b.word)) names.push(b.word); }
    // each name's being as held now (its own mentions) and as provisionally joined (the pronouns already landed on it)
    const named = new Map(), provisional = new Map();
    for (const name of names) {
      const own = new Set(order.slice(0, t).filter((m) => isSingularName(m) && m.word === name).map((m) => root(m.entry)));
      named.set(name, own); provisional.set(name, new Set([...own, ...(open.get(name)?.joined ?? []).map(root)]));
    }
    // the answer as held, nothing let go; and the answer with every singular in reach let go together. The difference is credited to the name the
    // ranker then chooses, never to two names that compete for the same pronoun.
    const judge = (f, label) => {
      const cands = offs.map((e) => ({ b: f(by.get(e)), being: (members.get(root(e)) ?? [by.get(e)]).map(f) }));
      const { logs, none } = score(a, cands, (e) => (members.get(root(e)) ?? [by.get(e)]).map(f));
      const top = Math.max(...logs, none ?? -Infinity), per = new Map();
      offs.forEach((e, i) => { const k = label(root(e)); per.set(k, (per.get(k) ?? 0) + Math.exp(logs[i] - top)); });
      let best = null, v = none === null ? 0 : Math.exp(none - top);
      for (const [k, p] of per) if (p > v) { v = p; best = k; }
      return best;
    };
    const everyone = new Set(names), letGo = (m) => (isSingularName(m) && everyone.has(m.word) ? { ...m, number: BOTH } : m);
    const nameOf = (r) => names.find((n) => provisional.get(n).has(r)) ?? `root:${r}`;
    const held = judge((m) => m, (r) => r), chosen = judge(letGo, nameOf);
    if (chosen === null || !names.includes(chosen) || named.get(chosen).has(held)) continue;
    const name = chosen, o = open.get(name);
    if (!o) { open.set(name, { order: a.order, joined: [a.entry] }); events.push({ kind: "DEF", name, order: a.order, entry: a.entry }); continue; }
    o.joined.push(a.entry);
    if (a.order > o.order) { conceded.set(name, { def: { order: o.order }, rec: { order: a.order, entry: a.entry } }); events.push({ kind: "REC", name, order: a.order, entry: a.entry }); }
  }
  return { conceded, events, gap: null };
}

/** release(order, conceded) → the mentions with every conceded name's singular let go; the input is not changed */
export const release = (order, conceded) => order.map((m) => (isSingularName(m) && conceded.has(m.word) ? { ...m, number: BOTH } : m));
