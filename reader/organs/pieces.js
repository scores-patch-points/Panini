// pieces.js — A WORD NEVER MET, TAKEN APART (owner, 2026-12-24: "make educated guesses in the log for any forms it's never seen and in the same way we can compose from tokens it can decompose tokens until the
// Penelope belief of intent can land"). What a piece of one word may stand for in another is counted from the pairs a dictionary gives ("dey", a form of "they", teaches d for th); no ending, spelling or language is
// typed in here. A guess is how likely the pieces are, times how common the word is; beside every guess stands the rival that it is a word of its own that the reader has not met. This only says how far it believes
// each: it writes over nothing, and what was typed stays (organs/second-reading.js). Whoever reads it decides.
// DECLARED (typed in, not measured): a piece is at most 4 letters; a letter left as it is where nothing was learned costs .2 bits and one changed 12; 5 pseudo-counts in the letter model; the 8 best guesses are kept.
const MOST = 4, SAME = .2, OTHER = 12, SOFT = 5, KEPT = 8, FAR = 60;

/** lay(said, meant) -> [[piece said, piece meant]]: the cheapest way one word's letters lie on the other's, neighbouring differences joined into one piece */
export function lay(w, t) {
  const n = w.length, m = t.length, swap = (i, j) => (w[i - 1] === t[j - 1] ? 0 : 1.1), d = Array.from({ length: n + 1 }, (_, i) => Array.from({ length: m + 1 }, (_, j) => (i ? (j ? 0 : i) : j)));
  for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) d[i][j] = Math.min(d[i - 1][j - 1] + swap(i, j), d[i - 1][j] + 1, d[i][j - 1] + 1);
  const back = []; let i = n, j = m;
  while (i || j) {
    if (i && j && Math.abs(d[i][j] - d[i - 1][j - 1] - swap(i, j)) < 1e-9) back.push([w[--i], t[--j]]);
    else if (i && Math.abs(d[i][j] - d[i - 1][j] - 1) < 1e-9) back.push([w[--i], ""]); else back.push(["", t[--j]]);
  }
  const out = []; for (const [a, b] of back.reverse()) { const p = out.at(-1); if (a !== b && p && p[0] !== p[1]) out[out.length - 1] = [p[0] + a, p[1] + b]; else out.push([a, b]); }
  return out;
}
const changedIn = (w, t) => lay(w, t).filter(([a, b]) => a !== b);
const up = (m, k, n = 1) => m.set(k, (m.get(k) ?? 0) + n);

/** learnPieces(forms, vocab) -> { schema, pieces: [[said, meant, times]], endings, share } — forms: Iterable of [word, [words the dictionary calls it a form of]]; vocab: Map(word -> times the reader met it).
 *  AN INFLECTION IS NOT A RESPELLING, and the dictionary does not always say which it is. The reader's own words show it: where it has met both ("dogs", "dog") the difference is an ending of the language, so a word it has
 *  not met that differs from its base by just such an ending teaches nothing here. share: of the words met only once, how many are a respelling of another: what an unmet word is likely to be before it is looked at. */
export function learnPieces(forms, vocab) {
  const F = [...forms].map(([w, T]) => [w, T.filter((t) => t !== w && vocab.has(t))]).filter(([w, T]) => w.length > 1 && T.length), ends = new Map(), mark = (w, t) => JSON.stringify(changedIn(w, t));
  for (const [w, T] of F) if (vocab.has(w)) for (const t of T) up(ends, mark(w, t));
  const plain = (w, t) => (ends.get(mark(w, t)) ?? 0) > 1; // met in one pair only, it may be a respelling the reader happens to know
  const pieces = new Map(); let once = 0, respelt = 0; for (const [, n] of vocab) if (n === 1) once++;
  for (const [w, T] of F) {
    if (T.some((t) => plain(w, t))) continue; if (vocab.has(w)) { if (vocab.get(w) === 1) respelt++; continue; }
    const L = T.map((t) => lay(w, t)), odd = L.map((l) => l.filter(([a, b]) => a !== b).length); for (const [a, b] of L[odd.indexOf(Math.min(...odd))]) if (a.length <= MOST && b.length <= MOST) up(pieces, a + "\t" + b);
  }
  return { schema: "WordPieces@1", pieces: [...pieces].map(([k, n]) => [...k.split("\t"), n]).sort((x, y) => y[2] - x[2] || (x[0] + "\t" + x[1] < y[0] + "\t" + y[1] ? -1 : 1)), endings: [...ends].filter(([, n]) => n > 1).length, share: (respelt + 1) / (once + 2) };
}

/** openPieces(learned, vocab) -> { weigh(word, { among, share }) } — weigh: [{ form, belief }], the most believed first, form null for "a word of its own"; the beliefs of all that were weighed add to 1. among: only these words. share: how likely a respelling is before the word is looked at. */
export function openPieces(learned, vocab) {
  if (learned?.schema !== "WordPieces@1") throw new Error("pieces: refused: not a table of word pieces (reader/scripts/learn-pieces.mjs makes one)");
  const whole = new Map(); for (const [, b, n] of learned.pieces) up(whole, b, n); const all = [...whole.values()].reduce((a, b) => a + b, 0), bits = new Map();
  for (const [a, b, n] of learned.pieces) (bits.get(b) ?? bits.set(b, new Map()).get(b)).set(a, -Math.log2(n / ((b === "" ? all : whole.get(b)) + 1)));
  const total = [...vocab.values()].reduce((a, b) => a + b, 0), byUse = [...vocab].map(([t, n]) => [t, -Math.log2(n / total)]).sort((a, b) => a[1] - b[1] || (a[0] < b[0] ? -1 : 1));
  // how the reader's words are spelt, letter after letter: how likely it is that this is a word at all
  const one = new Map(), two = new Map(), three = new Map(), one0 = new Map(), two0 = new Map(); let letters = 0; for (const [w] of vocab) { const x = "^^" + w + "$"; for (let i = 2; i < x.length; i++) { letters++; up(one, x[i]); up(two, x.slice(i - 1, i + 1)); up(one0, x[i - 1]); up(three, x.slice(i - 2, i + 1)); up(two0, x.slice(i - 2, i)); } }
  const own = (w) => { const x = "^^" + w + "$"; let b = 0; for (let i = 2; i < x.length; i++) { const u = ((one.get(x[i]) ?? 0) + .5) / (letters + one.size / 2), d = ((two.get(x.slice(i - 1, i + 1)) ?? 0) + SOFT * u) / ((one0.get(x[i - 1]) ?? 0) + SOFT), t = ((three.get(x.slice(i - 2, i + 1)) ?? 0) + SOFT * d) / ((two0.get(x.slice(i - 2, i)) ?? 0) + SOFT); b -= Math.log2(t); } return b; };
  /** -log2 of the chance that this word, meant, is said so; given up as soon as it passes cap */
  const cost = (w, t, cap) => {
    const n = w.length, m = t.length, B = Array.from({ length: m + 1 }, () => new Float64Array(n + 1).fill(Infinity)); B[0][0] = 0;
    for (let j = 0; j <= m; j++) {
      for (let i = 0; i <= n; i++) { const x = B[j][i]; if (x > cap) continue;
        for (let b = 0; b <= MOST && j + b <= m; b++) { const L = bits.get(t.slice(j, j + b)); for (let a = 0; a <= MOST && i + a <= n; a++) { if (!a && !b) continue; let k = L?.get(w.slice(i, i + a)); if (k === undefined) { if (a > 1 || b > 1) continue; k = a && b && w[i] === t[j] ? SAME : OTHER; } const y = x + k; if (y <= cap && y < B[j + b][i + a]) B[j + b][i + a] = y; } } }
      let ahead = j === m; for (let z = j + 1; z <= Math.min(m, j + MOST) && !ahead; z++) ahead = B[z].some((x) => x <= cap); if (!ahead) return Infinity;
    }
    return B[m][n];
  };
  const had = new Map();
  const weigh = (word, { among = null, share = learned.share } = {}) => {
    const w = String(word).normalize("NFC").replaceAll("’", "'").toLowerCase(), key = JSON.stringify([w, among, share]); if (had.has(key)) return had.get(key); let out = [], bar = FAR; const only = among && new Set(among.map((x) => x.toLowerCase()));
    for (const [t, p] of byUse) { if (p > bar) break; if (t === w || (only ? !only.has(t) : Math.abs(t.length - w.length) > MOST)) continue; const c = cost(w, t, bar - p); if (c + p > bar) continue; out.push([t, c + p]); if (out.length >= 3 * KEPT) { out = out.sort((a, b) => a[1] - b[1]).slice(0, KEPT); bar = out.at(-1)[1]; } }
    out = [...out.sort((a, b) => a[1] - b[1] || (a[0] < b[0] ? -1 : 1)).slice(0, KEPT).map(([t, b]) => [t, b - Math.log2(share)]), [null, own(w) - Math.log2(1 - share)]];
    const low = Math.min(...out.map((x) => x[1])), z = out.reduce((a, x) => a + 2 ** (low - x[1]), 0), r = out.map(([form, b]) => ({ form, belief: +(2 ** (low - b) / z).toFixed(4) })).sort((a, b) => b.belief - a.belief || ((a.form ?? "") < (b.form ?? "") ? -1 : 1)); had.set(key, r); return r;
  };
  return { weigh };
}
