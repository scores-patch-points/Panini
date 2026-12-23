// the-fold/composed-codec.mjs — NO LANGUAGE IS ASSUMED (owner, 2026-12-22: "we don't just wire in English we spin up a folded codec of our languages priors that make the
// text the least surprising"). With none declared, the codecs are composed from the text (codec-regions.mjs: a second root joins only when it pays for itself), and each
// sentence is parsed by the codec most of its own words were heard in. Names, pronouns and the cast are still read with ONE stem, the largest root: said as a gap, not hidden.
import { regionCodecs, heldRoots, holdersOf, tokensWithOffsets } from "./codec-regions.mjs";
import { codecTrail, sharesIn } from "./codec-trail.mjs"; import { models } from "./language-loop.mjs"; import { splitSentences } from "../adapters/text/spans.js";
import { isUnspacedScript } from "../adapters/text/script-segment.js";
export const COMPOSED_SCHEMA = "ComposedCodec@1";
// THE TRAIL DECIDES (owner, 2026-12-23: "folding codecs on demand as needed with activation trails"; experiments/codec-trail, HELD-OUT: right 34 times where the vote below was wrong, wrong twice where it was right).
// One language mix runs through the text (codec-trail.mjs). A grammar is loaded only when the mix reaches its language, and a sentence is parsed under the languages that have a share in it, the largest standing.
// The vote below still reads what the trail cannot: scripts without spaces, and a text no language with word counts knows better than it does not.
function walked(T, held) {
  const has = new Set(held), ms = models().filter((m) => has.has(m.code)); if (ms.length < 2) return null;   // one language to choose from is no choice
  const trail = codecTrail(T, { held: ms }), of = new Map(ms.map((m) => [m.code, m])); if (!trail.words) return null;
  const sum = new Map(); for (const t of trail.tokens) for (const [i, q] of t.shares) sum.set(trail.codes[i], (sum.get(trail.codes[i]) ?? 0) + q);
  const primary = [...sum].sort((a, b) => b[1] - a[1])[0][0], m = of.get(primary); let known = 0; for (const t of trail.tokens) if (m.knows(T.slice(t.at, t.end).normalize("NFC").toLowerCase())) known++;
  if (known * 2 < trail.words) return null;
  const codes = new Set([primary]); for (const s of splitSentences(T)) { const top = sharesIn(trail, s.offset, s.offset + s.text.length)[0]; if (top) codes.add(top.code); }
  return { trail, primary, codes: [...codes], sum };
}
async function alongTrail(T, { trail, primary: most, codes, sum }, r, load) {
  const parsers = new Map(), gaps = [], heard = []; let from = 0;
  for (const c of codes) { const p = await load(c); if (p?.rowsOf && !p.gap) parsers.set(c, p.rowsOf); else gaps.push({ gap: "no_parser", stem: c, detail: p?.gap ?? "no parser loaded" }); }
  const primary = parsers.has(most) ? most : [...parsers.keys()][0] ?? most, z = codes.reduce((a, c) => a + (sum.get(c) ?? 0), 0) || 1;
  const rowsOf = (sentence) => {
    let at = T.indexOf(sentence, from); if (at < 0) at = T.indexOf(sentence); if (at >= 0) from = at + sentence.length;
    const shares = (at >= 0 ? sharesIn(trail, at, at + sentence.length) : []).filter((x) => parsers.has(x.code)), guess = shares[0]?.code ?? primary, words = tokensWithOffsets(sentence), only = {}, ownWords = {};
    if (codes.length > 1) for (const t of words) { const h = holdersOf(t.form, codes); if (h.length === 1) { only[h[0]] = (only[h[0]] ?? 0) + 1; (ownWords[h[0]] ??= []).push(t.form); } }
    const readings = (shares.length ? shares : [{ code: primary, share: 0 }]).map((x) => ({ codec: x.code, weight: +x.share.toFixed(3), own: only[x.code] ?? 0, ownWords: ownWords[x.code] ?? [], guess: x.code === guess, rows: parsers.get(x.code)?.(sentence) ?? [] }));
    heard.push({ at, code: guess, own: only }); const rows = readings[0].rows; rows.language = guess; if (readings.length > 1) rows.readings = readings; return rows;
  };
  return { schema: COMPOSED_SCHEMA, by: "trail", roots: codes, primary, mixture: Object.fromEntries(codes.map((c) => [c, +((sum.get(c) ?? 0) / z).toFixed(3)])), regions: r.regions, rowsOf, sentences: heard, gaps };
}
/** composeCodec(text, { load }) -> ComposedCodec@1 { roots, primary, mixture, rowsOf(sentence), sentences, gaps } | null when no held codec takes a word.
 *  load(code) -> { rowsOf, gap } is the caller's parser loader (reading.js). */
export async function composeCodec(text, { load, codes = null } = {}) {
  const T = String(text ?? "").replace(/\r\n?/g, "\n"), held = codes ?? heldRoots(), walk = isUnspacedScript(T) ? null : walked(T, held), r = await regionCodecs(T, { codes: walk?.codes ?? codes });
  if (r.gap || !r.roots.length) return null;
  if (walk) return alongTrail(T, walk, r, load);
  const primary = [...r.roots].sort((a, b) => r.mixture[b] - r.mixture[a])[0], parsers = new Map(), gaps = [], heard = [];
  for (const c of r.roots) { const p = await load(c); if (p?.rowsOf && !p.gap) parsers.set(c, p.rowsOf); else gaps.push({ gap: "no_parser", stem: c, detail: p?.gap ?? "no parser loaded" }); }
  let from = 0;
  // EVERY READING IS KEPT (owner, 2026-12-22: "keep all until Penelope decides but our guessing stays on record"). Each sentence is parsed under every composed
  // codec; this read only GUESSES: the codec that holds the most words NO OTHER composed codec holds, and with no such word, or a tie, the text's largest root.
  // A word both hold, or neither holds, is no difference and casts no vote (a Russian name with French-looking accents took an English sentence to French).
  const rowsOf = (sentence) => {
    let at = T.indexOf(sentence, from); if (at < 0) at = T.indexOf(sentence);
    if (at >= 0) from = at + sentence.length;
    const words = tokensWithOffsets(sentence), only = {}, held = {}, ownWords = {};
    for (const t of words) { const h = holdersOf(t.form, r.roots); for (const c of h) held[c] = (held[c] ?? 0) + 1; if (h.length === 1) { only[h[0]] = (only[h[0]] ?? 0) + 1; (ownWords[h[0]] ??= []).push(t.form); } }
    // a stretch written without spaces is no one word any table holds: it votes with the words the regions cut it into
    if (at >= 0 && isUnspacedScript(sentence)) for (const t of r.tokens) if (t.at >= at && t.end <= at + sentence.length && t.known && isUnspacedScript(t.form)) { held[t.codec] = (held[t.codec] ?? 0) + 1; only[t.codec] = (only[t.codec] ?? 0) + 1; }
    const order = [...r.roots].sort((a, b) => (only[b] ?? 0) - (only[a] ?? 0) || (b === primary) - (a === primary));
    const guess = parsers.has(order[0]) ? order[0] : primary;
    const readings = [...parsers.keys()].map((c) => ({ codec: c, weight: words.length ? +((held[c] ?? 0) / words.length).toFixed(3) : 0, own: only[c] ?? 0, ownWords: ownWords[c] ?? [], guess: c === guess, rows: parsers.get(c)(sentence) ?? [] }));
    heard.push({ at, code: guess, own: only });
    const rows = readings.find((x) => x.guess)?.rows ?? [];
    rows.language = guess;
    if (readings.length > 1) rows.readings = readings;
    return rows;
  };
  return { schema: COMPOSED_SCHEMA, roots: r.roots, primary, mixture: r.mixture, regions: r.regions, rowsOf, sentences: heard, gaps };
}

// WHERE EACH STANDS IN THE CUBE (operator·grain, kernel/cube.js). Declared, never derived; reader/tests/cube-cells.test.mjs holds it.
export const CELLS = Object.freeze({ composeCodec: "SYN·Figure" });
