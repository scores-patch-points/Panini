// the-fold/codec-trail.mjs — THE CODEC AS A MIX THAT MOVES (owner, 2026-12-23: "part of the problem is treating codecs as discrete, when really it should be more fluid, folding codecs on demand as needed with
// activation trails"). One expectation runs through the whole text, a share for every held language, moved by each word and never reset (the sticky mix of reading/codec-mix.mjs, the word costs of language-loop.mjs).
//   ON DEMAND   only the languages with a live trail are priced. A word the followed language does not know wakes all the others for that word; whoever gains by it stays awake.
//   FADING      a language is awake while its share is above what a resting language is given anyway (rate of change x its resting share, both counted from the stream). Below that it sleeps, unless it has been heard here for a word's worth or more: a walked path stays open
//               (else a neighbour that happens to know "about" and "the" keeps the language they belong to from ever being asked again).
//   BORROWED    a word a language does not know is either its own, spelled its own way, or borrowed from any of the held languages, evenly likely (a typed gap: that evenness is not measured). So a name costs the
//               language it stands in no more than a borrowing, once a word, while a passage pays that at every word and moves over.
//   CRIES       a stranger said again before the followed language has known a word is the same evidence, not more of it ("Ha! ha! ha!", "Hurrah! Hurrah!"): it moves nothing the second time.
//   USED PATHS  what a sleeping language is given back is what it has been heard in this text so far, plus one word's worth spread over all: a path walked before is easier to take than one never taken.
//   RE-HEARD    the shares are revised once by what came after (the backward pass), so a name in the middle of a sentence is heard again in the light of its end.
// What a stretch is read as is where the shares sit across its words, so a name in passing moves it a little and a passage moves it over. It says shares; choosing one parser for a sentence is still a discrete step,
// taken by the caller. NOT DONE: parsing one sentence under a mix of grammars; languages with a parser but no word counts; scripts without spaces. EXPLORATORY until experiments/codec-trail is scored.
import { models, ASSUMED_SHARE } from "./language-loop.mjs";
import { tokensWithOffsets } from "./codec-regions.mjs";
export const TRAIL_SCHEMA = "CodecTrail@1";
/** codecTrail(text, { held, home }) -> { codes, tokens: [{ at, end, shares: [[code index, share]], woke }], priced, words } ; `home` = the language expected at the start, or null for none */
export function codecTrail(text, { held = models(), home = null, cries = true } = {}) {
  const T = String(text ?? ""), n = held.length, h0 = held.findIndex((m) => m.code === home), base = held.map((_, i) => (h0 < 0 ? 1 / n : i === h0 ? ASSUMED_SHARE : (1 - ASSUMED_SHARE) / (n - 1))), used = new Float64Array(n);
  const cost = new Map(), lent = new Map(), all = held.map((_, i) => i), add = (a, b) => Math.min(a, b) - Math.log2(1 + 2 ** -Math.abs(a - b)); // two chances, in bits
  const pool = (x) => { let r = lent.get(x); if (r === undefined) lent.set(x, (r = held.map((m) => m.bits(x)).reduce(add) + Math.log2(n))); return r; };
  const price = (x, i) => { let r = cost.get(x); if (!r) cost.set(x, (r = new Array(n))); return (r[i] ??= held[i].knows(x) ? { b: held[i].bits(x), k: true } : { b: 1 + add(held[i].bits(x), held[i].unseen + pool(x)), k: false }); };
  let prev = new Map(all.map((i) => [i, base[i]])), switches = 0, seen = 0, priced = 0, follow = -1; const strangers = new Set(), walked = new Set(), tokens = [], steps = [], rest = (i) => (used[i] + base[i]) / (seen + 1);
  for (const t of tokensWithOffsets(T)) {
    const x = t.form.normalize("NFC").toLowerCase(), h = (switches + 1) / (seen + 2), expect = (i) => (1 - h) * (prev.get(i) ?? 0) + h * rest(i);
    const woke = follow < 0 || !price(x, follow).k, who = woke ? all : [...new Set([...prev.keys(), ...walked])]; priced += who.length;
    const known = follow >= 0 && price(x, follow).k, again = cries && !known && strangers.has(x); if (known) strangers.clear(); else strangers.add(x);
    const like = (i) => (again ? 1 : 2 ** (low - price(x, i).b));
    let low = Infinity; for (const i of who) low = Math.min(low, price(x, i).b);
    let z = 0; const joint = who.map((i) => { const j = expect(i) * like(i); z += j; return [i, j]; }), after = new Map(); let best = -1, top = -1;
    for (const [i, j] of joint) { const q = j / z; if (q > top) { top = q; best = i; } if (q > h * rest(i)) after.set(i, q); }
    steps.push({ h, like: new Map(who.map((i) => [i, like(i)])), rest: new Map(who.map((i) => [i, rest(i)])) }); for (const [i, q] of after) if ((used[i] += q) >= 1) walked.add(i);
    if (seen && best !== follow) switches++; seen++; follow = best; prev = after; tokens.push({ at: t.at, end: t.end, shares: after, woke });
  }
  let later = null; for (let k = tokens.length - 1; k >= 0; k--) {
    const now = tokens[k].shares, b = (i) => (later ? later.stay.get(i) ?? later.jump : 1); let z = 0; const s = [...now].map(([i, q]) => { const v = q * b(i); z += v; return [i, v]; });
    const { h, like, rest: r } = steps[k]; let jump = 0; for (const [i, l] of like) jump += h * r.get(i) * l * b(i);
    const stay = new Map(); let m = jump; for (const [i, l] of like) { const v = (1 - h) * l * b(i) + jump; stay.set(i, v); m = Math.max(m, v); }
    for (const [i, v] of stay) stay.set(i, v / m); later = { stay, jump: jump / m }; tokens[k].shares = s.map(([i, v]) => [i, v / z]);
  }
  return { schema: TRAIL_SCHEMA, codes: held.map((m) => m.code), tokens, priced, words: seen };
}
/** the shares across the words standing in [at, end) -> [{ code, share }], largest first */
export function sharesIn(trail, at, end) {
  let lo = 0, hi = trail.tokens.length; while (lo < hi) { const m = (lo + hi) >> 1; if (trail.tokens[m].at < at) lo = m + 1; else hi = m; }
  const s = new Map(); let k = 0; for (; lo < trail.tokens.length && trail.tokens[lo].end <= end; lo++, k++) for (const [i, q] of trail.tokens[lo].shares) s.set(i, (s.get(i) ?? 0) + q);
  return [...s].map(([i, q]) => ({ code: trail.codes[i], share: q / k })).sort((a, b) => b.share - a.share);
}
// WHERE EACH STANDS IN THE CUBE (operator·grain, kernel/cube.js). Declared, never derived; reader/tests/cube-cells.test.mjs holds it.
export const CELLS = Object.freeze({ codecTrail: "SIG·Ground", sharesIn: "SYN·Figure" });
