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

const FIRM = (process.env.PANINI_WORD_FIRM ?? "").split(",").filter(Boolean);
/** which of six sorts of pointing word this is, off its features: the same fact (nearest, say) weighs differently for "who" than for "he" */
const sortOf = (own) => { const has = (x) => own.includes(x), per = (n) => own.some((a) => a === `w.Person=${n}` || a === `w.Person[psor]=${n}`); return has("w.PronType=Rel") ? "relative" : has("w.Reflex=Yes") ? "self" : per(1) || per(2) ? "I/you" : has("w.PronType=Dem") ? "this/that" : per(3) ? "third" : "other"; };

/** linkWords(sentences, { paragraphs, table }) -> [{ s, k, possible: [{ to: { s, k }, belief }], nothing, to: { s, k } | null, being, belief }]
 *  sentences: arrays of rows { id, form, lemma, upos, feats, head, deprel }, in order. paragraphs: which paragraph each sentence is in, or null when the text shows none.
 *  LOW IS POSSIBILITY, HIGH IS PROBABILITY: `possible` is every candidate with its belief, for a higher layer to weigh; `to` is only what this layer would say if it were asked now, and what the words after it are read against.
 *  (Tried and dropped: averaging 16 readings with ties drawn by lot. More words tied right, 53.6 against 51.7, and more first mentions wrongly tied; worse on all decisions, paired z -2.4.) */
export function linkWords(sentences, { paragraphs = null, table = linkTable(), firm = FIRM, names = null, evidence = null } = {}) {
  return table ? readInOrder(wordsAndCandidates(sentences, paragraphs, table, names), table, firm, evidence) : [];
}

/** the words, their candidates, and the weight of every fact that needs no earlier tie */
function wordsAndCandidates(sentences, paragraphs, table, names) {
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
        list.push({ s, k, r, f, sort, C, none, rel: base(r.deprel), upto: told.length, apart: apartFrom(R, F, k).map((j) => ({ s, k: j, r: R[j] })), sex: sexOf(r, f) }); if (r.upos === "DET") told.push(mention());
      }
      if (["NOUN", "PROPN", "PRON"].includes(r.upos) && !INNER.includes(base(r.deprel))) { const m = mention(); if (names && r.upos === "PROPN") m.named = names(R.filter((q) => q === r || (q.head === r.id && INNER.includes(base(q.deprel)))).map((q) => q.form)); seen.push(m); told.push(m); }
    });
  });
  return { list, told };
}
// WHAT REASON RULES OUT, before belief is shared among the rest. Structure and agreement only; no word of any language is named.
/** doer against done-to of one verb: a third-person word that is not reflexive is someone else. Object against object is NOT ruled out: many languages say one twice ("li ha dit a Nano"). */
const partOf = (r) => ({ nsubj: "doer", obj: "done-to", iobj: "done-to" })[base(r.deprel)];
const apartFrom = (R, F, k) => { const r = R[k], f = F[k]; if (f.Person !== "3" || f.Reflex === "Yes" || f.Poss === "Yes" || !partOf(r)) return []; return R.flatMap((q, j) => (j !== k && q.head === r.head && partOf(q) && partOf(q) !== partOf(r) && ["NOUN", "PROPN", "PRON"].includes(q.upos) && F[j].Reflex !== "Yes" ? [j] : [])); };
/** the gender of whom a third-person word points at; a possessive's own Gender is often that of the thing had, so a DET says nothing without Gender[psor] */
const sexOf = (r, f) => { const v = f["Gender[psor]"] ?? (r.upos === "PRON" && f.Person === "3" ? f.Gender : undefined); return v === "Masc" || v === "Fem" ? v : null; };
const lemmaOf = (r) => String(r.lemma ?? r.form).toLowerCase();
const weigh = (table, sort, marks) => { let z = 0; for (const m of new Set(marks)) z += (table.one.get(m) ?? 0) + (table.one.get(`${sort}: ${m}`) ?? 0); return z; };

/** first word to last: what depends on the ties already made is weighed here */
function readInOrder({ list, told }, table, firm, evidence) {
  const sexed = new Map(); let seed = 11; const rnd = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const being = new Map(), book = new Map(), held = new Held(table.defs), out = []; let at = 0;
  const key = (c) => being.get(c.s + "." + c.k) ?? (c.r.upos === "PRON" || c.r.upos === "DET" ? c.s + "." + c.k : "=" + lemmaOf(c.r));
  for (const w of list) {
    while (at < w.upto) { const m = told[at++]; held.tell(m, key(m)); }
    const beings = w.C.map((x) => key(x.c)), extra = new Map(), sum = new Map(), z = w.C.map((x, j) => {
      const b = beings[j]; let e = extra.get(b); if (e === undefined) { const h = book.get(b), m = held.marks(w.f, b); m.push("told=" + step(h?.n ?? 0, [0, 1, 2, 3, 6])); if (h) m.push("last-told=" + step(w.s - h.s, [0, 1, 2, 3, 6]), "last-rel=" + h.rel); extra.set(b, (e = weigh(table, w.sort, m))); } return x.z + e; });
    if (w.sex) { const done = new Set(); w.C.forEach((x, j) => { if (x.c.named && !done.has(beings[j]) && !sexed.has(beings[j])) { done.add(beings[j]); const d = x.c.named.sex === w.sex ? x.c.named.agree : x.c.named.clash; beings.forEach((b, i) => { if (b === beings[j]) z[i] += d; }); } }); }   // a name's gender is evidence, never a ruling, and gives way to the text's own pronouns
    if (evidence) { const e = new Map(); beings.forEach((b, j) => { if (!e.has(b)) e.set(b, evidence(w.s, w.k, b, w.r)); z[j] += e.get(b); }); }   // what a higher or a nearer sense says of each being (word-smell.js), weighed and never ruling
    const over = new Map(); if (firm.includes("apart")) for (const c of w.apart) over.set(key(c), "apart");
    if (firm.includes("agree") && w.sex) for (const b of new Set(beings)) if (sexed.has(b) && sexed.get(b) !== w.sex) over.set(b, "agree");
    if (firm.includes("sham")) { const hit = [...over.keys()].filter((b) => beings.includes(b)).length, rest = [...new Set(beings)].filter((b) => !over.has(b)); over.clear(); for (let n = 0; n < hit && rest.length; n++) over.set(rest.splice(Math.floor(rnd() * rest.length), 1)[0], "sham"); }
    beings.forEach((b, j) => { if (over.has(b)) z[j] = -Infinity; });
    z.push(w.none); const top = Math.max(...z), raw = z.map((v) => Math.exp(v - top)), all = raw.reduce((a, b) => a + b, 0), p = raw.map((v) => v / all), nothing = p.pop(); p.forEach((v, j) => sum.set(beings[j], (sum.get(beings[j]) ?? 0) + v));
    let to = -1; if (p.length && nothing <= 0.5) { let most = -1; beings.forEach((b, j) => { if (!over.has(b) && sum.get(b) > most) { most = sum.get(b); to = j; } }); }   // tied unless "nothing" is likelier than all the beings together
    if (to >= 0) { const b = beings[to], h = book.get(b) ?? { n: 0 }; being.set(w.s + "." + w.k, b); h.n++; h.s = w.s; h.rel = w.rel; book.set(b, h); if (w.sex && !sexed.has(b)) sexed.set(b, w.sex); }
    out.push({ s: w.s, k: w.k, possible: w.C.map((x, j) => ({ to: { s: x.c.s, k: x.c.k }, belief: p[j] })), nothing, to: to >= 0 ? { s: w.C[to].c.s, k: w.C[to].c.k } : null, being: to >= 0 ? beings[to] : null, belief: to >= 0 ? sum.get(beings[to]) : nothing });
  }
  return out;
}

/** someonesOf(links, sentences) -> for each link, in order: { shares: [[being, share]], nobody }. THE CHAIN CARRIED THROUGH: a word that points at an earlier pointing word points, by its belief, at whomever that one points at.
 *  A being is keyed as in linkWords ("=" and the lemma of a noun or name). What a chain never brings to a noun or name is nobody's, and stays said. */
export function someonesOf(links, sentences) {
  const known = new Map(), out = []; for (const l of links) {
    const q = new Map(); let nobody = l.nothing; const add = (b, v) => q.set(b, (q.get(b) ?? 0) + v);
    for (const p of l.possible) { if (!(p.belief > 0)) continue; const r = sentences[p.to.s][p.to.k]; if (r.upos !== "PRON" && r.upos !== "DET") { add("=" + lemmaOf(r), p.belief); continue; } const k = known.get(p.to.s + "." + p.to.k); if (!k) { nobody += p.belief; continue; } for (const [b, v] of k.shares) add(b, v * p.belief); nobody += k.nobody * p.belief; }
    const x = { shares: [...q].sort((a, b) => b[1] - a[1]), nobody }; known.set(l.s + "." + l.k, x); out.push(x);
  } return out;
}

/** what a name says of gender, as evidence: words -> { sex, agree, clash } | null, the two weights being log odds from the measured reliability its source carries (gender-of-words.js) */
export const nameEvidence = (prior) => (words) => { const e = prior.explain(words), r = e.reliability; if (!e.gender || !r?.of) return null; const p = (r.right + 1) / (r.of + 2); return { sex: e.gender === "m" ? "Masc" : "Fem", agree: Math.log(2 * p), clash: Math.log(2 * (1 - p)) }; };

/** wordLinksOf(entry, text) -> { links: [{ word, at: [a, b], sentence, possible: [{ to: [a, b], word, ref, belief }], nothing, to, toWord, ref, belief, guess: true, someone: [{ id, word, at, ref, belief }], nobody, named }], someones }
 *  over the entry's own parse records (entry.eot). `ref` is the cast's being when the chain touches one of its mentions, else null: a being the cast does not hold is still pointed at by its place. */
export const sentencesOf = (entry, text) => {
  const S = [], where = [], order = []; for (const rec of entry.eot ?? []) {
    let last = Infinity, from = rec.offset ?? 0; const end = from + String(rec.surface?.text ?? "").length + 1;
    for (const l of rec.surface?.lines ?? []) {
      const c = l.split("\t"), id = Number(c[0]); if (c.length < 8 || !Number.isInteger(id)) continue; if (id <= last) { S.push([]); where.push([]); order.push(rec.order); } last = id;
      const i = text.indexOf(c[1], from), found = i >= 0 && i + c[1].length <= end; S.at(-1).push({ id, form: c[1], lemma: c[2], upos: c[3], feats: c[5], head: Number(c[6]), deprel: c[7], ...(c[9] === "Unmet=Yes" ? { unmet: true } : {}) }); where.at(-1).push(found ? [i, i + c[1].length] : null); if (found) from = i + c[1].length;
    }
  }
  // a blank line is where a text shows its paragraphs; a text without one shows none
  const breaks = []; let i = -1, shown = false; const rows = text.split("\n"); let pos = 0; for (const l of rows) { if (!l.trim()) breaks.push(pos); pos += l.length + 1; } shown = breaks.length > 0;
  const paragraphs = shown ? where.map((W) => { const a = W.find(Boolean)?.[0]; if (a != null) while (i + 1 < breaks.length && breaks[i + 1] <= a) i++; return i + 1; }) : null;
  return { S, where, order, paragraphs };
};
/** everyone and everything the text names, so that any of them can be asked about: { id, word, sort, at: [every place it is named], doer, doneTo, pointed, ref }, most pointed at first.
 *  pointed = the belief that lands on it from all the words that point. Same lemma, one being, as linkWords holds it (TYPED GAP: two girls of one text are one here). No line is drawn between a person and a thing. */
function everyone(S, where, key, shares, refAt) {
  const by = new Map(); S.forEach((R, s) => R.forEach((r, k) => { if ((r.upos !== "NOUN" && r.upos !== "PROPN") || INNER.includes(base(r.deprel)) || !where[s][k]) return; const b = "=" + lemmaOf(r), x = by.get(b) ?? by.set(b, { id: key(b), word: r.form, sort: r.upos, at: [], doer: 0, doneTo: 0, pointed: 0, ref: null }).get(b); x.at.push(where[s][k]); x.ref ??= refAt(where[s][k]); const part = partOf(r); if (part === "doer") x.doer++; else if (part) x.doneTo++; }));
  for (const q of shares) for (const [b, v] of q.shares) if (by.has(b)) by.get(b).pointed += v; return [...by.values()].map((x) => ({ ...x, pointed: +x.pointed.toFixed(3) })).sort((a, b) => b.pointed - a.pointed || a.at[0][0] - b.at[0][0]);
}
const OFF = { gap: "word_links_off", detail: "no table of link weights was read (PANINI_WORD_LINKS=off)", links: [], someones: [] };
export function wordLinksOf(entry, text, { table = linkTable(), ...opts } = {}) {
  if (!table) return OFF; const at = sentencesOf(entry, text); return placed(entry, at, linkWords(at.S, { paragraphs: at.paragraphs, table, ...opts }));
}
/** the same, with smell weighed in: smell = { embed, table } from word-smell.js smellDoor, or one like it */
export async function wordLinksSmelled(entry, text, smell, { table = linkTable(), ...opts } = {}) {
  if (!table) return OFF; const { linkWordsSmelled } = await import("./word-smell.js"), at = sentencesOf(entry, text); return placed(entry, at, await linkWordsSmelled(at.S, { ...opts, paragraphs: at.paragraphs, links: table, ...smell }));
}
function placed(entry, { S, where, order }, L) {
  const cast = (entry.cast ?? []).flatMap((c) => (c.mentionSpans ?? []).map(([a, b]) => [a, b, c.ref])).sort((x, y) => x[0] - y[0]), refAt = (p) => { if (!p) return null; let lo = 0, hi = cast.length; while (lo < hi) { const m = (lo + hi) >> 1; if (cast[m][0] < p[1]) lo = m + 1; else hi = m; } for (let q = lo - 1; q >= 0 && q > lo - 6; q--) if (cast[q][1] > p[0]) return cast[q][2]; return null; };
  // a being's id is the place of its first naming, which no cast has to hold
  const first = new Map(); S.forEach((R, s) => R.forEach((r, k) => { if ((r.upos === "NOUN" || r.upos === "PROPN") && where[s][k] && !first.has("=" + lemmaOf(r))) first.set("=" + lemmaOf(r), { at: where[s][k], word: r.form }); }));
  const id = (b) => { const f = first.get(b); return f ? "at:" + f.at[0] : null; }, Q = someonesOf(L, S), someones = everyone(S, where, id, Q, refAt), refOf = new Map(someones.map((x) => [x.id, x.ref])), one = (b) => ({ id: id(b), word: first.get(b).word, at: first.get(b).at, ref: refOf.get(id(b)) ?? null });
  const ref = new Map(), out = []; for (const [i, l] of L.entries()) {
    const at = where[l.s][l.k], place = (t) => where[t.s][t.k], own = (t) => refAt(place(t)) ?? ref.get(t.s + "." + t.k) ?? null, r = l.to ? own(l.to) : null; if (r) ref.set(l.s + "." + l.k, r); if (!at) continue;
    const possible = l.possible.map((x) => ({ to: place(x.to), word: S[x.to.s][x.to.k].form, ref: own(x.to), belief: +x.belief.toFixed(4) })).filter((x) => x.to && x.belief > 0).sort((a, b) => b.belief - a.belief);
    out.push({ word: S[l.s][l.k].form, at, sentence: order[l.s], possible, nothing: +l.nothing.toFixed(4), to: l.to ? place(l.to) : null, toWord: l.to ? S[l.to.s][l.to.k].form : null, ref: r, belief: +l.belief.toFixed(4), guess: true,
      // carried through every pointing word between: whom it comes down to, and how much never comes down to anyone. `named` is only the tie above followed back (DEV: the shares' own first choice was right more often, 31.8 against 29.3 in 100, z 1.5, short of the bar)
      someone: Q[i].shares.filter(([b, v]) => v >= 5e-5 && first.has(b)).map(([b, v]) => ({ ...one(b), belief: +v.toFixed(4) })), nobody: +Q[i].nobody.toFixed(4), named: l.being && first.has(l.being) ? one(l.being) : null });
  }
  return { links: out, someones };
}
