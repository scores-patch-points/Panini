// rung3.mjs — RELATIONS FROM PREDICTABILITY (PREREG-EMERGENCE.md rung 3, amendments 3 and 3b).
import { readFileSync } from "node:fs";
const readConllu = (file) => { const out = []; let cur = { toks: [], mwt: false }; for (const l of readFileSync(file, "utf8").split("\n")) { if (l === "") { if (cur.toks.length) out.push(cur); cur = { toks: [], mwt: false }; continue; } if (l[0] === "#") continue; const c = l.split("\t"); if (/^\d+-\d+$/.test(c[0])) { cur.mwt = true; continue; } if (!/^\d+$/.test(c[0])) continue; cur.toks.push({ id: +c[0], form: c[1].toLowerCase(), upos: c[3], head: +c[6] }); } if (cur.toks.length) out.push(cur); return out; };
export { readConllu };
/** words(sentence) -> the non-PUNCT tokens in order, each with the index of its gold head in that list (or -1) */
export function words(s) { const w = s.toks.filter((t) => t.upos !== "PUNCT"), ix = new Map(w.map((t, i) => [t.id, i])); return w.map((t) => ({ form: t.form, head: ix.has(t.head) ? ix.get(t.head) : -1 })); }
export const windowOf = (sents) => { const m = sents.reduce((a, s) => a + s.length, 0) / Math.max(1, sents.length); return Math.max(1, Math.ceil(Math.sqrt(m))); };
/** train(sents, w) -> { id, pair: Map(key -> c'), m: Float64Array of marginals, T } ; sents: arrays of forms */
export function train(sents, w) {
  const id = new Map(), ids = (f) => { let v = id.get(f); if (v === undefined) { v = id.size; id.set(f, v); } return v; }, raw = new Map(); const V = 1 << 21;
  for (const s of sents) { const a = s.map(ids); for (let i = 0; i < a.length; i++) for (let j = Math.max(0, i - w); j <= Math.min(a.length - 1, i + w); j++) if (j !== i) { const k = a[i] * V + a[j]; raw.set(k, (raw.get(k) ?? 0) + 1); } }
  const m = new Float64Array(id.size); let T = 0; for (const [k, c] of raw) { const cc = c + 1; raw.set(k, cc); m[Math.floor(k / V)] += cc; T += cc; }
  return { id, pair: raw, m, T, V };
}
export const ppmi = (M, a, b) => { const x = M.id.get(a), y = M.id.get(b); if (x === undefined || y === undefined) return 0; const c = M.pair.get(x * M.V + y); if (c === undefined) return 0; return Math.max(0, Math.log2((c * M.T) / (M.m[x] * M.m[y]))); };
/** links(M, forms, w) -> per token the index of its partner, or -1 */
export function links(M, forms, w) { return forms.map((f, i) => { let best = -1, bs = 0, bd = Infinity; for (let j = Math.max(0, i - w); j <= Math.min(forms.length - 1, i + w); j++) { if (j === i) continue; const s = ppmi(M, f, forms[j]), d = Math.abs(i - j); if (s > bs || (s === bs && s > 0 && d < bd)) { bs = s; best = j; bd = d; } } return bs > 0 ? best : -1; }); }
/** the undirected score: a link is right if the partner is the token's gold head or one of its gold dependents */
export const rightLink = (ws, i, j) => j >= 0 && (ws[i].head === j || ws[j].head === i);
