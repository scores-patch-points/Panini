// rung1.mjs — UNITS FROM LETTERS. Method A: branching entropy (Harris). Method B: ants (all orders, trails). PREREG-EMERGENCE.md rung 1 and its amendment.
import { letters, units } from "./data.mjs";
const ents = (m) => { let n = 0; for (const c of m.values()) n += c; let h = 0; for (const c of m.values()) h -= (c / n) * Math.log2(c / n); return h; };
/** train(strings, K) -> { fwd[k], bwd[k] }: entropy of the next (previous) letter after (before) each context of k letters */
export function train(strings, K) {
  const tab = { fwd: [], bwd: [] };
  for (let k = 1; k <= K; k++) for (const dir of ["fwd", "bwd"]) {
    const m = new Map();
    for (const s0 of strings) { const s = dir === "fwd" ? Array.from(s0) : Array.from(s0).reverse(); for (let i = k; i < s.length; i++) { const ctx = s.slice(i - k, i).join(""), nx = s[i]; let d = m.get(ctx); if (!d) m.set(ctx, (d = new Map())); d.set(nx, (d.get(nx) ?? 0) + 1); } }
    const H = new Map(); for (const [ctx, d] of m) H.set(ctx, ents(d)); tab[dir][k] = H;
  }
  return tab;
}
export const orderOf = (strings) => { const all = strings.join(""), A = new Set(all).size, N = Array.from(all).length; return Math.max(1, Math.ceil(Math.log(N) / Math.log(Math.max(2, A)))); };
/** strength(tab, k, s) -> per gap (0..n-2: the gap after letter i) the branching entropy forward (after the left context) plus backward (before the right context); an unseen context is 0 */
function strength(tab, k, chars) {
  const n = chars.length, g = new Array(Math.max(0, n - 1)).fill(0);
  for (let i = 0; i < n - 1; i++) {
    const L = chars.slice(Math.max(0, i + 1 - k), i + 1).join(""), R = chars.slice(i + 1, i + 1 + k).reverse().join("");
    g[i] = (L.length === k ? tab.fwd[k].get(L) ?? 0 : 0) + (R.length === k ? tab.bwd[k].get(R) ?? 0 : 0);
  }
  return g;
}
const peaks = (g) => g.map((v, i) => v > 0 && v > (i > 0 ? g[i - 1] : -1) && v > (i < g.length - 1 ? g[i + 1] : -1));
/** predictA(tab, K, chars) -> boolean per gap: peaks of the order-K branching entropy */
export const predictA = (tab, K, chars) => peaks(strength(tab, K, chars));
/** predictB(tab, K, chars) -> boolean per gap: the ants. Orders 1..K, passes max(1, K-2), trail halved before each later pass; later passes deposit only within one letter of trail */
export function predictB(tab, K, chars) {
  const n = chars.length - 1; if (n < 1) return []; const own = []; for (let k = 1; k <= K; k++) own.push(peaks(strength(tab, k, chars)));
  const P = Math.max(1, K - 2); let T = new Array(n).fill(0);
  for (let pass = 1; pass <= P; pass++) {
    if (pass > 1) T = T.map((v) => v / 2);
    const add = new Array(n).fill(0);
    for (const pk of own) for (let i = 0; i < n; i++) if (pk[i] && (pass === 1 || T[i] > 0 || (i > 0 && T[i - 1] > 0) || (i < n - 1 && T[i + 1] > 0))) add[i] += 1;
    for (let i = 0; i < n; i++) T[i] += add[i];
  }
  return peaks(T);
}
/** gold boundaries of a sentence: gap after each unit's last letter except the last unit */
export function goldGaps(us) { const out = []; let n = 0; for (const u of us) { n += Array.from(u.letters).length; out.push(n - 1); } out.pop(); return out; }
export function f1(predSets, goldSets) { let tp = 0, p = 0, g = 0; predSets.forEach((ps, i) => { p += ps.size; g += goldSets[i].size; for (const x of ps) if (goldSets[i].has(x)) tp++; }); const pr = p ? tp / p : 0, rc = g ? tp / g : 0; return pr + rc ? (2 * pr * rc) / (pr + rc) : 0; }
export { letters, units };

// ---- ROUND 2 OF RUNG 1 (PREREG-EMERGENCE-R1B.md): the strength is the EXCESS entropy over what the same context gives in letter-shuffled text, so letter frequencies cancel.
/** excess(real, base, k, chars) -> per gap: [H_real - H_base](left ctx) + [H_real - H_base](right ctx); a context missing from either table contributes 0 */
export function excess(real, base, k, chars) {
  const n = chars.length, g = new Array(Math.max(0, n - 1)).fill(0);
  for (let i = 0; i < n - 1; i++) {
    const L = chars.slice(Math.max(0, i + 1 - k), i + 1).join(""), R = chars.slice(i + 1, i + 1 + k).reverse().join(""); let v = 0;
    if (L.length === k) { const a = real.fwd[k].get(L), b = base.fwd[k].get(L); if (a !== undefined && b !== undefined) v += a - b; }
    if (R.length === k) { const a = real.bwd[k].get(R), b = base.bwd[k].get(R); if (a !== undefined && b !== undefined) v += a - b; }
    g[i] = v;
  }
  return g;
}
export const localMax = (g) => g.map((v, i) => v > 0 && v > (i > 0 ? g[i - 1] : -Infinity) && v > (i < g.length - 1 ? g[i + 1] : -Infinity));
/** predictA2(real, base, K, chars): peaks of the order-K excess entropy */
export const predictA2 = (real, base, K, chars) => localMax(excess(real, base, K, chars));
/** predictB2(real, base, K, chars): ants that weigh each other. One ant per order 1..K, each with the boundary peaks of its own excess entropy. Pass 1: every ant weight 1. Each pass: the trail at a gap is the sum of the weights of the
 *  ants that put a boundary there; the consensus is the n gaps with the most trail, n being the median of the ants' own boundary counts (derived, no typed-in number); then each ant's weight becomes its agreement (F1) with the
 *  consensus. K passes. The consensus of the last pass is the answer. */
export function predictB2(real, base, K, chars) {
  const n = chars.length - 1; if (n < 1) return []; const own = []; for (let k = 1; k <= K; k++) own.push(localMax(excess(real, base, k, chars)));
  const counts = own.map((pk) => pk.filter(Boolean).length).sort((a, b) => a - b), want = counts[Math.floor(counts.length / 2)];
  let w = new Array(K).fill(1), C = new Array(n).fill(false);
  for (let pass = 0; pass < K; pass++) {
    const T = new Array(n).fill(0); own.forEach((pk, a) => { for (let i = 0; i < n; i++) if (pk[i]) T[i] += w[a]; });
    const order = T.map((t, i) => [t, i]).filter((x) => x[0] > 0).sort((x, y) => y[0] - x[0] || x[1] - y[1]).slice(0, want); C = new Array(n).fill(false); for (const [, i] of order) C[i] = true;
    const cn = C.filter(Boolean).length; w = own.map((pk) => { let tp = 0, pn = 0; for (let i = 0; i < n; i++) { if (pk[i]) pn++; if (pk[i] && C[i]) tp++; } const p = pn ? tp / pn : 0, r = cn ? tp / cn : 0; return p + r ? (2 * p * r) / (p + r) : 0; });
    if (w.every((x) => x === 0)) break;
  }
  return C;
}

// ---- A3: compression chooses the order and the cut (no gold). For each order k and each quantile q of the boundary peaks' own strengths, segment a sample of the train text and take the (k, q) with the shortest
// description length: the lexicon (each word type's letters) plus the corpus (each token at -log2 of its frequency). The cut is then that order's peaks at least as strong as the chosen quantile's value.
const CAP = 200000;   // typed in: letters of train text the selection reads, for speed
export function mdl(words, alphabet) { const c = new Map(); let N = 0; for (const w of words) { c.set(w, (c.get(w) ?? 0) + 1); N++; } let bits = 0; for (const [w, n] of c) bits += (Array.from(w).length + 1) * Math.log2(alphabet + 1) - n * Math.log2(n / N); return bits; }
export function chooseA3(real, base, K, strings) {
  const sample = []; let used = 0; for (const s of strings) { if (used > CAP) break; sample.push(Array.from(s)); used += s.length; }
  const alphabet = new Set(sample.flat()).size, qs = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9]; let best = null;
  for (let k = 1; k <= K; k++) {
    const per = sample.map((ch) => { const g = excess(real, base, k, ch); return { ch, g, pk: localMax(g) }; }), vals = per.flatMap((x) => x.g.filter((_, i) => x.pk[i])).sort((a, b) => a - b);
    for (const q of qs) {
      const tau = vals.length ? vals[Math.floor(q * (vals.length - 1))] : 0, words = [];
      for (const x of per) { let from = 0; x.g.forEach((v, i) => { if (x.pk[i] && v >= tau) { words.push(x.ch.slice(from, i + 1).join("")); from = i + 1; } }); words.push(x.ch.slice(from).join("")); }
      const bits = mdl(words, alphabet) / Math.max(1, used); if (!best || bits < best.bits) best = { k, q, tau, bits };
    }
  }
  return best;
}
export const predictA3 = (real, base, choice, chars) => { const g = excess(real, base, choice.k, chars), pk = localMax(g); return g.map((v, i) => pk[i] && v >= choice.tau); };
/** bitsPerLetter(trainSegs, heldSegs) -> code length of held-out text per letter under a unigram word model learned on the train segmentation; an unseen word costs its letters plus an escape (one word's share of the types) */
export function bitsPerLetter(trainSegs, heldSegs, alphabet) {
  const c = new Map(); let N = 0; for (const s of trainSegs) for (const w of s) { c.set(w, (c.get(w) ?? 0) + 1); N++; } const V = c.size; let bits = 0, letters_ = 0;
  for (const s of heldSegs) for (const w of s) { letters_ += Array.from(w).length; const n = c.get(w); bits += n ? -Math.log2(n / (N + V)) : -Math.log2(V / (N + V)) + (Array.from(w).length + 1) * Math.log2(alphabet + 1); }
  return bits / Math.max(1, letters_);
}
