// admission.mjs — A READING HABIT: WHICH WORDS ARE MENTIONS, learned from other text. khora perceives (it admits what takes part in a predication,
// and the subject a verb carries); which words a language and a way of marking count as a mention is a habit, learned from trees whose mentions are
// marked. Every word of the rows is a candidate, and every subject khora finds carried by a verb; each is weighed on what the tree says of it
// (its class, its relation, its word, its head, its dependents, its neighbours) and on khora's own judgment of it (whether it takes part in a
// predication), and admitted when it is more likely a mention than not.
// Nothing here is a list of words or relations. TYPED NUMBERS, named: AdaGrad step 0.1, 4 passes, L2 1e-4, a fixed shuffle seed; "more likely than not".
import { goldOfMentions } from "./gold-layer.mjs";

const base = (d) => String(d ?? "").split(":")[0];
const featsOf = (f) => Object.fromEntries(String(f ?? "").split("|").filter((x) => x.includes("=")).map((x) => x.split("=")));

/** admission(beingsOf) → { candidates(sentences), learn(layers) → habit, load(saved) → habit }; a habit is { admit(sentences) → mentions, saved() } */
export function admission(beingsOf) {
  /** every candidate of the rows, with its clues */
  function candidates(sentences) {
    const khora = beingsOf(sentences).mentions, at = (m) => [`${m.order}.${m.id}`, m], out = [];
    const carried = new Map(khora.filter((m) => m.kind === "unwritten").map(at)), takes = new Map(khora.filter((m) => m.kind === "written").map(at));
    for (const s of sentences) {
      const by = new Map(s.rows.map((r) => [r.id, r])), kids = new Map(); for (const r of s.rows) (kids.get(r.head) ?? kids.set(r.head, []).get(r.head)).push(r);
      s.rows.forEach((r, i) => {
        const F = featsOf(r.feats), h = by.get(r.head), k = kids.get(r.id) ?? [], rels = [...new Set(k.map((c) => base(c.deprel)))].sort(), u = r.upos, rel = base(r.deprel);
        const f = ["1", `u ${u}`, `d ${r.deprel}`, `ud ${u} ${r.deprel}`, `udh ${u} ${rel} ${h?.upos ?? "top"}`, `w ${r.lemma}`, `wd ${r.lemma} ${rel}`, `P ${u} ${F.Person ?? "-"}`, `T ${u} ${F.PronType ?? "-"}`, `N ${u} ${F.Number ?? "-"}`, `C ${u} ${F.Case ?? "-"}`,
          `up ${u} ${rel} ${base(h?.deprel)}`, `hw ${rel} ${h?.lemma ?? "-"}`, `kids ${u} ${rels.join(",")}`, ...rels.map((x) => `kid ${u} ${x}`), `prev ${s.rows[i - 1]?.upos ?? "-"} ${u}`, `next ${u} ${s.rows[i + 1]?.upos ?? "-"}`, `lone ${u} ${s.rows.some((x) => x.upos === "VERB")} ${rel}`];
        const K = takes.has(`${s.order}.${r.id}`) ? "takes part" : "does not";
        f.push(`K ${K}`, `K ${K} ${u}`, `K ${K} ${u} ${rel}`);
        // a coordinated word takes the relation of what it is coordinated with
        if (rel === "conj" && h) f.push(`conj ${u} of ${h.upos} ${base(h.deprel)}`);
        out.push({ f, m: { order: s.order, row: String(r.id), kind: "written", relation: r.deprel, takes: takes.has(`${s.order}.${r.id}`), person: F.Person ?? null, number: F.Number ?? null, gender: F.Gender ?? null, ...(r.end != null ? { start: r.start, end: r.end } : {}) } });
        const c = carried.get(`${s.order}.${r.id}`);
        if (c) out.push({ f: ["U", `U w ${r.lemma}`, `U P ${c.person} ${c.number ?? "-"}`, `U form ${F.VerbForm ?? "-"} ${F.Mood ?? "-"} ${F.Voice ?? "-"}`, `U d ${r.deprel} ${u}`, `U P ${c.person} ${rel}`, ...rels.map((x) => `U kid ${x}`)],
          m: { order: s.order, row: String(r.id), kind: "unwritten", relation: c.relation, takes: true, person: c.person, number: c.number ?? null, gender: null, ...(r.end != null ? { start: r.start, end: r.end } : {}) } });
      });
    }
    return out;
  }
  function habitOf(weights) {
    const sum = (f) => f.reduce((t, s) => t + (weights.get(s) ?? 0), 0);
    return {
      admit: (sentences, tag) => candidates(sentences).filter((c) => sum(c.f) > 0).map((c, i) => ({ entry: `${tag}:${i}`, ...c.m })),
      saved: () => ({ weights: [...weights] }),
    };
  }
  /** learn(layers) — layers: [{ sentences, d }] a gold document and its rows */
  function learn(layers) {
    const ids = new Map(), id = (s) => { let i = ids.get(s); if (i === undefined) ids.set(s, (i = ids.size)); return i; };
    const set = [];
    for (const { sentences, d } of layers) {
      const c = candidates(sentences), { ent } = goldOfMentions(d, { sentences, mentions: c.map((x, i) => ({ entry: i, ...x.m })) });
      c.forEach((x, i) => set.push({ f: Int32Array.from(x.f, id), y: ent.has(i) ? 1 : 0 }));
    }
    const w = new Float64Array(ids.size), g2 = new Float64Array(ids.size);
    let state = 7; const rnd = () => (state = (state * 48271) % 2147483647) / 2147483647;
    for (let pass = 0; pass < 4; pass++) {
      for (let i = set.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [set[i], set[j]] = [set[j], set[i]]; }
      for (const c of set) {
        let s = 0; for (const k of c.f) s += w[k];
        const e = c.y - 1 / (1 + Math.exp(-s));
        for (const k of c.f) { const g = e - 1e-4 * w[k]; g2[k] += g * g; w[k] += (0.1 * g) / Math.sqrt(g2[k] + 1e-8); }
      }
    }
    return habitOf(new Map([...ids].map(([s, i]) => [s, w[i]]).filter(([, v]) => v !== 0)));
  }
  return { candidates, learn, load: (s) => habitOf(new Map(s.weights)) };
}

const NOMINAL = new Set(["NOUN", "PROPN", "PRON"]);
/** handRule(beingsOf) — the TRIAL admission rule written by hand after reading the development misses (a thing coordinated with a participant, the
 *  nominal predicate, the whole of a verbless sentence), kept only to be compared with the learned one. → { wideBeings(sentences), widen(layer) } */
export function handRule(beingsOf) {
  function more(sentences, mentions) {
    const have = new Set(mentions.filter((m) => m.kind === "written").map((m) => `${m.order}.${m.id ?? m.row}`)), out = [];
    for (const s of sentences) {
      const by = new Map(s.rows.map((r) => [r.id, r])), kids = new Map(); for (const r of s.rows) (kids.get(r.head) ?? kids.set(r.head, []).get(r.head)).push(r);
      const takes = (r, n = 0) => have.has(`${s.order}.${r.id}`) || (base(r.deprel) === "conj" && by.has(r.head) && n < 20 && takes(by.get(r.head), n + 1));
      for (const r of s.rows) {
        if (!NOMINAL.has(r.upos) || have.has(`${s.order}.${r.id}`)) continue; const k = kids.get(r.id) ?? [];
        const coordinated = base(r.deprel) === "conj" && by.has(r.head) && takes(by.get(r.head));
        const predicate = k.some((c) => base(c.deprel) === "nsubj" || base(c.deprel) === "cop");
        const alone = base(r.deprel) === "root" && !s.rows.some((x) => x.upos === "VERB");
        if (coordinated || predicate || alone) out.push({ order: s.order, row: r.id, r });
      }
    }
    return out;
  }
  const wideBeings = (sentences) => { const out = beingsOf(sentences); for (const { order, row, r } of more(sentences, out.mentions)) { const F = featsOf(r.feats); out.mentions.push({ order, id: row, kind: "written", relation: r.deprel, person: F.Person ?? null, number: F.Number ?? null, gender: F.Gender ?? null, form: r.form }); } out.mentions.sort((a, b) => a.order - b.order || a.id - b.id); return out; };
  const widen = (L) => { const added = more(L.sentences, L.mentions).map(({ order, row, r }) => { const F = featsOf(r.feats); return { entry: `wide:${order}.${row}`, order, row: String(row), kind: "written", person: F.Person ?? "3", number: F.Number ?? null, gender: F.Gender ?? null, start: r.start, end: r.end }; }); return { sentences: L.sentences, mentions: L.mentions.concat(added).sort((a, b) => a.order - b.order || +a.row - +b.row) }; };
  return { wideBeings, widen };
}
