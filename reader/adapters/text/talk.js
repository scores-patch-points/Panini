// talk.js: WHICH WORDS ARE SAID ALOUD, in any language's own dress. The codec half of voices.js: it knows how talk is written and decides nothing about who.
//
// Read off the parse's rows, word by word: a quotation mark (Unicode's own class, so no table per language) opens talk and the next closes it; the same mark opening a new paragraph carries the same talk on;
// a dash opening a sentence opens talk, and later dashes in it turn telling on and off; where single marks are the text's own habit, one standing as its own word opens talk, and a lone mark closes it unless the parser hangs it as a possessive.
// Where a dash opens talk and nothing closes it ("- Yes, says Per."), the clauses are weighed by what the grammar says of each (`lesson`, learned; no verb is listed) and the telling one is taken out.
// WHY BESIDE quote-frames.js AND speakers.js: those give character spans for the frames and leave out, on purpose, single marks and unclosed dash talk; speakers.js finds I and you by English words. Nothing here changes them.
// TYPED GAPS: talk with no mark at all (Hebrew, Ancient Greek, Old Church Slavonic) is read as telling; talk inside talk keeps the outer voice; twelve sentences is the longest an unclosed mark holds, typed in.
const base = (d) => String(d ?? "").split(":")[0], MARK = /^(?:[\p{Quotation_Mark}--['’]]+|``|'')$/v, DASH = /^\p{Pd}+$/u, SINGLE = ["‘", "‚", "‛"], LONGEST = 12; // regex-ok: Unicode's own classes of marks, not words
const HEADS = new Set(["root", "ccomp", "parataxis"]), person = (r) => String(r?.feats ?? "").split("|").find((x) => x.startsWith("Person="))?.slice(7, 8) ?? null, cut = (x, c) => { let i = 0; while (i < c.length && x >= c[i]) i++; return String(i); };
const lemma = (r) => String(r.lemma ?? r.form).toLowerCase();

/** the clauses of a sentence, each with what the grammar says of it. verbs: Map(verb -> [times met, times met outside talk]) for this language, or none */
export function clausesOf(R, verbs = null) {
  const at = new Map(R.map((r, i) => [r.id, i])), G = new Map();
  const own = R.map((r, i) => { let k = i, n = 0; while (k != null && n++ < 60) { if (R[k].head === 0 || HEADS.has(base(R[k].deprel))) return k; k = at.get(R[k].head); } return i; });
  R.forEach((r, i) => { if (r.upos !== "PUNCT") G.set(own[i], [...(G.get(own[i]) ?? []), i]); });
  const L = [...G].map(([h, w]) => ({ h, w })).sort((x, y) => x.w[0] - y.w[0]), n = L.reduce((a, c) => a + c.w.length, 0), youOrI = (k) => ["1", "2"].includes(person(R[k]));
  return L.map((c, i) => {
    const h = R[c.h], kids = R.filter((r) => r.head === h.id), d = kids.find((r) => base(r.deprel) === "nsubj"), hung = L.filter((o) => o !== c && own[at.get(R[o.h].head)] === c.h), rest = L.filter((o) => o !== c).flatMap((o) => o.w), v = verbs?.get(lemma(h));
    return { h: c.h, w: c.w, m: ["rel=" + (h.head === 0 ? "root" : base(h.deprel)), "is=" + h.upos, d ? (at.get(d.id) > c.h ? "doer after" : "doer before") : "no doer said", kids.some((r) => base(r.deprel) === "obj") ? "has a done-to" : "no done-to",
      "person=" + ((person(d) ?? (d ? "3" : person(h))) ?? "?"), i === 0 ? "first" : i === L.length - 1 ? "last" : "middle", L.length === 1 ? "alone" : "one of some", "share=" + cut(c.w.length / n, [0.15, 0.3, 0.5, 0.75]), "words=" + cut(c.w.length, [2, 3, 5, 9]),
      hung.some((o) => base(R[o.h].deprel) === "ccomp") ? "carries a clause" : hung.length ? "has one beside it" : "carries none", hung.some((o) => o.w[0] < c.h) ? "what it carries comes first" : "nothing carried before",
      rest.some(youOrI) ? "I or you elsewhere" : "no I or you elsewhere", c.w.some(youOrI) ? "I or you in it" : "no I or you in it", "verb outside=" + (v == null || v[0] < 2 ? "?" : cut(v[1] / v[0], [0.2, 0.5, 0.8]))] };
  });
}
/** the words of a dash sentence likelier telling than talk; never all of it */
function tellingIn(R, { lesson, verbs }) {
  const out = new Set(), C = clausesOf(R, verbs); if (C.length < 2) return out;
  for (const { m, w } of C) { const q = [...m].sort(); let z = lesson.c; q.forEach((a, i) => { z += lesson.w[a] ?? 0; for (const d of q.slice(i + 1)) z += lesson.w[a + " & " + d] ?? 0; }); if (z > 0) for (const k of w) out.add(k); }
  return out.size < R.filter((r) => r.upos !== "PUNCT").length ? out : new Set();
}

/** talkOf(sentences, { paragraphs, clauses: { lesson, verbs } }) -> per sentence, per word: the number of the voice it is said in, 0 for the telling */
export function talkOf(S, { paragraphs = null, clauses = null } = {}) {
  // the convention is the edition's: single marks are talk only where they outnumber the others; elsewhere they stand round titles and terms
  const all = S.flat().map((r) => r.form).filter((f) => MARK.test(f)), single = all.filter((f) => SINGLE.includes(f)).length > all.filter((f) => !SINGLE.includes(f)).length / 2;
  const isMark = (f, r, by) => (!single ? MARK.test(f) && !SINGLE.includes(f) : by === "‘" ? ["’", "'"].includes(f) && base(r.deprel) !== "case" : by === "‚" ? f === "‘" : MARK.test(f) && !(by && SINGLE.includes(f)));
  let id = 0, open = 0, by = null, since = 0;
  return S.map((R, s) => {
    const row = [], fresh = paragraphs && s > 0 && paragraphs[s] !== paragraphs[s - 1]; if (open && (fresh ? !(R[0] && MARK.test(R[0].form)) : s - since > LONGEST)) open = 0;
    let dash = false, dashed = false;
    R.forEach((r, k) => {
      const f = r.form;
      if (isMark(f, r, open && !dash ? by : null)) {
        if (open && !dash) { if (k === 0 && fresh && f === by) { row.push(open); return; } open = 0; } else { dash = false; open = ++id; by = f; since = s; }
        row.push(0); return;
      }
      if (DASH.test(f) && (!open || dash) && (k === 0 || dash || dashed)) { dashed = true; dash = !dash; open = dash ? (k === 0 ? ++id : id) : 0; since = s; row.push(0); return; }
      row.push(open);
    });
    if (clauses && dash && R.length > 2) for (const k of tellingIn(R, clauses)) row[k] = 0;
    if (dash) open = 0; return row;
  });
}
/** the voices in order: [{ id, from: [s, k], to: [s, k] }] */
export function voicesIn(T) { const m = new Map(); T.forEach((row, s) => row.forEach((v, k) => { if (!v) return; const x = m.get(v); if (x) x.to = [s, k]; else m.set(v, { id: v, from: [s, k], to: [s, k] }); })); return [...m.values()]; }
