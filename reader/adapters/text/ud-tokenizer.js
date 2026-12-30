// ud-tokenizer.js — apply a UDTokenizer@1 prior: text -> tokens, for any language whose treebank taught one (scripts/train-ud-language.mjs).
//
// The prior carries DATA only, measured from the treebank: multiword splits (mwt: "du" -> ["de","le"]), abbreviations that keep their
// period, elision words that end in an apostrophe ("l'"), hyphen clitics ("-il"), whether letter-hyphen-letter forms are split, and —
// where the script writes no spaces — an averaged-perceptron character segmenter (B = a token boundary before this character). This is
// the code that reads it; it was first written in identity-udhr-emergence/run3/ud5.mjs (2026-10-24) and moved here, its home beside
// ud-parser.js, unchanged in behaviour. Sentences (2026-10-24): khora's one sentence cut (spans.js::splitSentences, the cut every
// reader shares), told which dotted tokens are words by the prior's own measured abbreviations — no second splitter.
import { entryOf } from "../../kernel/entry-of.js";
import { splitSentences } from "./spans.js";

const PUNCT = /^[\p{P}\p{S}]$/u;
const cap = (orig, s) => (orig[0] !== orig[0].toLowerCase() ? s[0].toUpperCase() + s.slice(1) : s);

export function tokenizeSpaced(text, T = null) {
  const out = []; const abbrev = new Set(T?.abbrev || []); const mwt = T?.mwt || {};
  const el = (T?.words || []).map((w) => w.toLowerCase().replace(/’/g, "'")).filter((w) => w.endsWith("'"));
  const hc = [...(T?.hyphenClitics || [])].sort((a, b) => b.length - a.length);
  const emit = (p) => { const lp = p.toLowerCase(); const ex = entryOf(mwt, lp); if (ex) { out.push(cap(p, ex[0]), ...ex.slice(1)); } else out.push(p); };
  for (const chunk of String(text ?? "").split(/\s+/).filter(Boolean)) {
    let c = chunk; const lead = [], trail = [];
    if (!abbrev.has(c.toLowerCase())) {
      while (c.length > 1 && PUNCT.test(c[0]) && !/^[$€£¥]\d/.test(c)) { lead.push(c[0]); c = c.slice(1); }
      while (c.length > 1 && PUNCT.test(c[c.length - 1]) && !abbrev.has(c.toLowerCase())) { trail.unshift(c[c.length - 1]); c = c.slice(0, -1); }
    }
    out.push(...lead);
    const lc = c.toLowerCase().replace(/’/g, "'"); let done = false;
    for (const h of hc) if (lc.length > h.length && lc.endsWith(h)) { emit(c.slice(0, -h.length)); out.push(c.slice(-h.length)); done = true; break; }
    if (!done) for (const w of el) if (lc.length > w.length && lc.startsWith(w)) { out.push(c.slice(0, w.length)); emit(c.slice(w.length)); done = true; break; }
    if (!done && T?.splitHyphens && /\p{L}-\p{L}/u.test(c)) { c.split(/(-)/).filter(Boolean).forEach((p) => out.push(p)); done = true; }
    if (!done) emit(c);
    out.push(...trail);
  }
  return out;
}

const ctype = (ch) => (ch === "_" ? "_" : /\p{Script=Hiragana}/u.test(ch) ? "h" : /[\p{Script=Katakana}ー]/u.test(ch) ? "H" : /\p{Script=Han}/u.test(ch) ? "k" : /\p{Script=Thai}/u.test(ch) ? "T" : /[0-9０-９]/.test(ch) ? "D" : /\p{L}/u.test(ch) ? "L" : "P");
/** The segmenter's features for character i — the same fourteen the builder trains on. */
export function segmentFeatures(ch, i) { const g = (j) => (j < 0 || j >= ch.length ? "_" : ch[j]), ty = (j) => ctype(g(j)); return ["b", "c0=" + g(i), "c-1=" + g(i - 1), "c1=" + g(i + 1), "c-2=" + g(i - 2), "c2=" + g(i + 2), "c-1c0=" + g(i - 1) + g(i), "c0c1=" + g(i) + g(i + 1), "c-2c-1=" + g(i - 2) + g(i - 1), "c-1c1=" + g(i - 1) + g(i + 1), "t0=" + ty(i), "t-1t0=" + ty(i - 1) + ty(i), "t0t1=" + ty(i) + ty(i + 1), "t-1t0t1=" + ty(i - 1) + ty(i) + ty(i + 1)]; }

export function tokenizeUnspaced(text, T) {
  const ch = [...String(text ?? "").replace(/\s+/g, "")]; if (!ch.length) return [];
  const w = T.segmenter.w; const B = T.segmenter.classes.indexOf("B"), I = T.segmenter.classes.indexOf("I"); const out = []; let cur = "";
  for (let i = 0; i < ch.length; i++) {
    let sI = 0, sB = 0; for (const k of segmentFeatures(ch, i)) { const v = w[k]; if (!v) continue; for (let j = 0; j < v.length; j += 2) { if (v[j] === I) sI += v[j + 1]; else if (v[j] === B) sB += v[j + 1]; } }
    if (sB > sI && cur) { out.push(cur); cur = ""; }
    cur += ch[i];
  }
  if (cur) out.push(cur); return out;
}

/** tokenize(text, prior) — by the prior's own kind: a segmenter means an unspaced script. No prior: whitespace and punctuation only. */
export function tokenize(text, T = null) { return T?.segmenter ? tokenizeUnspaced(text, T) : tokenizeSpaced(text, T); }

/** sentences(text, locale, prior) — khora's one sentence cut (spans.js), with the prior's measured abbreviations ("etc." keeps its
 *  period) as the tokens that end no sentence; a paragraph break always ends one. `locale` is kept for the callers that pass it. With
 *  no prior the splitter derives what it can from the text itself, as every reader's cut does. */
export function sentences(text, locale = "und", T = null) {
  const abbreviations = T?.abbrev?.length ? new Set(T.abbrev.flatMap((a) => { const t = String(a).replace(/\.$/, "").split(".").pop(); return t ? [t, t.charAt(0).toUpperCase() + t.slice(1), t.toUpperCase()] : []; })) : null;
  return splitSentences(String(text ?? ""), abbreviations ? { abbreviations } : {}).map((x) => x.text).filter(Boolean);
}

// ---- WHOLE-PIECE CUTTING (2026-12-25) --------------------------------------------------------------------------------------------------------------------------------------
// The cutters above judge one character at a time, or one space-free chunk at a time, and never ask whether what they cut off is a word. cutWhole picks the best cut of a text into
// WHOLE PIECES. One search for every way of writing: with spaces, without, with words that hold a space, with particles written onto their neighbour. What differs between languages is
// only the table (UDPieces@1, scripts/build-cut-pieces.mjs): every tree word of the fitting trees as written, with how often it was met and how often it stood joined to its neighbour
// on each side. Nothing here names a language or a script, and a cut never falls inside one written cluster (a Unicode grapheme cluster: a consonant with its vowel sign is one).
export const UD_PIECES_SCHEMA = "UDPieces@1";
const lowKey = (s) => s.toLowerCase();
let clusterer = null;
/** the written clusters of a string: [{ segment, index }] (Unicode grapheme clusters; no locale decides them) */
export function clustersOf(s) { clusterer ??= new Intl.Segmenter("und", { granularity: "grapheme" }); return [...clusterer.segment(s)]; }
const blank = (s) => s.trim() === "";

/** the slips of trees whose own text spaces its marks ("etti ."): there the mark never stands joined to the word before it, so a word met once or twice with one on it ("etti." 2, "etti" 247) is that text's slip, unless
 *  it was met so more often than without ("prof."). Whichever marks a table shows never joined are looked at, and none is named. Kept, a slip is the only way such a table knows to read a sentence's end in real writing,
 *  and the last word is lost to its mark (2026-12-29) */
export const slipsOf = (pieces) => { const marks = Object.keys(pieces).filter((k) => /^\p{P}$/u.test(k) && pieces[k][1] === 0) /* regex-ok: what Unicode calls a mark */; return !marks.length ? [] : Object.keys(pieces).filter((k) => marks.some((m) => { const w = k.slice(0, -m.length); return w.length > 1 && k.endsWith(m) && Object.hasOwn(pieces, w) && pieces[w][0] > pieces[k][0]; })); };
/** loadPieces(json) -> the table ready for cutWhole. Everything but the counts is worked out here from the counts, the same way every time:
 *    all       every piece met, plus the pieces met once (their number stands for the mass of pieces never met)
 *    unmet     a piece never met: that mass, spread by how the pieces are spelled (each piece once): each written cluster given the one before it (the first given the start, the end given the last).
 *              So a run of figures, or of letters of another writing, is weighed as the run it is, and is not cut into the shorter runs that happened to be met
 *    sides     the share of pieces met once that stood joined on the left, on the right: what a never-met piece is taken to do, and what a met piece's own shares are evened toward
 *    longest   the longest piece met, in clusters: no stretch longer than it is tried
 *    spaced    some piece holds a space (the trees write some words with one): only then may a piece cross a space
 *    opens     a written word the trees read as several words that do not spell it out, with the parts they gave it most often (kept only where it was so read more often than as one word)
 *    sites     THE PRESENT CUT AS A COUNTED WITNESS: how often the trees cut at a place of each kind (at a space; where the present cutter cuts with no space; inside a word of the present cut),
 *              counted on the language's dev trees: [log(share cut), log(share not cut)], add-one */
export function loadPieces(json) {
  if (!json || json.schema !== UD_PIECES_SCHEMA || !json.pieces) return null;
  const slips = new Set(slipsOf(json.pieces)), map = new Map(Object.entries(json.pieces).filter(([k]) => !slips.has(k))); let n = 0, once = 0, onceL = 0, onceR = 0, longest = 1, spaced = false; const cl = new Map(), pair = new Map(), first = new Map(), kinds = new Map(), START = "\u0002", END = "\u0003"; let clTotal = 0;
  const bump = (m, k) => m.set(k, (m.get(k) ?? 0) + 1), follow = (a, b) => { const k = a + b; if (!pair.has(k)) bump(kinds, a); bump(pair, k); bump(first, a); };
  // how pieces are spelled, each piece once however often it was met: every cluster, and every cluster after the one before it (the first after the start, the end after the last)
  for (const [form, [c, l, r]] of map) { n += c; const cs = clustersOf(form); if (cs.length > longest) longest = cs.length; if (!spaced && cs.some((x) => blank(x.segment))) spaced = true;
    if (c === 1) { once++; onceL += l; onceR += r; }
    let prev = START; for (const x of cs) { bump(cl, x.segment); clTotal++; follow(prev, x.segment); prev = x.segment; } follow(prev, END); bump(cl, END); clTotal++; }
  const all = n + Math.max(1, once), den = clTotal + cl.size + 1, one = (b) => ((cl.get(b) ?? 0) + 1) / den;   // one cluster by itself: add-one over the clusters seen, the end, and one never seen
  // a cluster after another: how often that pair was spelled, evened toward the cluster by itself by as many sightings as the first cluster has different followers (Witten and Bell's way; nothing typed)
  const after = (a, b) => { const t = kinds.get(a) ?? 1; return Math.log(((pair.get(a + b) ?? 0) + t * one(b)) / ((first.get(a) ?? 0) + t)); };
  return { map, slips, logAll: Math.log(all), unmet: Math.log(Math.max(1, once) / all), after, START, END, sideL: (onceL + 0.5) / (once + 1), sideR: (onceR + 0.5) / (once + 1), longest, spaced,
    scale: json.charRms > 0 && json.scale > 0 ? json.scale / json.charRms : 0, opens: new Map(Object.entries(json.opens ?? {})), sites: json.sites ? Object.fromEntries(["space", "present", "inside"].map((k) => { const [cut, n] = json.sites[k] ?? [0, 0], q = (cut + 1) / (n + 2); return [k, [Math.log(q), Math.log(1 - q)]]; })) : null };
}

/** cutWhole(text, base, P, { margins, open }) -> [{ form, start, end }]
 *    base      the present cutter's words for this text ({ form, start, end }; the parts of one written word share its span)
 *    P         loadPieces(table)
 *    margins   Map(offset -> the present character table's margin for a word boundary there), where the cutter's prior holds such a table
 *    open      (form, start, end) -> the words a piece left whole is read as (the prior's own multiword tokens, then the table's), or null
 *  Places are the boundaries of written clusters. Ways across: each word of the present cut; each stretch that is a counted piece; any other stretch inside one word of the present cut as a
 *  piece never met. So the present cut's words may be cut further by any piece, but joined only by a counted one. (Letting a never-met stretch join them was tried and read better on trees; it
 *  also joined a closing mark to the word before it wherever the trees' own text spaces its marks and real writing does not. Trees cannot see that, so it is not offered.) A piece scores log(met / all) + log(the share it stood on its left as it stands here) + the same on its right
 *  + scale x the margin for a boundary at its start. Where the table counts the present cut as a witness (sites), every place between two clusters adds what that witness is worth there:
 *  log(share cut) where the path cuts, log(share not cut) where it does not. The best-scoring path is taken; a tie goes to the present cut. */
export function cutWhole(text, base, P, { margins = null, open = null } = {}) {
  const cs = clustersOf(text), m = cs.length; if (!m || !base.length) return base;
  const pos = cs.map((x) => x.index); pos.push(text.length); const ws = cs.map((x) => blank(x.segment)), at = new Map(pos.map((p, k) => [p, k]));
  // the present cut as ways across: words sharing a span are one way; a word that starts or ends inside a cluster is no way
  const ways = new Map(), inWord = new Int32Array(m).fill(-1); let g = 0;
  for (let i = 0; i < base.length; i++) { const t = base[i]; if (i && base[i - 1].start === t.start && base[i - 1].end === t.end) { ways.get(at.get(t.start))?.words.push(t); continue; }
    const a = at.get(t.start), b = at.get(t.end); if (a == null || b == null || b <= a) continue; ways.set(a, { to: b, words: [t] }); g++; for (let k = a; k < b; k++) inWord[k] = g; }
  // what each place is worth cut and uncut, by its kind; uncut[] is summed from the left so a stretch's inner places cost one subtraction
  const S = P.sites, cutAt = new Float64Array(m + 1), uncut = new Float64Array(m + 2);
  if (S) { const edges = new Set(); for (const t of base) { edges.add(t.start); edges.add(t.end); }
    for (let i = 1; i < m; i++) { let c = 0, u = 0; if (ws[i]) { if (!ws[i - 1]) { c = S.space[0]; u = S.space[1]; } } else if (!ws[i - 1]) { const kind = edges.has(pos[i]) ? S.present : S.inside; c = kind[0]; u = kind[1]; } cutAt[i] = c; uncut[i + 1] = uncut[i] + u; } uncut[m + 1] = uncut[m]; }
  const low = cs.map((x) => lowKey(x.segment));   // a cluster is weighed as the pieces were counted: lower-cased
  const side = (c, j, share) => Math.log(j ? (c[1 + share.i] + share.v) / (c[0] + 1) : 1 - (c[1 + share.i] + share.v) / (c[0] + 1));
  const L = { i: 0, v: P.sideL }, R = { i: 1, v: P.sideR }, edge = (v) => Math.min(1 - 1e-9, Math.max(1e-9, v));
  const best = new Float64Array(m + 1).fill(-Infinity), from = new Int32Array(m + 1).fill(-1), how = new Array(m + 1).fill(null); best[0] = 0;
  const take = (k, j, s, w, strict) => { const v = best[k] + s; if (v > best[j] || (!strict && v === best[j])) { best[j] = v; from[j] = k; how[j] = w; } };
  for (let k = 0; k < m; k++) { if (best[k] === -Infinity) continue;
    if (ws[k]) { take(k, k + 1, cutAt[k], null, false); continue; }   // stepping over a space is cutting at it (counted once, at the first blank of a run)
    const joinedL = k > 0 && !ws[k - 1], mg = (P.scale && margins ? (margins.get(pos[k]) ?? 0) * P.scale : 0) + (joinedL ? cutAt[k] : 0), way = ways.get(k), inner = (j) => uncut[j] - uncut[k + 1];   // inner: the places strictly inside k..j, left uncut
    let unmetSum = 0, last = P.START, len = 0, sameWord = true, sameChunk = true, form = "", gap = false, wayDone = false;
    for (let j = k + 1; j <= m && len < P.longest; j++) {
      if (ws[j - 1]) { sameChunk = false; sameWord = false; gap = true; if (!P.spaced) break; continue; }   // a stretch never ends on a space; it crosses one only where the trees hold such pieces
      len++; form += (gap ? " " : "") + cs[j - 1].segment; gap = false; if (inWord[j - 1] !== inWord[k] || inWord[k] < 0) sameWord = false; if (sameChunk) { unmetSum += P.after(last, low[j - 1]); last = low[j - 1]; }
      const joinedR = j < m && !ws[j], c = P.map.get(lowKey(form)), isWay = !!way && way.to === j;
      let s;
      if (c) s = Math.log(c[0]) - P.logAll + side(c, joinedL, L) + side(c, joinedR, R);
      else if (isWay || sameWord) s = P.unmet + unmetSum + P.after(last, P.END) + Math.log(edge(joinedL ? P.sideL : 1 - P.sideL)) + Math.log(edge(joinedR ? P.sideR : 1 - P.sideR));
      else continue;
      if (isWay) wayDone = true;
      take(k, j, s + mg + inner(j), isWay ? way : { form }, !isWay);
    }
    // a word of the present cut longer than any piece met is still a way across
    if (way && !wayDone) { let u = P.unmet, prev = P.START; for (let j = k; j < way.to; j++) if (!ws[j]) { u += P.after(prev, low[j]); prev = low[j]; } u += P.after(prev, P.END); const joinedR = way.to < m && !ws[way.to];
      take(k, way.to, u + Math.log(edge(joinedL ? P.sideL : 1 - P.sideL)) + Math.log(edge(joinedR ? P.sideR : 1 - P.sideR)) + mg + inner(way.to), way, false); }
  }
  if (best[m] === -Infinity) return base;   // no path (a present word inside a cluster and nothing around it): the present cut stands
  const out = []; for (let j = m; j > 0; j = from[j]) { const k = from[j], w = how[j]; if (w === null) continue;
    if (w.words) out.push(w.words.length === 1 ? open?.(w.words[0].form, pos[k], pos[j]) ?? w.words : w.words); else out.push(open?.(w.form, pos[k], pos[j]) ?? [{ form: w.form, start: pos[k], end: pos[j] }]); }
  return out.reverse().flat();
}
