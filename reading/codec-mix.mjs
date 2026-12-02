// codec-mix.mjs — READING WORDS THE WAY PEOPLE DO: no "this text is Spanish". Every language the reader has met wakes for every word at once; how much each is
// heard depends on how well it expects the word (what it has met often, then what its dictionary holds, then whether the spelling sounds like it) and on how
// recently it was heard (activation that fades by a power law). Word by word, never looking ahead. A word nobody knows is a named gap, still placed by its sound.
// WORD LAYER ONLY. Experience = word counts from a treebank's train split; dictionary = a word list; sound = a letter-trigram model of that list.
// Smoothing is Witten-Bell throughout (the weight given to the unmet is counted from the material). Fading is kernel/stigmergy.js trailWeight, law "power", with
// the slope the nexus measured on reuse (1.2, measured in seconds there, applied to words here: a transfer, declared). Typed in and declared: one resting
// occurrence per language, and history looked back WINDOW words (older weights are below it anyway).
export const WINDOW = 200, SOUND_FORMS = 300000; // the sound of a dictionary is learned from at most this many of its forms, evenly spaced (a declared sampling choice)
const BOUND = "\u0001";
export function soundModel(forms) { // letter trigrams with Witten-Bell back-off to bigrams, letters and a uniform alphabet
  const ctx = [new Map(), new Map(), new Map()], letters = new Set([BOUND]);
  for (const f of forms) { const s = BOUND + BOUND + f + BOUND; for (let i = 2; i < s.length; i++) { letters.add(s[i]); for (let k = 0; k < 3; k++) { const h = s.slice(i - k, i); let m = ctx[k].get(h); if (!m) ctx[k].set(h, (m = { n: 0, c: new Map() })); m.n++; m.c.set(s[i], (m.c.get(s[i]) ?? 0) + 1); } } }
  const A = letters.size + 1;
  return (w) => { const s = BOUND + BOUND + w + BOUND; let lp = 0; for (let i = 2; i < s.length; i++) { let p = 1 / A; for (let k = 0; k < 3; k++) { const m = ctx[k].get(s.slice(i - k, i)); if (!m) continue; const T = m.c.size; p = ((m.c.get(s[i]) ?? 0) + T * p) / (m.n + T); } lp += Math.log(p); } return Math.exp(lp); };
}
export function source(code, { counts, dict }) {
  let N = 0, outside = 0; for (const [w, c] of counts) { N += c; if (!dict.has(w)) outside++; }
  const T = counts.size, V = dict.size, step = Math.max(1, Math.floor(V / SOUND_FORMS)), sample = []; { let i = 0; for (const f of dict) if (i++ % step === 0) sample.push(f); }
  const sound = soundModel(sample), miss = (outside + 1) / (T + V + 1), q = (w) => (dict.has(w) ? (1 - miss) / V : 0) + miss * sound(w);
  return { code, knows: (w) => counts.has(w) || dict.has(w), p: (w) => (N ? ((counts.get(w) ?? 0) + T * q(w)) / (N + T) : q(w)) };
}
/** read(words, sources, { weigh, history }) -> { reads: [{ word, shares, top, known }], history }. history: earlier reads' shares, newest last (carry it between texts). */
export function read(words, sources, { weigh, history = [], useHistory = true } = {}) {
  const past = history.slice(-WINDOW), reads = [];
  for (const word of words) {
    const w = word.toLowerCase(), now = past.length;
    const prior = sources.map((s, i) => { let a = 1; if (useHistory) for (let j = Math.max(0, now - WINDOW); j < now; j++) a += past[j][i] * weigh(j, now); return a; });
    const joint = sources.map((s, i) => prior[i] * s.p(w)), Z = joint.reduce((a, b) => a + b, 0);
    const shares = joint.map((x) => (Z ? x / Z : 1 / sources.length)), best = shares.indexOf(Math.max(...shares)), known = sources.filter((s) => s.knows(w)).map((s) => s.code);
    past.push(shares); if (past.length > WINDOW) past.shift();
    reads.push({ word, top: sources[best].code, share: shares[best], shares, known, ...(known.length ? {} : { gap: "no_source_knows_this_word" }) });
  }
  return { reads, history: past };
}
/** the other way to carry history (a "sticky" mixture): stay with what was just heard unless the word argues for change; the rate of change is counted from the stream itself as it goes. */
export function readSticky(words, sources) {
  const n = sources.length, reads = []; let prev = null, switches = 0, seen = 0;
  for (const word of words) { const w = word.toLowerCase(), h = (switches + 1) / (seen + 2), p = sources.map((s) => s.p(w));
    const joint = p.map((x, i) => (prev ? (1 - h) * prev[i] + h / n : 1 / n) * x), Z = joint.reduce((a, b) => a + b, 0), shares = joint.map((x) => (Z ? x / Z : 1 / n));
    if (prev) { const same = p.reduce((a, x, i) => a + prev[i] * (1 - h + h / n) * x, 0); switches += Z ? 1 - same / Z : 0; seen++; }
    prev = shares; const best = shares.indexOf(Math.max(...shares)), known = sources.filter((s) => s.knows(w)).map((s) => s.code);
    reads.push({ word, top: sources[best].code, share: shares[best], shares, known, ...(known.length ? {} : { gap: "no_source_knows_this_word" }) }); }
  return { reads, switchRate: (switches + 1) / (seen + 2) };
}
