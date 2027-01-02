// word-fit.mjs: WHAT WAS MEANT BY A WORD, KNOWN OR NOT, FROM WHERE IT STANDS (owner, 2027-01-01: slang and typos are taken "as a theory of what the intent was"; 2026-12-24: "I remember each of what I thought it was").
// organs/pieces.js weighs a word the reader never met, alone. Of 216 typing slips in the English trees 128 were never asked about, because what was typed is itself a word somewhere ("form" for from, "your" for you're), and none was asked
// what stands beside it. Here every word is weighed: how likely such a slip is (kinds of slip, counted from trees whose givers say what was meant), times how well each word sits between its neighbours (runs of up to three words,
// counted from those trees and from open books), times what the dictionary's holding of the typed word says (not listed: 33 times as often a slip; counted too). Beside every guess stands the rival that it was meant as typed.
// It decides nothing: organs/second-reading.js reads what is believed past SURE and keeps the rest. Nothing about any language is typed in; a language with no table (word-fit-<stem>) is left to pieces.js.
// DECLARED (typed in, not measured): at most two slips a word, one in a word under four letters; a word of the trees counts for 20 of the books; runs met once in the books were not kept, so a run's followers count twice; 8 guesses are kept.
// The table (scripts/build-word-fit.mjs): gzip of [4 bytes: length of the head][head, JSON][numbers, 7 bits a byte]. Measured: experiments/meant/README.md.
import { gunzipSync, gzipSync } from "node:zlib";
const TOP = 8, lg = Math.log2;
export const plain = (w) => String(w).normalize("NFC").replaceAll("’", "'").toLowerCase();

/** slips(meant, said, max) -> the fewest kinds of slip that turn one into the other, or null where more than `max` are needed. A letter held down is one slip however long it was held */
export function slips(t, w, max = 2) {
  const memo = new Map();
  const go = (i, j, k) => {
    if (i === t.length && j === w.length) return []; const key = i * 4096 + j * 8 + k; if (memo.has(key)) return memo.get(key); let best = null;
    const way = (kind, a, b) => { const r = go(a, b, k + 1); if (r && (!best || r.length + 1 < best.length)) best = [kind, ...r]; };
    if (i < t.length && j < w.length && t[i] === w[j]) best = go(i + 1, j + 1, k);
    if (k < max) {
      if (i + 1 < t.length && j + 1 < w.length && t[i] === w[j + 1] && t[i + 1] === w[j]) way("swap", i + 2, j + 2);
      if (j < w.length) { if (j > 0 && w[j] === w[j - 1]) { let e = j + 1; while (e < w.length && w[e] === w[j]) e += 1; way("stretch", i, j + 1); if (e > j + 1) way("stretch", i, e); } else way(w[j] === "'" ? "mark in" : i === 0 ? "add first" : "add", i, j + 1); }
      if (i < t.length) way(t[i] === "'" ? "mark out" : i > 0 && t[i] === t[i - 1] ? "undouble" : i === 0 ? "drop first" : "drop", i + 1, j);
      if (i < t.length && j < w.length) way(i === 0 ? "other first" : "other", i + 1, j + 1);
    }
    memo.set(key, best); return best;
  };
  return go(0, 0, 0);
}

/** how the dictionary holds a word: { own, of } (an entry of its own; the words it is listed as a form of) or null where it is not listed. `lemma`: what the reader took it for a form of: an inflection is no respelling */
export const standing = (held, lemma = null) => (!held ? "unlisted" : held.own ? "own" : !held.of?.length ? "other" : held.of.includes(plain(lemma ?? "")) ? "inflected" : "respelt");
export const STANDINGS = Object.freeze(["unlisted", "own", "inflected", "respelt", "other"]);

// ── the table ──────────────────────────────────────────────────────────────
/** packFit({ words: [[word, n, followers, last]], runs: per word [[next word's place, n, followers, [[place, n]]]], head }) -> bytes */
export function packFit({ words, runs, head }) {
  const out = []; const put = (n) => { while (n > 127) { out.push((n & 127) | 128); n = Math.floor(n / 128); } out.push(n); };
  for (const [, n, f] of words) { put(n); put(f); }
  for (const r of runs) { put(r.length); let was = 0; for (const [b, n, f, next] of r) { put(b - was); was = b; put(n); put(next.length); if (next.length) { put(f); let w2 = 0; for (const [c, m] of next) { put(c - w2); w2 = c; put(m); } } } }
  const h = Buffer.from(JSON.stringify({ schema: "WordFit@1", ...head, words: words.map((w) => w[0]).join("\n"), near: words.map((w) => w[3]).join("") /* 2: the trees met it, and say it was meant; 1: met often enough in the books to be guessed; 0: neither */ })), l = Buffer.alloc(4); l.writeUInt32LE(h.length); return gzipSync(Buffer.concat([l, h, Buffer.from(out)]), { level: 9 });
}
/** openFit(bytes) -> { head, met(word), meant(tokens, i, { held, lemma }) } — meant: [{ form, belief }], the most believed first, `form: null` standing for "as typed"; the beliefs add to 1. held(word) -> how the dictionary holds it (standing), or null. */
export function openFit(bytes) {
  const buf = gunzipSync(bytes), hl = buf.readUInt32LE(0), head = JSON.parse(buf.toString("utf8", 4, 4 + hl)); if (head.schema !== "WordFit@1") throw new Error("word-fit: refused: not a table of this kind (scripts/build-word-fit.mjs makes one)");
  let at = 4 + hl; const get = () => { let n = 0, m = 1, b; do { b = buf[at++]; n += (b & 127) * m; m *= 128; } while (b & 128); return n; };
  const words = head.words.split("\n"), V = words.length, id = new Map(words.map((w, i) => [w, i])), U = new Float64Array(V), F2 = new Float64Array(V), S2 = new Float64Array(V); for (let i = 0; i < V; i += 1) { U[i] = get(); F2[i] = get(); }
  const o2 = new Uint32Array(V + 1), B = new Uint32Array(head.pairs), N2 = new Uint32Array(head.pairs), o3 = new Uint32Array(head.pairs + 1), F3 = new Uint32Array(head.pairs), S3 = new Float64Array(head.pairs), C = new Uint32Array(head.triples), N3 = new Uint32Array(head.triples); let p = 0, q = 0;
  for (let a = 0; a < V; a += 1) { o2[a] = p; const n = get(); let was = 0; for (let k = 0; k < n; k += 1) { was += get(); B[p] = was; N2[p] = get(); S2[a] += N2[p]; o3[p] = q; const m = get(); if (m) { F3[p] = get(); let w2 = 0; for (let j = 0; j < m; j += 1) { w2 += get(); C[q] = w2; N3[q] = get(); S3[p] += N3[q]; q += 1; } } p += 1; } }
  o2[V] = p; o3[p] = q; const find = (A, lo, hi, x) => { hi -= 1; while (lo <= hi) { const m = (lo + hi) >> 1; if (A[m] === x) return m; if (A[m] < x) lo = m + 1; else hi = m - 1; } return -1; };
  const byLength = new Map(); words.forEach((w, i) => { if (head.near[i] !== "0") (byLength.get(w.length) ?? byLength.set(w.length, []).get(w.length)).push(w); });
  // letters: how likely a spelling is for a word nobody has met
  const l3 = new Map(), l2 = new Map(); for (const list of byLength.values()) for (const w of list) { const x = `^^${w}$`; for (let i = 2; i < x.length; i += 1) { const a = x.slice(i - 2, i); l2.set(a, (l2.get(a) ?? 0) + 1); l3.set(a + x[i], (l3.get(a + x[i]) ?? 0) + 1); } }
  const spelt = (w) => { const x = `^^${w}$`; let s = 0; for (let i = 2; i < x.length; i += 1) s += lg(((l3.get(x.slice(i - 2, i + 1)) ?? 0) + .3) / ((l2.get(x.slice(i - 2, i)) ?? 0) + 9)); return s; };
  const halves = (x) => { const end = (head.ends ?? []).find((t) => x.endsWith(t) && x.length > t.length); return end ? [x.slice(0, -end.length), end] : null; };
  const often = (w) => { const h = halves(w); if (h) { const a = id.get(h[0]), b = id.get(h[1]), k = a === undefined || b === undefined ? -1 : find(B, o2[a], o2[a + 1], b); if (k >= 0) return N2[k]; } const i = id.get(w); return i === undefined ? 0 : U[i]; }, { n: N, fresh, rate: eps, kinds, stop = "" } = head /* stop: what most often ends a sentence in the trees; it stands for what is beyond the sentence */, all = Object.values(kinds).reduce((a, b) => a + b, 0), kind = (k) => lg(((Object.hasOwn(kinds, k) ? kinds[k] : 0) + .5) / (all + 7)), pairs = new Map(Object.entries(head.said).map(([w, l]) => [w, l]));
  // Witten and Bell: how many different words have followed is how likely a new one is
  const p1 = (w, own) => { const i = id.get(w); return i !== undefined && U[i] ? U[i] / N : fresh * Math.max(2 ** spelt(w), own ? 1e-4 : 0); };
  const p2 = (a, w, own) => { const i = id.get(a), j = id.get(w); if (i === undefined) return p1(w, own); const k = j === undefined ? -1 : find(B, o2[i], o2[i + 1], j), f = F2[i] + 1; return ((k < 0 ? 0 : N2[k]) + f * p1(w, own)) / (Math.max(U[i], S2[i]) + f); };
  const p3 = (z, a, w, own) => { const h = id.get(z), i = id.get(a), r = h === undefined || i === undefined ? -1 : find(B, o2[h], o2[h + 1], i); if (r < 0) return p2(a, w, own); const j = id.get(w), k = j === undefined ? -1 : find(C, o3[r], o3[r + 1], j), f = F3[r] + 1; return ((k < 0 ? 0 : N3[k]) + f * p2(a, w, own)) / (Math.max(N2[r], S3[r]) + f); };
  // WHICH LETTER (2027-01-02): a letter dropped or two changed about are told by the word; one put in, or put for another, could have been any, so it costs what naming a letter costs, counted from the table's own words. Left out, "paintd" was "paid" with two letters added (.93) before "painted" with one dropped (.06).
  const letters = new Map(); let L1 = 0; for (const list of byLength.values()) for (const w of list) for (const ch of w) { letters.set(ch, (letters.get(ch) ?? 0) + 1); L1 += 1; } let which = 0; for (const c of letters.values()) which += (c / L1) * lg(c / L1);
  const slipOf = (k) => kind(k) + (k.startsWith("add") || k.startsWith("other") ? which : 0);
  // WHAT OPENS A SENTENCE THAT ENDS WITH THIS MARK (2027-01-02), against what opens any sentence, counted from the trees (scripts/word-fit-defined.mjs --trees): "when" opens a question far oftener than a statement, a name or a verb does not. One sentence of each is added beforehand.
  const first = head.opens ? new Map(Object.entries(head.opens.marks).map(([e, x]) => [e, { n: x.n, words: new Map(x.words) }])) : new Map(), firstAll = new Map(head.opens?.all ?? []), opened = (x, mark) => { const m = first.get(mark); if (!m) return 0; const q = ((firstAll.get(x) ?? 0) + 1) / (head.opens.n + 1); return lg(((m.words.get(x) ?? 0) + q) / (m.n + 1) / q); };
  const known = new Map();
  const near = (w, of) => { const key = `${w}\t${of.join("\t")}`; if (known.has(key)) return known.get(key); const out = new Map(), set = new Set(w), long = /(.)\1\1/u.test(w); // regex-ok: a letter held down, in any script
    for (let n = Math.max(1, long ? 1 : w.length - 2); n <= w.length + 2; n += 1) for (const x of byLength.get(n) ?? []) { if (x === w) continue; let miss = 0; for (const ch of new Set(x)) if (!set.has(ch) && ++miss > 2) break; if (miss > 2) continue; const k = slips(x, w, w.length < 4 ? 1 : 2); if (k) out.set(x, k.reduce((a, s) => a + slipOf(s), 0) - lg(Math.max(3, x.length)) * k.length - (k.length > 1 ? 2 : 0)); }
    // listed as a form of it: declared, one slip in eight for the nearest of the words it is listed under, and as much again for each slip another is farther off ("dey": they, before there and their)
    const off = of.map((x) => { for (let n = 1; n <= 7; n += 1) if (slips(x, w, n)) return n; return 8; }), close = Math.min(...off); of.forEach((x, i) => out.set(x, Math.max(out.get(x) ?? -Infinity, -3 * (1 + off[i] - close))));
    for (const [x, c] of pairs.get(w) ?? []) { const i = id.get(x); out.set(x, Math.max(out.get(x) ?? -Infinity, lg(c / (((i === undefined ? 0 : U[i]) / head.treeWeight) + 1) / eps))); }
    if (known.size > 20000) known.clear(); known.set(key, out); return out; };
  function meant(tokens, i, { held = () => null, lemma = null, whole = false /* the reader's class for it takes no ending */ } = {}) {
    const c = tokens.map(plain), w = c[i], own = (x) => !!held(x)?.own, h = held(w), z = c[i - 2] ?? stop, a = c[i - 1] ?? stop, d = c[i + 1] ?? stop, e = c[i + 2] ?? stop, od = own(d), oe = own(e), L = plain(lemma ?? "");
    // THE BOOKS SAY WHAT WAS WRITTEN, THE TREES WHAT WAS MEANT. "Dey" stands a thousand times in the told lives of freed people, each time for "they": those places are no evidence that it is a word of its own (a ruler of Algiers). So where
    // the dictionary lists a word as a form of a commoner one and the trees never met it as itself, "as typed" is worth what a word nobody has met is worth there.
    const unsaid = !!h?.of?.some((x) => often(x) > often(w)) && standing(h, lemma) !== "inflected" && head.near[id.get(w) ?? -1] !== "2", alone = (ox) => { const f = lg(fresh * Math.max(2 ** spelt(w), ox ? 1e-4 : 0)); return f + lg(p1(d, od)) + lg(p2(d, e, oe)); };
    // a word that is two where this language's trees cut it ("haven't": have, n't) is weighed as the two
    const fitAs = (x) => { const [stem, end] = halves(x) ?? []; return end && often(stem) ? lg(p3(z, a, stem, false)) + lg(p3(a, stem, end, false)) + lg(p3(stem, end, d, od)) + lg(p3(end, d, e, oe)) : null; }, plainly = head.standing.own ?? 0;
    // AN ENDING LEAVES ITS BASE WHOLE ("shuttles": shuttle); a slip does not. The reader's base form for a word nobody lists is often already what was meant ("waht": what), and then it is offered like any other; so is one the dictionary does not bear out ("te", the: listed as a word, and not under it)
    const undone = L !== w && (h?.of?.includes(L) || head.near[id.get(w) ?? -1] === "2" || w.startsWith(L) || w.endsWith(L)) ? L : null, ended = (x) => !!h?.of?.includes(x) && w.startsWith(x); // listed as a form of its own beginning ("Euros", which the reader took for a name): an ending again
    const fit = (x, ox) => lg(p3(z, a, x, ox)) + lg(p3(a, x, d, od)) + lg(p3(x, d, e, oe)), mark = i === 0 && tokens.length > 2 ? tokens.at(-1) : null, r = [[null, (mark ? opened(w, mark) : 0) + lg(1 - eps) + (unsaid ? alone(h.own) : fit(w, !!h?.own))]], says = head.standing[standing(h, lemma)] ?? 0;
    for (const [x, k] of near(w, h?.of ?? [])) if (x !== undone && x !== w && !ended(x)) r.push([x, (h?.of?.length && !h.of.includes(x) ? plainly : says) + lg(eps) + k + (fitAs(x) ?? fit(x, false))]); // what it is listed as a form of speaks for that word, not for another near it
    // TWO WORDS RUN TOGETHER WITHOUT THEIR MARK ("havent", "shes"): weighed as the two they are, or the nearest single word is taken and a denial is lost ("have")
for (const end of head.ends ?? []) { const bare = end.replaceAll("'", ""), stem = w.slice(0, -bare.length); if (!bare || !stem || !w.endsWith(bare) || w.includes("'") || !often(stem) || h?.of?.includes(stem + end)) continue; r.push([stem + end, (h?.of?.length ? plainly : says) + lg(eps) + kind("mark out") - lg(Math.max(3, w.length)) + fitAs(stem + end)]); }
    // L, its base form by the reader's own analysis, is not offered: undoing an ending would lose what it says. Where it is a respelling the reader knows already ("u", you), it is read as that word as it stands, and that much speaks for leaving it
    // BUT WHOEVER READS IT NEXT DOES NOT KNOW THAT ("wat is a tower?" was looked up as a Buddhist temple): a word of a class that takes no ending loses nothing by being handed on as the word it is listed under, where the trees never met it as itself
    if (whole && L !== w && h?.of?.includes(L) && !(head.near[id.get(w) ?? -1] === "2")) r.push([L, (head.standing.respelt ?? 0) + lg(eps) + near(w, h.of).get(L) + fit(L, false)]);
    else if (L !== w && h?.of?.includes(L)) { const b = (head.standing[standing(h)] ?? 0) + lg(eps) + near(w, h.of).get(L) + fit(L, false), x = Math.max(b, r[0][1]); r[0][1] = x + lg(2 ** (b - x) + 2 ** (r[0][1] - x)); }
    if (mark) for (const x of r) if (x[0] !== null) x[1] += opened(x[0], mark);
    r.sort((x, y) => y[1] - x[1]); const R = r.slice(0, TOP + 1); if (!R.some((x) => x[0] === null)) R.push(r.find((x) => x[0] === null)); const best = R[0][1], sum = R.reduce((s, x) => s + 2 ** (x[1] - best), 0);
    return R.map(([form, b]) => ({ form, belief: +(2 ** (b - best) / sum).toFixed(4), ...(form && mark && opened(form, mark) >= 1 ? { opens: true } : {}) })); // opens: a word that opens a sentence under this mark at least twice as often as any other
  }
  /** met(word): the trees met it, meant as itself: a word the reader knows, whatever else a dictionary lists it under ("'s", was) */
  const met = (w) => head.near[id.get(plain(w)) ?? -1] === "2";
  /** defined(word): the words a dictionary gives as its whole definition, the same word in other letters ("prolly": probably), gathered by scripts/word-fit-defined.mjs */
  const defined = (w) => (Object.hasOwn(head.defined ?? {}, plain(w)) ? head.defined[plain(w)] : []);
  return { head, meant, met, defined, often };
}
