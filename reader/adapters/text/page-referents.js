// adapters/text/page-referents.js — ONE PAGE, READ ONCE INTO ITS REFERENTS: the reader's rows, then the fold (the-fold/pharos-fold.mjs foldReferents) for who is named and who each "he" and "she" is.
// It decides nothing of its own about language. It gives eot-clauses.js the two things it takes: the page's sentences with their rows, and refOf(row) -> the being that word is, or null.
//   readPage(text, { rowsOf, split }) -> { text, items: [{ sentence, rows, offset }], beings, body, refAt }
//   itemsFor(page, asked)             -> the items with refOf set, the asked being (all the refs in `asked`) under one id
//   askedOn(page, words)              -> the refs of the being on this page that goes by the asked name, or []
import { foldToken } from "./name-spans.js";
import { foldReferents } from "../../the-fold/pharos-fold.mjs";
import { splitSentences } from "./spans.js";
import { withSharedSubjects } from "./shared-subject.js";

const isDigit = (c) => c >= "0" && c <= "9";
/** What the page's formatting put in the line and its writer did not (emphasis, escapes, footnote numbers), blanked and not removed: every address stays the page's own. */
export function blanked(text) {
  const c = [...String(text).split("")];
  for (let i = 0; i < c.length; i++) {
    if (c[i] === "*" || c[i] === "\\" || c[i] === "_" || c[i] === "#" || c[i] === "|") c[i] = " ";
    else if (c[i] === "[") { const e = c.indexOf("]", i); if (e > 0 && e - i <= 5) for (let k = i; k <= e; k++) c[k] = " "; }
    else if (c[i] === "." && i > 1 && c[i - 1] !== c[i - 1].toUpperCase() && isDigit(c[i + 1] ?? "")) { let j = i + 1; while (isDigit(c[j] ?? "")) j++; if (j - i <= 4 && (j === c.length || c[j] === " " || c[j] === "\n")) for (let k = i + 1; k < j; k++) c[k] = " "; }
  }
  return c.join("");
}
const inside = (short, long) => { if (short.length >= long.length) return false; for (let i = 0; i + short.length <= long.length; i++) if (short.every((w, k) => w === long[i + k])) return true; return false; };
const same = (a, b) => a.length === b.length && a.every((w, i) => w === b[i]);
const folded = (n) => n.map(foldToken);

/** A SHORT NAME THAT FITS SEVERAL BEINGS ("Joyce" on a page with James, Nora and Lucia Joyce) is held open by the fold. A page uses the bare name for the one it is about: the being named most often by a longer name, and only
 *  if no other is named as often. A tie stays open. */
export function settleOpenNames(B) {
  const own = new Map(B.beings.map((b) => [b.ref, b])), to = new Map(), F = new Map(B.beings.map((b) => [b, b.names.map(folded)])), byWord = new Map();
  for (const b of B.beings) for (const w of new Set(F.get(b).flat())) (byWord.get(w) ?? byWord.set(w, []).get(w)).push(b);
  for (const b of B.beings) {
    const mine = F.get(b), holders = (byWord.get(mine[0]?.[0]) ?? []).filter((x) => x !== b && mine.every((n) => F.get(x).some((m) => inside(n, m)))).sort((x, y) => y.spans.length - x.spans.length);
    if (holders.length > 1 && holders[0].spans.length > holders[1].spans.length) to.set(b.ref, holders[0].ref);
  }
  const root = (r) => { const seen = new Set(); while (to.has(r) && !seen.has(r)) { seen.add(r); r = to.get(r); } return r; };
  if (!to.size) return B;
  const beings = B.beings.filter((b) => !to.has(b.ref)).map((b) => ({ ...b, names: [...b.names], spans: [...b.spans] })), at = new Map(beings.map((b) => [b.ref, b]));
  for (const r of to.keys()) { const t = at.get(root(r)); if (t) { t.names.push(...own.get(r).names); t.spans.push(...own.get(r).spans); } }
  for (const b of beings) b.spans.sort((x, y) => x[0] - y[0]);
  return { ...B, beings, mentions: B.mentions.map((m) => (to.has(m.being) ? { ...m, being: root(m.being) } : m)), counts: { ...B.counts, settled: to.size } };
}

/** TWO NAMES THE PAGE ITSELF SAYS ARE ONE: "Ada Lovelace was born Augusta Ada Byron", "Albert Chinualumogu Achebe, known as Chinua Achebe". Read from the tree: a name that is the apposition of another, or that stands under a
 *  naming participle (no case mark, or "as") whose participant is the other. The tree only nominates; the two are joined when they share a word, or the verb is "born", which names the same being by what it says. */
export function joinDeclaredNames(B, items) {
  const at = new Map(); for (const m of B.mentions) for (let i = m.at; i < m.end; i++) at.set(i, m.being);
  const by = new Map(B.beings.map((b) => [b.ref, b])), to = new Map(), root = (r) => { while (to.has(r)) r = to.get(r); return r; };
  const shares = (a, b) => a.names.some((n) => b.names.some((m) => folded(n).some((w) => w.length > 2 && folded(m).includes(w))));
  const link = (x, y, sure) => { const a = by.get(root(x)), b = by.get(root(y)); if (!a || !b || a === b || !(sure || shares(a, b))) return; const [keep, go] = a.spans.length >= b.spans.length ? [a, b] : [b, a]; to.set(go.ref, keep.ref); keep.declared = [...(keep.declared ?? keep.names), ...(go.declared ?? go.names)]; keep.names = [...keep.names, ...go.names]; keep.spans = [...keep.spans, ...go.spans].sort((p, q) => p[0] - q[0]); };
  for (const b of B.beings) by.set(b.ref, { ...b });
  for (const it of items) { const rows = withSharedSubjects(it.rows), ref = (r) => (r.upos === "PROPN" ? at.get(it.offset + r.start) ?? null : null), multi = (r) => r.upos === "PROPN" && rows.some((k) => k.head === r.id && k.upos === "PROPN" && (k.deprel === "compound" || k.deprel.startsWith("flat")));
    for (const r of rows) { if (r.upos !== "PROPN" || !ref(r) || !multi(r) || r.shared) continue; const h = rows.find((x) => x.id === r.head); if (!h) continue;
      if (r.deprel === "appos" && ref(h)) { link(ref(h), ref(r), false); continue; }
      if (h.upos !== "VERB" || r.deprel === "nsubj:pass") continue; const mark = rows.find((x) => x.head === r.id && x.deprel === "case"); if (mark && mark.lemma !== "as") continue;
      const who = rows.find((x) => x.head === h.id && x.deprel === "nsubj:pass" && x.id !== r.id); if (who && ref(who)) link(ref(who), ref(r), h.lemma === "bear" && !mark); } }
  if (!to.size) return B;
  return { ...B, beings: B.beings.filter((b) => !to.has(b.ref)).map((b) => by.get(b.ref)), mentions: B.mentions.map((m) => (to.has(m.being) ? { ...m, being: root(m.being) } : m)), counts: { ...B.counts, declared: to.size } };
}

/** WHERE ON THE PAGE TO LOOK: the lines that hold a word of the asked name, two lines either side (what "she" there can reach), and the page's first three. It chooses what is READ, never what is true: who a line is about is still
 *  settled by the reading. A page is read whole when `names` is absent. -> [[from, to]] */
export function linesNear(text, names) {
  const w = names.map(foldToken).filter((x) => x.length > 2), L = String(text).split("\n"), hit = L.map((l) => { const f = foldToken(l); return w.some((x) => f.includes(x)); }), out = []; let at = 0;
  L.forEach((l, i) => { if (i < 3 || hit[i] || hit[i - 1] || hit[i - 2] || hit[i + 1] || hit[i + 2]) { const last = out.at(-1); if (last && last[1] === at) last[1] = at + l.length + 1; else out.push([at, at + l.length + 1]); } at += l.length + 1; });
  return out;
}

/** the page's sentences and their rows, addressed in the page. Pure given rowsOf; this is the slow part and may be kept. */
export function rowsOfPage(text, rowsOf) {
  const t = blanked(text), items = []; let from = 0;
  for (const line of t.split("\n")) {
    if (line.trim().length >= 8) for (const s of splitSentences(line)) {
      if (s.text.length < 8 || s.text.length > 600) continue;
      const rows = rowsOf(s.text); if (rows?.length) items.push({ sentence: s.text, offset: from + s.offset, rows });
    }
    from += line.length + 1;
  }
  return { text: t, items };
}
export function readPage(text, { rowsOf, items = null } = {}) {
  const r = items ? { text: blanked(text), items } : rowsOfPage(text, rowsOf); if (!r.items.length) return { ...r, beings: [], refAt: new Map() };
  const rows = r.items.flatMap((it, s) => it.rows.map((w) => ({ ...w, s, at: it.offset + w.start, end: it.offset + w.end }))); let beings = [];
  const f = foldReferents({ text: r.text, rows, cuts: r.items.map((it) => [it.offset, it.offset + it.sentence.length]), names: { names: "whole", language: "en" }, settle: (B) => { const S = settleOpenNames(joinDeclaredNames(B, r.items)); beings = S.beings; return S; } });
  const starts = new Map(rows.map((w) => [w.at, w])), refAt = new Map();
  for (const x of f.body?.referents ?? []) {
    for (const [a, b] of x.spans) for (let i = a; i < b; i++) if (starts.has(i)) refAt.set(i, x.ref);
    for (const [a] of x.pronouns) refAt.set(a, x.ref);
  }
  return { ...r, beings, body: f.body ?? null, gap: f.gap ?? null, refAt };
}

/** who on this page goes by the asked name: the being with that very name; else those whose longer names hold a whole name, or the one most named that holds a single word; else the beings whose shorter names are parts of it, when nothing here has the whole */
export function askedOn(page, words, also = null) {
  if (also) return page.beings.filter((b) => b.names.some((n) => also.some((m) => same(folded(n), m)))).map((b) => b.ref);
  const q = folded(words), has = (p) => page.beings.filter((b) => b.names.some((n) => p(folded(n)))).sort((a, b) => b.spans.length - a.spans.length);
  const whole = has((n) => same(n, q)); if (whole.length) return [whole[0].ref];
  const longer = has((n) => inside(q, n)); if (longer.length) return q.length > 1 ? longer.map((b) => b.ref) : longer.length === 1 || longer[0].spans.length > longer[1].spans.length ? [longer[0].ref] : [];
  return has((n) => inside(n, q)).map((b) => b.ref);
}
/** the whole names (two words or more) a page DECLARED to be the asked one's: never a name joined only because it is longer or shorter */
export const namedAlso = (page, asked) => page.beings.filter((b) => asked.includes(b.ref)).flatMap((b) => b.declared ?? []).map(folded).filter((n) => n.length > 1);
export const ASKED = "ref:asked";
export function itemsFor(page, asked) {
  const set = new Set(asked);
  return page.items.map((it) => ({ ...it, rows: withSharedSubjects(it.rows), refOf: (row) => { const r = page.refAt.get(it.offset + row.start) ?? null; return r && set.has(r) ? ASKED : r; } }));
}
