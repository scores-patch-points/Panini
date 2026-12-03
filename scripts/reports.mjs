// reports.mjs — A READING HABIT: which verbs report speech, learned from other text. A verb's words may stand in a clause of its own (ccomp, parataxis)
// or, where a treebank cuts them off, in the sentence that follows. A verb is a reporting verb when, with a third-person kartṛ, a first person there is
// more often that kartṛ, or a second person its sampradāna, than not. TYPED: seen at least twice; the line is "more often than not"; "the sentence that
// follows" is one sentence. Nothing learned is written anywhere.
const base = (d) => String(d ?? "").split(":")[0];
const quoted = (d) => base(d) === "ccomp" || base(d) === "parataxis";

/** predications(layer, mentions, karakaRows) → every verb with a doer: { n, order, row, verb, kartr, to, clause } in reading order */
function predications(L, ms, kRows) {
  const written = new Map(), carried = new Map(); for (const m of ms) (m.written ? written : carried).set(`${m.order}.${m.row}`, m);
  const out = [];
  for (const s of L.sentences) {
    const rows = kRows(s);
    for (const v of rows) {
      if (v.upos !== "VERB") continue;
      const kid = (k) => rows.filter((r) => r.head === v.id && r.karaka === k).map((r) => written.get(`${s.order}.${r.id}`)).find(Boolean) ?? null;
      const kartr = kid("kartṛ") ?? carried.get(`${s.order}.${v.id}`) ?? null; if (!kartr) continue;
      out.push({ n: out.length, order: s.order, row: v.id, verb: v.lemma ?? v.form, kartr, to: kid("sampradāna"), clause: rows.some((r) => r.head === v.id && quoted(r.deprel)) });
    }
  }
  return out;
}
/** is mention m inside what predication f would report */
const inside = (m, f) => (f.clause ? m.order === f.order && m.up.some((x, i) => i > 0 && x.id === f.row && quoted(m.up[i - 1].deprel)) : m.order === f.order + 1);

/** the predications that stand outside quotation q, in its sentences or the one on either side, nearest first */
function around(frames, Q, q) {
  let from = Infinity, to = -Infinity; for (const [k, v] of Q) if (v === q) { const o = +k.split(".")[0]; from = Math.min(from, o); to = Math.max(to, o); }
  const far = (f) => (f.order < from ? from - f.order : f.order > to ? f.order - to : 0);
  return frames.filter((f) => far(f) <= 1 && Q.get(`${f.order}.${f.row}`) !== q).sort((x, y) => far(x) - far(y));
}

/** reports({ describe, karakaRows, stem, quotations }) → { learn(train) → Set of verbs, floorsFor(L, mentions, verbs, floorsOf) → floors,
 *  quoteSpeakers(L, mentions, verbs) → Map quotation → the kartṛ of the nearest reporting verb outside it } */
export function reports({ describe, karakaRows, stem, quotations = () => new Map() }) {
  const done = new WeakMap(), kRows = (s) => done.get(s.rows) ?? done.set(s.rows, karakaRows(s.rows, { stem })).get(s.rows);
  function learn(train) {
    const seen = new Map();
    for (const { L, ent } of train) {
      const ms = describe(L), by = new Map(); for (const m of ms) if (m.person === "1" || m.person === "2") (by.get(m.order) ?? by.set(m.order, []).get(m.order)).push(m);
      const frames = predications(L, ms, kRows), Q = quotations(L), tally = (f, m) => { const who = m.person === "1" ? f.kartr : f.to; if (!who || who === m || !ent.has(m.entry) || !ent.has(who.entry)) return; const t = seen.get(f.verb) ?? seen.set(f.verb, [0, 0]).get(f.verb); t[1]++; if (ent.get(who.entry) === ent.get(m.entry)) t[0]++; };
      // where the text marks quotations, the words are the quotation's, and the reporting verb stands outside it
      for (const q of new Set(Q.values())) { const near = around(frames, Q, q).filter((f) => f.kartr.person === "3"); for (const m of ms) if ((m.person === "1" || m.person === "2") && Q.get(`${m.order}.${m.row}`) === q) for (const f of near) tally(f, m); }
      for (const f of frames) {
        if (f.kartr.person !== "3") continue;
        for (const m of by.get(f.clause ? f.order : f.order + 1) ?? []) {
          if (!Q.has(`${m.order}.${m.row}`) && inside(m, f)) tally(f, m);
        }
      }
    }
    const verbs = new Set([...seen].filter(([, [r, n]]) => n >= 2 && 2 * r > n).map(([v]) => v));
    verbs.seen = seen; return verbs;
  }
  function floorsFor(L, ms, verbs, floorsOf) {
    const frames = predications(L, ms, kRows).filter((f) => verbs.has(f.verb)).map((f, n) => ({ ...f, n })), byVerb = new Map(frames.map((f) => [`${f.order}.${f.row}`, f]));
    const governing = (order, up) => { for (let i = 1; i < up.length; i++) if (quoted(up[i - 1].deprel)) { const f = byVerb.get(`${order}.${up[i].id}`); if (f) return f; } return null; };
    const rows = new Map(L.sentences.map((s) => [s.order, new Map(kRows(s).map((r) => [r.id, r]))]));
    for (const f of frames) { const up = []; let x = rows.get(f.order).get(f.row); for (let i = 0; x && i < 40; i++) { up.push(x); x = rows.get(f.order).get(x.head); } f.parent = governing(f.order, up); }
    const list = ms.map((m) => ({ ...m, gov: governing(m.order, m.up) }));
    const held = floorsOf({ mentions: list, frames, opens: () => true });
    return { of: held.of, floors: held.floors };
  }
  function quoteSpeakers(L, ms, verbs) {
    const frames = predications(L, ms, kRows).filter((f) => verbs.has(f.verb)), Q = quotations(L), out = new Map();
    for (const q of new Set(Q.values())) { const f = around(frames, Q, q)[0]; if (f) out.set(q, f.kartr); }
    return out;
  }
  return { learn, floorsFor, quoteSpeakers };
}
