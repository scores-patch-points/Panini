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
/** STARTLE (owner, 2026-12-02: "a startle is a surprise that is greater than other surprise by a DMD"). Our reading, no number typed: a word startles when (1) dropping the
 *  carried expectation CHANGES the conclusion — a fresh ear hears a different language than the one being followed (the difference makes a difference) — and, with
 *  `largest`, (2) it is also more surprising than every word heard since the last startle (greater than the other surprise). A startle releases the expectation: this
 *  word is heard fresh and history starts again from it. Otherwise the sticky mixture carries on. */
export function readStartle(words, sources, { largest = true, from = null } = {}) { // from: { shares (by source code), switches, seen } carried from the log
  const n = sources.length, reads = [], top = (v) => v.indexOf(Math.max(...v)), norm = (v) => { const z = v.reduce((a, b) => a + b, 0); return v.map((x) => (z ? x / z : 1 / v.length)); };
  let prev = from ? norm(sources.map((s) => from.shares[s.code] ?? 0)) : null, switches = from?.switches ?? 0, seen = from?.seen ?? 0, peak = -Infinity, startles = 0;
  for (const word of words) { const w = word.toLowerCase(), h = (switches + 1) / (seen + 2), p = sources.map((s) => s.p(w)), fresh = norm(p);
    const prior = prev ? prev.map((x) => (1 - h) * x + h / n) : Array(n).fill(1 / n), joint = prior.map((x, i) => x * p[i]), bits = -Math.log2(joint.reduce((a, b) => a + b, 0) || Number.MIN_VALUE);
    const startle = !!prev && top(fresh) !== top(prev) && (!largest || (peak > -Infinity && bits > peak)); // with no other surprise heard yet there is nothing to be greater than
    const shares = startle ? fresh : norm(joint);
    if (prev) { switches += startle ? 1 : top(shares) === top(prev) ? 0 : 1; seen++; }
    if (startle) { startles++; peak = -Infinity; } else peak = Math.max(peak, bits);
    prev = shares; const b = top(shares), known = sources.filter((s) => s.knows(w)).map((s) => s.code);
    reads.push({ word, top: sources[b].code, share: shares[b], shares, known, bits: +bits.toFixed(2), startle, ...(known.length ? {} : { gap: "no_source_knows_this_word" }) }); }
  return { reads, startles, state: prev ? { shares: Object.fromEntries(sources.map((s, i) => [s.code, prev[i]])), switches, seen } : from };
}
/** "OH, THIS ISN'T EVEN SPANISH ANYMORE" (owner, 2026-12-02). The language being followed keeps its own record of how surprised it has been. A word startles it when the
 *  followed language does not know it AND it is more surprising to that language than any word it did know while being followed (greater than the other surprise; the
 *  record is the null, nothing typed). A startle opens a DOUBT. The doubt closes when a word is known to some held language, which is then followed (switched, or the same
 *  one resumed: a lone stranger such as a name). While the doubt stands across words no held language knows, the stretch is a named gap: nothing held explains this. */
export function readNotAnymore(words, sources) {
  const reads = [], worst = sources.map(() => -Infinity); let held = null, doubt = [];
  const bitsOf = (i, w) => -Math.log2(sources[i].p(w) || Number.MIN_VALUE);
  for (const word of words) { const w = word.toLowerCase(), knows = sources.map((s) => s.knows(w)), bits = sources.map((_, i) => bitsOf(i, w)), r = { word, startle: false };
    if (held === null) { const i = bits.indexOf(Math.min(...bits)); if (knows[i]) held = i; }
    else if (!knows[held] && bits[held] > worst[held]) r.startle = true;
    if (r.startle || doubt.length) {
      const known = knows.map((k, i) => (k ? i : -1)).filter((i) => i >= 0);
      if (known.length) { const i = knows[held] ? held : known.reduce((a, b) => (bits[b] < bits[a] ? b : a)); r.resolved = i === held ? "same" : "switched"; held = i; doubt = []; }
      else { doubt.push(reads.length); if (doubt.length > 1) { r.gap = "no_held_language_explains_this"; reads[doubt[0]].gap = r.gap; } }
    }
    if (held !== null && knows[held] && !r.startle) worst[held] = Math.max(worst[held], bits[held]);
    r.top = r.gap ? null : held === null ? null : sources[held].code; reads.push(r); }
  return { reads };
}
/** THE SAME STARTLE FOR WHAT KIND OF MATERIAL THIS IS (owner: "oh this is a CSV all of a sudden", "switching to a legal brief from a novel"). A unit is a line, as the material
 *  itself cuts it. The followed kind keeps the record of the worst surprise (bits per token) it has had while followed. A line beyond that record, which another held kind reads
 *  better, is a startle. The better kind takes over only if the line is within what it has met on text of its own it never counted (`usual`, the null); otherwise: a named gap. */
export function readShift(lines, sources, usual) {
  const out = []; let held = null, worst = -Infinity;
  const per = (s, toks) => toks.reduce((a, t) => a - Math.log2(s.p(t) || Number.MIN_VALUE), 0) / toks.length;
  for (const toks of lines) { const bits = sources.map((s) => per(s, toks)), best = bits.indexOf(Math.min(...bits)); let startle = false, gap = null;
    if (held === null) held = best;
    else if (worst > -Infinity && bits[held] > worst && best !== held) { startle = true; if (bits[best] <= usual[best]) { held = best; worst = -Infinity; } else gap = "no_held_kind_explains_this"; }
    if (!gap && startle === false && bits[held] > usual[held] && bits[best] > usual[best]) gap = "no_held_kind_explains_this";
    if (!gap) worst = Math.max(worst, bits[held]);
    out.push({ kind: gap ? null : sources[held].code, startle, gap, bits: +bits[held].toFixed(2) }); }
  return out;
}
