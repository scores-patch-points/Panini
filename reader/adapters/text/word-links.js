// word-links.js: WHOM A POINTING WORD POINTS AT (he, she, it, who, this, I, you, his), in any language that has a parse.
//
// Every pronoun and possessive is offered the last 40 nouns, names and pronouns before it, and "nothing". What the parse says of the word, of each candidate and of the two together is
// weighed (tables/word-links.json); belief is added up over all the mentions of one being, so a being named five times is one answer and not five rivals. No word of any language is
// listed here or in the table: only classes, features, relations, order and distance. Beings are built from this file's own earlier ties.
//
// DEFs. The table also carries DEFs, each found and tested on its own before it was given a weight: a value set for one being by a mention that meets a condition ("this one is
// singular"), or the figure of a sentence, paragraph or text. A value is untested, held up or doubted by what was read since, and is redefined as the DEF says.
//
// A GUESS, NEVER A SETTLED TIE. Each link carries its belief and the belief that the word points at nothing. Measured once on kept texts (CorefUD 1.3 train, every fifth text, 17 sets, 11 languages,
// 3389 words with an earlier mention), through the whole reader: 46.7% tied right and 25.1% wrong; the reader's older lists together 15.6% and 4.9%. All decisions 50.8 against 43.0. Belief is
// informative: ties believed at .9 or more were right 84% of the time, under .3 35%. Worse than silence on one set, French-ANCOR, whose I and you are each marked as a new person. Weak on "this/that" (16% right).
// TYPED GAPS: the 40 candidates and the steps distances are cut into are typed in, not measured; a pointing-forward word (about 1 in 100) and an unsaid doer are never linked.
import { readFileSync } from "node:fs";

const base = (d) => String(d ?? "").split(":")[0], step = (n, cuts) => { let i = 0; while (i < cuts.length && n >= cuts[i]) i++; return i === 0 ? "<" + cuts[0] : cuts[i - 1] + (i === cuts.length ? "+" : ""); };
const featsOf = (f) => (typeof f === "string" ? Object.fromEntries(f.split("|").filter((x) => x.includes("=")).map((x) => x.split("="))) : f ?? {});
const share = (a, b) => a.split(",").some((x) => b.split(",").includes(x)), REACH = 40, INNER = ["flat", "compound", "fixed", "expl", "goeswith"];

let table;
/** the learned table; env PANINI_WORD_LINKS names another file, or "off" for none (a typed gap: no word is linked) */
export function linkTable() {
  const f = process.env.PANINI_WORD_LINKS; if (f === "off") return null;
  return (table ??= prepare(JSON.parse(readFileSync(f || new URL("../../../tables/word-links.json", import.meta.url), "utf8"))));
}
const prepare = (t) => { const one = new Map(), none = new Map(); for (const [k, v] of t.weights) (k.endsWith(" + nothing") ? none.set(k.slice(0, -10), v) : one.set(k, v)); return { ...t, one, none }; };

/** what the parse says of one word: its class, its relation, what it hangs under, how deep, each feature */
function say(R, F, by, k, p) {
  const r = R[k], h = by.get(r.head), a = [`${p}.is=${r.upos}`, `${p}.rel=${base(r.deprel)}`, `${p}.under=${h == null ? "top" : R[h].upos}`, `${p}.hangs=${h == null ? "top" : base(R[h].deprel)}`, `${p}.depth=${step(line(R, by, k).length, [1, 2, 3, 5])}`];
  if (k === 0) a.push(p + ".opens"); for (const [q, v] of Object.entries(F[k])) for (const o of v.split(",")) a.push(`${p}.${q}=${o}`); return a;
}
const line = (R, by, k) => { const a = [k]; let x = by.get(R[k].head); while (x != null && a.length < 30) { a.push(x); x = by.get(R[x].head); } return a; };

/** the DEFs of the table, held over one text as it is read */
class Held {
  constructor(defs) { this.defs = defs; this.state = defs.map(() => ({ of: new Map(), frame: undefined, count: new Map(), figure: undefined, fresh: true })); }
  tell(m, being) {
    this.defs.forEach((d, i) => {
      if (!d.when.every((a) => m.says.has(a))) return; const st = this.state[i];
      if (d.kind === "BEING") {
        const v = d.slot === "rel" ? base(m.r.deprel) : d.slot === "is" ? m.r.upos : m.f[d.slot]; if (v === undefined) return; const h = st.of.get(being), neu = { v, ok: 0, no: 0 };
        if (!h) st.of.set(being, neu); else if (h.v === v) { h.ok++; h.no = 0; } else { h.no++; if (d.redefined === "always" || (d.redefined === "twice" && h.no >= 2)) st.of.set(being, neu); } return;
      }
      const frame = d.frame === "sentence" ? m.s : d.frame === "paragraph" ? m.par : 0; if (st.frame !== frame) { st.frame = frame; st.count = new Map(); st.fresh = true; }   // the old figure holds until the new frame names one
      if (d.pick === "last" || (d.pick === "first" && st.fresh)) { st.figure = being; st.fresh = false; }
      else if (d.pick === "most") { const n = (st.count.get(being) ?? 0) + 1; st.count.set(being, n); if (st.fresh || n >= (st.count.get(st.figure) ?? 0)) st.figure = being; st.fresh = false; }
    });
  }
  marks(f, being) {
    const out = []; this.defs.forEach((d, i) => {
      if (d.kind === "FIGURE") { if (this.state[i].figure === being) out.push(d.name); return; } const h = this.state[i].of.get(being); if (!h) return;
      if (d.slot === "rel" || d.slot === "is") out.push(`${d.name}=${h.v}`); else for (const a in f) if (a.split("[")[0] === d.slot.split("[")[0]) out.push(`${d.name} ${a} ${share(f[a], h.v) ? "agrees" : "clashes"}, ${h.no ? "doubted" : h.ok ? "held up" : "untested"}`);
    }); return out;
  }
}

/** which of six sorts of pointing word this is, off its features: the same fact (nearest, say) weighs differently for "who" than for "he" */
const sortOf = (own) => { const has = (x) => own.includes(x), per = (n) => own.some((a) => a === `w.Person=${n}` || a === `w.Person[psor]=${n}`); return has("w.PronType=Rel") ? "relative" : has("w.Reflex=Yes") ? "self" : per(1) || per(2) ? "I/you" : has("w.PronType=Dem") ? "this/that" : per(3) ? "third" : "other"; };

/** linkWords(sentences, { paragraphs, table }) -> [{ s, k, possible: [{ to: { s, k }, belief }], nothing, to: { s, k } | null, being, belief }]
 *  sentences: arrays of rows { id, form, lemma, upos, feats, head, deprel }, in order. paragraphs: which paragraph each sentence is in, or null when the text shows none.
 *  LOW IS POSSIBILITY, HIGH IS PROBABILITY: `possible` is every candidate with its belief, for a higher layer to weigh; `to` is only what this layer would say if it were asked now, and what the words after it are read against.
 *  (Tried and dropped: averaging 16 readings with ties drawn by lot. More words tied right, 53.6 against 51.7, and more first mentions wrongly tied; worse on all decisions, paired z -2.4.) */
export function linkWords(sentences, { paragraphs = null, table = linkTable() } = {}) {
  return table ? readInOrder(wordsAndCandidates(sentences, paragraphs, table), table) : [];
}

/** the words, their candidates, and the weight of every fact that needs no earlier tie */
function wordsAndCandidates(sentences, paragraphs, table) {
  const seen = [], told = [], list = [];
  sentences.forEach((R, s) => {
    const by = new Map(R.map((r, i) => [r.id, i])), F = R.map((r) => featsOf(r.feats)), par = paragraphs?.[s] ?? 0;
    R.forEach((r, k) => {
      const f = F[k], mention = () => ({ s, k, r, f, par, says: new Set(say(R, F, by, k, "c")) });
      if (r.upos === "PRON" || (r.upos === "DET" && (f.Poss === "Yes" || f.Person))) {
        const own = say(R, F, by, k, "w"), sort = sortOf(own), up = line(R, by, k), C = [], word = lemmaOf(r);
        for (let j = seen.length - 1, n = 0; j >= 0 && n < REACH; j--, n++) {
          const c = seen[j], m = [...c.says, "rank=" + step(n + 1, [1, 2, 3, 5, 9, 17]), "back=" + step(s - c.s, [0, 1, 2, 3, 6])];
          for (const x in f) for (const y in c.f) if (x.split("[")[0] === y.split("[")[0]) m.push(`${x}~${y} ${share(f[x], c.f[y]) ? "agree" : "clash"}`);
          if (lemmaOf(c.r) === word) m.push("same-word"); if (base(c.r.deprel) === base(r.deprel)) m.push("same-rel");
          if (c.s === s) { const cu = line(R, by, c.k), top = up.find((x) => cu.includes(x)); if (top != null) { const a = up.slice(0, up.indexOf(top)).map((x) => base(R[x].deprel)), d = cu.slice(0, cu.indexOf(top)).map((x) => base(R[x].deprel)); m.push(`ups=${step(a.length, [0, 1, 2, 3, 5])}`, `downs=${step(d.length, [0, 1, 2, 3, 5])}`); if (a.length + d.length <= 5) m.push(`path ${a.join("^")}/${d.reverse().join("v")}`); } }
          m.push(paragraphs ? (c.par === par ? "same-paragraph" : "other-paragraph") : "no-paragraphs"); C.push({ c, z: weigh(table, sort, m) });
        }
        let none = table.one.get("nothing") ?? 0; for (const m of new Set(own)) none += table.none.get(m) ?? 0;
        list.push({ s, k, f, sort, C, none, rel: base(r.deprel), upto: told.length }); if (r.upos === "DET") told.push(mention());
      }
      if (["NOUN", "PROPN", "PRON"].includes(r.upos) && !INNER.includes(base(r.deprel))) { const m = mention(); seen.push(m); told.push(m); }
    });
  });
  return { list, told };
}
const lemmaOf = (r) => String(r.lemma ?? r.form).toLowerCase();
const weigh = (table, sort, marks) => { let z = 0; for (const m of new Set(marks)) z += (table.one.get(m) ?? 0) + (table.one.get(`${sort}: ${m}`) ?? 0); return z; };

/** first word to last: what depends on the ties already made is weighed here */
function readInOrder({ list, told }, table) {
  const being = new Map(), book = new Map(), held = new Held(table.defs), out = []; let at = 0;
  const key = (c) => being.get(c.s + "." + c.k) ?? (c.r.upos === "PRON" || c.r.upos === "DET" ? c.s + "." + c.k : "=" + lemmaOf(c.r));
  for (const w of list) {
    while (at < w.upto) { const m = told[at++]; held.tell(m, key(m)); }
    const beings = w.C.map((x) => key(x.c)), extra = new Map(), sum = new Map(), z = w.C.map((x, j) => {
      const b = beings[j]; let e = extra.get(b); if (e === undefined) { const h = book.get(b), m = held.marks(w.f, b); m.push("told=" + step(h?.n ?? 0, [0, 1, 2, 3, 6])); if (h) m.push("last-told=" + step(w.s - h.s, [0, 1, 2, 3, 6]), "last-rel=" + h.rel); extra.set(b, (e = weigh(table, w.sort, m))); } return x.z + e; });
    z.push(w.none); const top = Math.max(...z), raw = z.map((v) => Math.exp(v - top)), all = raw.reduce((a, b) => a + b, 0), p = raw.map((v) => v / all), nothing = p.pop(); p.forEach((v, j) => sum.set(beings[j], (sum.get(beings[j]) ?? 0) + v));
    let to = -1; if (p.length && nothing <= 0.5) { let most = -1; beings.forEach((b, j) => { if (sum.get(b) > most) { most = sum.get(b); to = j; } }); }   // tied unless "nothing" is likelier than all the beings together
    if (to >= 0) { const b = beings[to], h = book.get(b) ?? { n: 0 }; being.set(w.s + "." + w.k, b); h.n++; h.s = w.s; h.rel = w.rel; book.set(b, h); }
    out.push({ s: w.s, k: w.k, possible: w.C.map((x, j) => ({ to: { s: x.c.s, k: x.c.k }, belief: p[j] })), nothing, to: to >= 0 ? { s: w.C[to].c.s, k: w.C[to].c.k } : null, being: to >= 0 ? beings[to] : null, belief: to >= 0 ? sum.get(beings[to]) : nothing });
  }
  return out;
}

/** wordLinksOf(entry, text) -> { links: [{ word, at: [a, b], sentence, possible: [{ to: [a, b], word, ref, belief }], nothing, to, toWord, ref, belief, guess: true }] }
 *  over the entry's own parse records (entry.eot). `ref` is the cast's being when the chain touches one of its mentions, else null: a being the cast does not hold is still pointed at by its place. */
export function wordLinksOf(entry, text, { table = linkTable() } = {}) {
  if (!table) return { gap: "word_links_off", detail: "no table of link weights was read (PANINI_WORD_LINKS=off)", links: [] };
  const S = [], where = [], order = []; for (const rec of entry.eot ?? []) {
    let last = Infinity, from = rec.offset ?? 0; const end = from + String(rec.surface?.text ?? "").length + 1;
    for (const l of rec.surface?.lines ?? []) {
      const c = l.split("\t"), id = Number(c[0]); if (c.length < 8 || !Number.isInteger(id)) continue; if (id <= last) { S.push([]); where.push([]); order.push(rec.order); } last = id;
      const i = text.indexOf(c[1], from), found = i >= 0 && i + c[1].length <= end; S.at(-1).push({ id, form: c[1], lemma: c[2], upos: c[3], feats: c[5], head: Number(c[6]), deprel: c[7] }); where.at(-1).push(found ? [i, i + c[1].length] : null); if (found) from = i + c[1].length;
    }
  }
  // a blank line is where a text shows its paragraphs; a text without one shows none
  const breaks = []; let i = -1, shown = false; const rows = text.split("\n"); let pos = 0; for (const l of rows) { if (!l.trim()) breaks.push(pos); pos += l.length + 1; } shown = breaks.length > 0;
  const paragraphs = shown ? where.map((W) => { const a = W.find(Boolean)?.[0]; if (a != null) while (i + 1 < breaks.length && breaks[i + 1] <= a) i++; return i + 1; }) : null;
  const cast = (entry.cast ?? []).flatMap((c) => (c.mentionSpans ?? []).map(([a, b]) => [a, b, c.ref])).sort((x, y) => x[0] - y[0]), refAt = (p) => { if (!p) return null; let lo = 0, hi = cast.length; while (lo < hi) { const m = (lo + hi) >> 1; if (cast[m][0] < p[1]) lo = m + 1; else hi = m; } for (let q = lo - 1; q >= 0 && q > lo - 6; q--) if (cast[q][1] > p[0]) return cast[q][2]; return null; };
  const ref = new Map(), out = []; for (const l of linkWords(S, { paragraphs, table })) {
    const at = where[l.s][l.k], place = (t) => where[t.s][t.k], own = (t) => refAt(place(t)) ?? ref.get(t.s + "." + t.k) ?? null, r = l.to ? own(l.to) : null; if (r) ref.set(l.s + "." + l.k, r); if (!at) continue;
    const possible = l.possible.map((x) => ({ to: place(x.to), word: S[x.to.s][x.to.k].form, ref: own(x.to), belief: +x.belief.toFixed(4) })).filter((x) => x.to && x.belief > 0).sort((a, b) => b.belief - a.belief);
    out.push({ word: S[l.s][l.k].form, at, sentence: order[l.s], possible, nothing: +l.nothing.toFixed(4), to: l.to ? place(l.to) : null, toWord: l.to ? S[l.to.s][l.to.k].form : null, ref: r, belief: +l.belief.toFixed(4), guess: true });
  }
  return { links: out };
}
