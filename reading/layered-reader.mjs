// layered-reader.mjs — THE READER AS KOŚAS (Sanskrit kośa, a sheath or store; the owner, 2026-12-06: "Call them kośa"): layers that come online as needed, cheapest first, each writing what it learns to the one below.
//   kośa 0 = remembered parses, kośa 1 = our parser, kośa 2 = the neural parser. The stats name them so: { kosa: { 0, 1, 2 } }.
//   0  remembered parses   a sentence read before (by the neural parser, kept in the pharos) is given back at once, nothing parsed
//   1  our parser          every other sentence, about 1 to 3 ms
//   2  Stanza              only a sentence long enough that our parser is likely wrong in it; its parse is kept (the pharos) so layer 0 has it next time
// The neural parser is NOT assumed: with none configured, layers 0 and 1 are the reader, and the stats say how many sentences would have gone up.
// DECLARED, typed in, and derived rather than set: ESCALATE_WORDS = 13, the knee of the curve "LAS against share of sentences sent up" on EWT dev (1,001 sentences), by length;
// on EWT test that sends 38% of sentences up for LAS 86.1 against 82.7 (ours) and 86.5 (Stanza alone), exploratory, 2026-12-06. English only: another language is derived from its own dev set.
export const ESCALATE_WORDS = 13;
const key = (t) => String(t ?? "").split(/\s+/).filter(Boolean).join(" ");   // regex-ok: white space only, as the parse memory keys it
export function layeredReader({ ours, stanza = null, stanzaPrefetch = null, recalled = null, cleaned = (t) => t, escalateWords = ESCALATE_WORDS, limit = 50000 }) {
  const cache = new Map(), S = { memory: 0, ours: 0, stanza: 0, stanzaFailed: 0, wouldEscalate: 0 };
  const keep = (k, rows) => { if (cache.size >= limit) cache.delete(cache.keys().next().value); cache.set(k, rows); };
  // two reasons to ask the neural parser: the sentence is long enough that ours is likely wrong in it (ESCALATE_WORDS), or ours finds no predicate at all in it: a bare word, a laugh, a mark.
  // Chat-register fragments ("HAHAHA", "Onz!", an emoticon) are read by Stanza as interjections and by ours as nothing in particular (found 2026-12-06 by the other session's 120-line replay: 9 lines).
  const noPredicate = (rows) => (rows?.length ?? 0) > 0 && !rows.some((r) => r.upos === "VERB" || r.upos === "AUX");
  const wantsUp = (rows) => (rows?.length ?? 0) >= escalateWords || noPredicate(rows);
  function rowsOf(text, o) {
    const c = cleaned(text, o), k = key(c); if (!k) return ours(text, o);
    if (cache.has(k)) { S.memory++; return cache.get(k); }
    const mem = recalled?.(c); if (mem) { S.memory++; keep(k, mem); return mem; }
    const mine = ours(text, o);
    if (!wantsUp(mine)) { S.ours++; return mine; }                       // short enough: ours stands (not kept: it is cheap to read again)
    if (!stanza) { S.ours++; S.wouldEscalate++; return mine; }
    try { const up = stanza(c); S.stanza++; keep(k, up); return up; } catch (e) { S.stanzaFailed++; S.ours++; return mine; }
  }
  /** a page's sentences: ours reads each, and the long ones that are not remembered go to the neural parser in ONE batch */
  function prefetch(texts, o) {
    if (!stanza || !stanzaPrefetch) return;
    const up = []; for (const t of texts) { const c = cleaned(t, o), k = key(c); if (!k || cache.has(k) || recalled?.(c)) continue; if (wantsUp(ours(t, o))) up.push(c); }
    if (up.length) { try { stanzaPrefetch(up); S.stanza += up.length; } catch { /* each is parsed when asked, and refused there */ } }
  }
  return { rowsOf, prefetch, stats: () => ({ ...S, asked: S.memory + S.ours + S.stanza, escalateWords, kosa: { 0: S.memory, 1: S.ours, 2: S.stanza } }) };
}
