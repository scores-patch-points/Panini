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
