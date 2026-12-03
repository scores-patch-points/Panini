// predict.mjs — A READING HABIT THAT PREDICTS. Before the next mention is read, which being is expected there (from the beings as they stand and the slot
// being filled: its kāraka, its verb, the floor)? Then the word arrives: how probable is that word if it is this being, or someone new? The two together
// are the posterior (the Bayesian account of pronouns: Kehler et al. 2008; Rohde & Kehler 2014). Two surprises fall out, kept apart as in
// emergence/surprise: of the word under the expectation (bits), and how far the belief about who moved (KL of after from before, bits).
// Expectation is learned from other text (a softmax over the beings and "new"); the word's likelihoods are counts over the same text.
// Nothing learned is written anywhere. TYPED NUMBERS, named: a being is expected only if mentioned within reach; add-one smoothing; AdaGrad step 0.1,
// 4 passes, L2 1e-4, a fixed shuffle seed.
const bucket = (d) => (d <= 0 ? "0" : d === 1 ? "1" : d <= 3 ? "2-3" : "4+");
const sizeOf = (n) => (n === 1 ? "1" : n === 2 ? "2" : n <= 4 ? "3-4" : n <= 9 ? "5-9" : "10+");
const before = (x, a) => x.order < a.order || (x.order === a.order && x.row < a.row);
const subject = (m) => m.role === "kartṛ" || m.role === "nsubj";

/** expectations over the beings: features of one being's past, seen from the slot `a` is about to fill; nothing of a's own word */
function slotClues(a, past, rank) {
  if (!past) return ["N", `N slot ${a.role}`, `N verb ${a.pform}`, `N slot ${a.role} verb form ${a.vform}`, `N sentence ${Math.min(a.order, 4)}`];
  const last = past[past.length - 1], d = bucket(a.order - last.order), subj = past.filter(subject).length;
  const out = [`d${d}`, `r${Math.min(rank, 6)}`, `size ${sizeOf(past.length)}`, `d${d} size ${sizeOf(past.length)}`, `last ${last.role} → ${a.role}`, `last ${last.role} → ${a.role} d${d}`, `doer ${Math.min(subj, 3)} → ${a.role}`, past.some((m) => m.named) ? "named" : "never named", past.some((m) => m.pform === a.pform) ? `did this verb → ${a.role}` : "never this verb"];
  if (past.some((m) => m.order === a.order)) out.push(`here → ${a.role}`);
  const F = a.floor; if (F) { for (const [seat, p] of [["speaker", F.speaker], ["listener", F.listener]]) if (p && past.some((m) => m.entry === p.entry)) out.push(`${seat} → ${a.role}`, `${seat}`); }
  return out;
}
const pooled = (past, k) => { const s = new Set(past.map((m) => m[k]).filter(Boolean)); return s.size === 0 ? "unmarked" : s.size > 1 ? "mixed" : [...s][0]; };
const seatOf = (a, past) => { const F = a.floor; if (!F) return "no floor"; if (!past) return "new"; if (F.speaker && past.some((m) => m.entry === F.speaker.entry)) return "speaker"; if (F.listener && past.some((m) => m.entry === F.listener.entry)) return "listener"; return "neither"; };
const kindOf = (m) => (!m.written ? "unwritten" : m.named ? "noun" : m.anaphor ? `pron ${m.type}` : m.upos);

/** the word's factors: [table, condition, value] */
function wordFactors(a, past) {
  const kind = kindOf(a), state = past ? `${bucket(a.order - past[past.length - 1].order)} ${kindOf(past[past.length - 1]).split(" ")[0]}` : "new";
  const out = [["kind", state, kind], ["person", `${seatOf(a, past)}|${past ? pooled(past.filter((m) => m.person !== "3"), "person") : "new"}`, a.person],
    ["number", past ? pooled(past, "number") : "new", a.number ?? "-"], ["gender", past ? pooled(past, "gender") : "new", a.gender ?? "-"]];
  if (a.named) {
    const lemmas = past ? new Set(past.filter((m) => m.named).map((m) => m.word)) : new Set(), again = lemmas.has(a.word);
    if (lemmas.size) out.push(["repeat", `${a.upos} ${state}`, again ? "again" : "other"]);
    out.push(again ? ["among", "", null, 1 / lemmas.size] : ["word", "", a.word]);
  }
  return out;
}

export function predict({ describe, offersOf }) {
  function learn({ train, reach, floors = null }) {
    const counts = new Map(), values = new Map();
    const tally = (t, c, v) => { const k = `${t}|${c}`, m = counts.get(k) ?? counts.set(k, { n: 0, of: new Map() }).get(k); m.n++; m.of.set(v, (m.of.get(v) ?? 0) + 1); (values.get(t) ?? values.set(t, new Set()).get(t)).add(v); };
    const logP = (t, c, v) => { const m = counts.get(`${t}|${c}`), V = (values.get(t)?.size ?? 0) + 1; return Math.log(((m?.of.get(v) ?? 0) + 1) / ((m?.n ?? 0) + V)); };
    const word = (a, past) => wordFactors(a, past).reduce((s, [t, c, v, p]) => s + (p !== undefined ? Math.log(p) : logP(t, c, v)), 0);
    const ids = new Map(), id = (s) => { let i = ids.get(s); if (i === undefined) ids.set(s, (i = ids.size)); return i; };
    const set = [];
    for (const { L, ent } of train) {
      const ms = describe(L, { floors }), beings = new Map();
      for (const a of ms) {
        const e = ent.get(a.entry); if (!e) continue;
        const near = [...beings].filter(([, p]) => a.order - p[p.length - 1].order <= reach).reverse().sort((x, y) => y[1][y[1].length - 1].order - x[1][x[1].length - 1].order || y[1][y[1].length - 1].row - x[1][x[1].length - 1].row);
        const right = near.map(([k]) => k === e), any = right.includes(true);
        for (const [t, c, v, p] of wordFactors(a, any ? beings.get(e) : null)) if (p === undefined) tally(t, c, v);
        if (near.length) set.push({ f: near.map(([, p], i) => Int32Array.from(slotClues(a, p, i), id)).concat([Int32Array.from(slotClues(a, null), id)]), right: right.concat([!any]) });
        (beings.get(e) ?? beings.set(e, []).get(e)).push(a);
      }
    }
    const w = new Float64Array(ids.size), g2 = new Float64Array(ids.size), grad = new Float64Array(ids.size);
    let state = 7; const rnd = () => (state = (state * 48271) % 2147483647) / 2147483647;
    for (let pass = 0; pass < 4; pass++) {
      for (let i = set.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [set[i], set[j]] = [set[j], set[i]]; }
      for (const c of set) {
        const s = c.f.map((r) => { let t = 0; for (const k of r) t += w[k]; return t; }), top = Math.max(...s), x = s.map((v) => Math.exp(v - top)), Z = x.reduce((p, q) => p + q, 0), R = x.reduce((p, v, i) => p + (c.right[i] ? v : 0), 0) || 1e-12;
        const touched = [];
        c.f.forEach((r, i) => { const g = (c.right[i] ? x[i] / R : 0) - x[i] / Z; if (g) for (const k of r) { if (!grad[k]) touched.push(k); grad[k] += g; } });
        for (const k of touched) { if (!grad[k]) continue; const g = grad[k] - 1e-4 * w[k]; g2[k] += g * g; w[k] += (0.1 * g) / Math.sqrt(g2[k] + 1e-8); grad[k] = 0; }
      }
    }
    const sum = (list) => list.reduce((t, s) => t + (ids.has(s) ? w[ids.get(s)] : 0), 0);
    const norm = (logs) => { const top = Math.max(...logs), x = logs.map((l) => Math.exp(l - top)), Z = x.reduce((p, q) => p + q, 0); return x.map((v) => v / Z); };
    /** believe(a, pasts) → over [each being…, new]: { expected, heard (the word alone), after, surprisal (bits), moved (bits) } */
    function believe(a, pasts) {
      const order = pasts.map((p, i) => i).sort((x, y) => { const p = pasts[x][pasts[x].length - 1], q = pasts[y][pasts[y].length - 1]; return q.order - p.order || q.row - p.row; }), rank = []; order.forEach((i, r) => { rank[i] = r; });
      const E = pasts.map((p, i) => sum(slotClues(a, p, rank[i]))).concat([sum(slotClues(a, null))]), W = pasts.map((p) => word(a, p)).concat([word(a, null)]);
      const expected = norm(E), heard = norm(W), after = norm(E.map((e, i) => e + W[i]));
      const lw = Math.max(...W), evidence = expected.reduce((s, p, i) => s + p * Math.exp(W[i] - lw), 0);
      return { expected, heard, after, surprisal: -(Math.log(evidence) + lw) / Math.LN2, moved: after.reduce((s, p, i) => s + (p > 0 ? p * Math.log2(p / expected[i]) : 0), 0) };
    }
    /** a score for Penelope's holding: which of `expected`, `heard` or `after` she weighs; a being's share is split over the mentions offered of it */
    const score = (which) => (a, cands, beingOf) => {
      const groups = new Map(); cands.forEach((c, i) => { const k = c.root ?? c.being[0].entry; (groups.get(k) ?? groups.set(k, { at: [], being: c.being }).get(k)).at.push(i); });
      const list = [...groups.values()], pasts = list.map((g) => { const p = g.being.filter((m) => before(m, a)); return p.length ? p : [cands[g.at[0]].b]; });
      const p = believe(a, pasts)[which], logs = [];
      list.forEach((g, k) => { for (const i of g.at) logs[i] = Math.log(Math.max(p[k], 1e-300) / g.at.length); });
      return { logs, none: Math.log(Math.max(p[list.length], 1e-300)) };
    };
    /** clues for the ranker: how expected the candidate's being was, and how well the word fits it, in whole bits below the best */
    const asClues = {
      prepare: () => new WeakMap(),
      clues: (ctx, a, c) => { const p = c.being.filter((m) => before(m, a)); const past = p.length ? p : [c.b]; const E = sum(slotClues(a, past, 1)) - sum(slotClues(a, null)), W = word(a, past) - word(a, null); const b = (v) => Math.max(-8, Math.min(8, Math.round(v / Math.LN2))); return [`P expected ${b(E)}`, `P word ${b(W)}`, `P both ${b(E + W)}`, `P both ${b(E + W)} ${kindOf(a)}`]; },
      fresh: (ctx, a) => [`NEW P ${kindOf(a)}`],
    };
    /** how much the word removes, given the true beings: over the third-person anaphors of a gold-marked text */
    function measure(L, ent, wanted) {
      const ms = describe(L, { floors }), beings = new Map(), out = [];
      for (const a of ms) {
        const e = ent.get(a.entry);
        if (e && wanted.has(a.entry)) {
          const near = [...beings].filter(([, p]) => a.order - p[p.length - 1].order <= reach);
          if (near.length) {
            const r = believe(a, near.map(([, p]) => p)), i = near.findIndex(([k]) => k === e), right = i < 0 ? near.length : i;
            const H = (p) => p.reduce((s, x) => s - (x > 0 ? x * Math.log2(x) : 0), 0), top = (p) => p.indexOf(Math.max(...p));
            const recent = near.map(([, p], k) => [p[p.length - 1], k]).sort((x, y) => y[0].order - x[0].order || y[0].row - x[0].row)[0][1];
            const rec = { beings: near.length, recent: recent === right, surprisal: r.surprisal, moved: r.moved, share: Math.max(...r.after), uncertainty: { before: H(r.expected), word: H(r.heard), after: H(r.after) } };
            for (const k of ["expected", "heard", "after"]) { rec[k] = top(r[k]) === right; rec[`bits ${k}`] = -Math.log2(Math.max(r[k][right], 1e-12)); }
            rec["bits uniform"] = Math.log2(near.length + 1);
            out.push(rec);
          }
        }
        if (e) (beings.get(e) ?? beings.set(e, []).get(e)).push(a);
      }
      return out;
    }
    return { believe, score, asClues, measure, trained: set.length };
  }
  return { learn };
}
