// the-fold/scout.mjs — LOOK AHEAD BEFORE READING: which languages a text gets into, and where, from its words alone (owner, 2026-12-23: "have it scout ahead"; "use activation history to only do as needed").
// One pass, nothing parsed. The host is the root that holds the most of the text's words. Another language is found where a stretch of words is cheaper under it than under the host by more than the cost of
// NAMING it (log2 of the roots held) and of SAYING WHERE it stands (log2 of the places it could start and end). The bar is the size of the choice, as in codec-regions.mjs; no threshold is typed.
// The answer is an expectation, not a verdict: what to have awake. A reader that is startled by a word still has every other language to wake.
// NOT DONE: scripts without spaces (codec-regions.mjs has them); a language no root codec is held for is unseen here, and its stretches are only counted as unknown.
import { loadVocab, ESCAPE, UNIVERSE, NOMINAL_VOCAB } from "./codec-fold.mjs";
import { tokensWithOffsets } from "./codec-regions.mjs";
export const SCOUT_SCHEMA = "Scout@1";
const GAIN = Math.log2(UNIVERSE / ESCAPE) - Math.log2(NOMINAL_VOCAB / (1 - ESCAPE));   // bits between a word that is held and one that is not
const holds = (v, w) => v.forms.has(w) || (w.includes("'") && v.forms.has(w.split("'").pop())) || (w.includes("’") && v.forms.has(w.split("’").pop()));
/** scout(text, { codes }) -> Scout@1 { host, awake: [{ code, words, stretches, first }], stretches: [{ code, at, end, words, saved }], unknown, words } | { gap } */
export function scout(text, { codes }) {
  const t = tokensWithOffsets(text); if (!t.length) return { schema: SCOUT_SCHEMA, gap: { gap: "no_letters" } };
  const id = new Map(), form = [], n = [], seq = new Int32Array(t.length); t.forEach((x, i) => { const w = x.form.toLowerCase(); let k = id.get(w); if (k === undefined) { k = form.length; id.set(w, k); form.push(w); n.push(0); } n[k]++; seq[i] = k; });
  const roots = codes.filter((c) => loadVocab(c).spaced), known = new Map(roots.map((c) => { const v = loadVocab(c); return [c, Uint8Array.from(form, (w) => (holds(v, w) ? 1 : 0))]; }));
  const cover = (c) => { const k = known.get(c); let x = 0; for (let i = 0; i < k.length; i++) if (k[i]) x += n[i]; return x; }, host = roots.reduce((a, b) => (cover(b) > cover(a) ? b : a)), H = known.get(host);
  const bar = Math.log2(Math.max(2, roots.length)) + 2 * Math.log2(t.length), found = [];
  for (const c of roots) { if (c === host) continue; const K = known.get(c); let sum = 0, best = 0, from = 0, end = -1; const close = () => { if (best > bar) found.push({ code: c, i: from, j: end, saved: best }); };
    for (let i = 0; i < seq.length; i++) { sum += GAIN * (K[seq[i]] - H[seq[i]]); if (sum <= 0 || best - sum > bar) { close(); sum = 0; best = 0; from = i + 1; end = -1; } else if (sum > best) { best = sum; end = i; } } close(); }
  // two languages over the same words: the one that saves more has them
  found.sort((a, b) => b.saved - a.saved); const taken = new Uint8Array(seq.length), kept = []; for (const f of found) { let free = 0; for (let i = f.i; i <= f.j; i++) if (!taken[i]) free++; if (free * 2 < f.j - f.i + 1) continue; for (let i = f.i; i <= f.j; i++) taken[i] = 1; kept.push(f); }
  kept.sort((a, b) => a.i - b.i); const by = Map.groupBy(kept, (f) => f.code), stretches = kept.map((f) => ({ code: f.code, at: t[f.i].at, end: t[f.j].end, words: f.j - f.i + 1, saved: +f.saved.toFixed(1) }));
  let unknown = 0; for (let k = 0; k < form.length; k++) if (!roots.some((c) => known.get(c)[k])) unknown += n[k];
  return { schema: SCOUT_SCHEMA, host, awake: [...by].map(([code, L]) => ({ code, words: L.reduce((x, f) => x + f.j - f.i + 1, 0), stretches: L.length, saved: +L.reduce((x, f) => x + f.saved, 0).toFixed(0) })).sort((a, b) => b.saved - a.saved), stretches, unknown, words: t.length };
}
// WHERE IT STANDS IN THE CUBE (operator·grain, kernel/cube.js). Declared, never derived.
export const CELLS = Object.freeze({ scout: "SIG·Ground" });
