// the-fold/sound-model.mjs — HOW LIKELY A SPELLING IS in a language: moved here from reading/codec-mix.mjs, which re-exports it, so the reader's own
// region codec can ask it too.
const BOUND = "\u0001";
export function soundModel(forms) { // letter trigrams with Witten-Bell back-off to bigrams, letters and a uniform alphabet
  const ctx = [new Map(), new Map(), new Map()], letters = new Set([BOUND]);
  for (const f of forms) { const s = BOUND + BOUND + f + BOUND; for (let i = 2; i < s.length; i++) { letters.add(s[i]); for (let k = 0; k < 3; k++) { const h = s.slice(i - k, i); let m = ctx[k].get(h); if (!m) ctx[k].set(h, (m = { n: 0, c: new Map() })); m.n++; m.c.set(s[i], (m.c.get(s[i]) ?? 0) + 1); } } }
  const A = letters.size + 1;
  return (w) => { const s = BOUND + BOUND + w + BOUND; let lp = 0; for (let i = 2; i < s.length; i++) { let p = 1 / A; for (let k = 0; k < 3; k++) { const m = ctx[k].get(s.slice(i - k, i)); if (!m) continue; const T = m.c.size; p = ((m.c.get(s[i]) ?? 0) + T * p) / (m.n + T); } lp += Math.log(p); } return Math.exp(lp); };
}

// WHERE EACH STANDS IN THE CUBE (operator·grain, kernel/cube.js). Declared, never derived; reader/tests/cube-cells.test.mjs holds it.
export const CELLS = Object.freeze({ soundModel: "SYN·Ground" });
