// the-fold/codec-trail.mjs — THE CODEC AS A MIX THAT MOVES (owner, 2026-12-23: "part of the problem is treating codecs as discrete, when really it should be more fluid, folding codecs on demand as needed with
// activation trails"). One expectation runs through the whole text, a share for every held language, moved by each word and never reset (the sticky mix of reading/codec-mix.mjs, the word costs of language-loop.mjs).
//   ON DEMAND   only the languages with a live trail are priced. A word the followed language does not know wakes all the others for that word; whoever gains by it stays awake.
//   FADING      a language is awake while its share is above what a resting language is given anyway (rate of change x its resting share, both counted from the stream). Below that its trail is gone and it sleeps.
// What a stretch is read as is where the shares sit across its words, so a name in passing moves it a little and a passage moves it over. It says shares; choosing one parser for a sentence is still a discrete step,
// taken by the caller. NOT DONE: parsing one sentence under a mix of grammars; languages with a parser but no word counts; scripts without spaces. EXPLORATORY until experiments/codec-trail is scored.
import { models, ASSUMED_SHARE } from "./language-loop.mjs";
import { tokensWithOffsets } from "./codec-regions.mjs";
export const TRAIL_SCHEMA = "CodecTrail@1";
/** codecTrail(text, { held, home }) -> { codes, tokens: [{ at, end, shares: [[code index, share]], woke }], priced, words } ; `home` = the language expected at the start, or null for none */
export function codecTrail(text, { held = models(), home = null } = {}) {
  const T = String(text ?? ""), n = held.length, h0 = held.findIndex((m) => m.code === home), rest = held.map((_, i) => (h0 < 0 ? 1 / n : i === h0 ? ASSUMED_SHARE : (1 - ASSUMED_SHARE) / (n - 1)));
  const cost = new Map(), price = (x, i) => { let r = cost.get(x); if (!r) cost.set(x, (r = new Array(n))); return (r[i] ??= { b: held[i].bits(x), k: held[i].knows(x) }); }, all = held.map((_, i) => i);
  let prev = new Map(all.map((i) => [i, rest[i]])), switches = 0, seen = 0, priced = 0, follow = -1; const tokens = [];
  for (const t of tokensWithOffsets(T)) {
    const x = t.form.normalize("NFC").toLowerCase(), h = (switches + 1) / (seen + 2), expect = (i) => (1 - h) * (prev.get(i) ?? 0) + h * rest[i];
    const woke = follow < 0 || !price(x, follow).k, who = woke ? all : [...prev.keys()]; priced += who.length;
    let low = Infinity; for (const i of who) low = Math.min(low, price(x, i).b);
    let z = 0; const joint = who.map((i) => { const j = expect(i) * 2 ** (low - price(x, i).b); z += j; return [i, j]; }), after = new Map(); let best = -1, top = -1;
    for (const [i, j] of joint) { const q = j / z; if (q > top) { top = q; best = i; } if (q > h * rest[i]) after.set(i, q); }
    if (seen && best !== follow) switches++; seen++; follow = best; prev = after; tokens.push({ at: t.at, end: t.end, shares: [...after], woke });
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
