// layered-reader.mjs — THE READER AS KOŚAS (Sanskrit kośa, a sheath or store; the owner, 2026-12-06: "Call them kośa"): layers that come online as needed, cheapest first, each writing what it learns to the one below.
//   kośa 0 = remembered parses, kośa 1 = our parser, kośa 2 = the neural parser. The stats name them so: { kosa: { 0, 1, 2 } }.
//   0  remembered parses   a sentence read before (by the neural parser, kept in the pharos) is given back at once, nothing parsed
//   1  our parser          every other sentence, about 1 to 3 ms
//   2  Stanza              only a sentence long enough that our parser is likely wrong in it; its parse is kept (the pharos) so layer 0 has it next time
// The neural parser is NOT assumed: with none configured, layers 0 and 1 are the reader, and the stats say how many sentences would have gone up.
// DECLARED, typed in, and derived rather than set: ESCALATE_WORDS = 13, the knee of the curve "LAS against share of sentences sent up" on EWT dev (1,001 sentences), by length;
// on EWT test that sends 38% of sentences up for LAS 86.1 against 82.7 (ours) and 86.5 (Stanza alone), exploratory, 2026-12-06. English only: another language is derived from its own dev set.
export const ESCALATE_WORDS = 13;
/** violations(rows): how many things a parse says that no sentence can be: a verb with two subjects, two objects or two indirect objects, more than one root (conjuncts and appositions are other relations and do not count) */
export function violations(rows) {
  const n = new Map(); let roots = 0;
  for (const r of rows ?? []) { if (r.head === 0) roots++; const d = String(r.deprel ?? ""); if (["nsubj", "nsubj:pass", "csubj", "obj", "iobj"].includes(d)) n.set(`${r.head}|${d}`, (n.get(`${r.head}|${d}`) ?? 0) + 1); }
  const root = (rows ?? []).find((r) => r.head === 0), partRoot = root && root.upos === "VERB" && /VerbForm=(Part|Ger)/.test(root.feats ?? "") && !(rows ?? []).some((r) => r.head === root.id && (/^(nsubj|csubj|expl|aux)/.test(r.deprel ?? "")));   // regex-ok: a feature string and dependency labels
  return Math.max(0, roots - 1) + [...n.values()].filter((x) => x > 1).length + (partRoot ? 1 : 0);
}
/** mend(rows): two adjacent proper nouns that a parse made two subjects (or two objects) of one verb are one name: the second hangs on the first as a flat part. Nothing else is changed. */
export function mend(rows) {
  if (!rows?.length) return rows; const out = rows.map((r) => ({ ...r })); let changed = false;
  for (const d of ["nsubj", "nsubj:pass", "obj"]) { const by = new Map(); for (const r of out) if (r.deprel === d) (by.get(r.head) ?? by.set(r.head, []).get(r.head)).push(r);
    for (const xs of by.values()) if (xs.length === 2 && Math.abs(xs[0].id - xs[1].id) === 1 && xs.every((x) => x.upos === "PROPN")) { const [a, b] = xs[0].id < xs[1].id ? xs : [xs[1], xs[0]]; b.head = a.id; b.deprel = "flat"; changed = true; } }
  return changed ? out : rows;
}
const key = (t) => String(t ?? "").split(/\s+/).filter(Boolean).join(" ");   // regex-ok: white space only, as the parse memory keys it
export function layeredReader({ ours, stanza = null, stanzaPrefetch = null, recalled = null, cleaned = (t) => t, escalateWords = ESCALATE_WORDS, limit = 50000 }) {
  const cache = new Map(), S = { memory: 0, ours: 0, stanza: 0, stanzaFailed: 0, wouldEscalate: 0, repaired: 0, sentBack: 0 };
  const keep = (k, rows) => { if (cache.size >= limit) cache.delete(cache.keys().next().value); cache.set(k, rows); };
  // two reasons to ask the neural parser: the sentence is long enough that ours is likely wrong in it (ESCALATE_WORDS), or ours finds no predicate at all in it: a bare word, a laugh, a mark.
  // Chat-register fragments ("HAHAHA", "Onz!", an emoticon) are read by Stanza as interjections and by ours as nothing in particular (found 2026-12-06 by the other session's 120-line replay: 9 lines).
  const noPredicate = (rows) => (rows?.length ?? 0) > 0 && !rows.some((r) => r.upos === "VERB" || r.upos === "AUX");
  const wantsUp = (rows) => (rows?.length ?? 0) >= escalateWords || noPredicate(rows);
  // A parse that cannot be right is a surprise a parser does not report: one verb with two subjects, two objects, or two roots. The other parser is asked, and the reading with fewer such impossibilities stands
  // (found 2026-12-06: the neural parser read "King Leopold, alleging ..., applied" with King and Leopold both subjects of "applied", and the essay's card then handed the mouth two names).
  const byOf = new Map();   // which reading stands for a sentence kept: "ours" or "stanza"
  const pick = (a, b, aBy = "stanza", bBy = "ours") => { const m = mend(a), n = mend(b); return violations(n) < violations(m) ? { rows: n, by: bBy } : { rows: m, by: aBy }; };
  function rowsOf(text, o) {
    const c = cleaned(text, o), k = key(c); if (!k) return ours(text, o);
    if (cache.has(k)) { S.memory++; return cache.get(k); }
    const mem = recalled?.(c);
    if (mem) { if (violations(mem) === 0) { S.memory++; keep(k, mem); byOf.set(k, "stanza"); return mem; } const mine = ours(text, o), best = pick(mem, mine); if (best.by === "ours") S.repaired++; S.memory++; keep(k, best.rows); byOf.set(k, best.by); return best.rows; }
    const mine = ours(text, o);
    if (!wantsUp(mine) && violations(mine) === 0) { S.ours++; return mine; }                       // short enough and well formed: ours stands (not kept: it is cheap to read again)
    if (!stanza) { S.ours++; S.wouldEscalate++; return mine; }
    try { const up = stanza(c), best = pick(up, mine); if (best.by === "ours") S.repaired++; S.stanza++; keep(k, best.rows); byOf.set(k, best.by); return best.rows; } catch (e) { S.stanzaFailed++; S.ours++; return mine; }
  }
  /** a page's sentences: ours reads each, and the long ones that are not remembered go to the neural parser in ONE batch */
  function prefetch(texts, o) {
    if (!stanza || !stanzaPrefetch) return;
    const up = []; for (const t of texts) { const c = cleaned(t, o), k = key(c); if (!k || cache.has(k) || recalled?.(c)) continue; if (wantsUp(ours(t, o))) up.push(c); }
    if (up.length) { try { stanzaPrefetch(up); S.stanza += up.length; } catch { /* each is parsed when asked, and refused there */ } }
  }
  // SENDING A SENTENCE BACK: the meaning level (a claim that fails its check) can ask for the other layer's reading of the same sentence. choose() sets which reading stands, so the next rowsOf
  // returns it (through the caller's own role wrapper); current() says which stands now. A reading chosen this way is kept, so what a failed check taught is not forgotten.
  const chosen = new Map();
  function readingBy(text, o, by) { const c = cleaned(text, o); if (by === "ours") return mend(ours(text, o)); if (!stanza) return null; try { return mend(stanza(c)); } catch { return null; } }
  function current(text, o) { const k = key(cleaned(text, o)); return chosen.get(k) ?? byOf.get(k) ?? "ours"; }
  function choose(text, o, by) { const k = key(cleaned(text, o)), rows = readingBy(text, o, by); if (!rows) return false; keep(k, rows); chosen.set(k, by); byOf.set(k, by); S.sentBack++; return true; }
  function other(text, o) { const now = current(text, o); return now === "ours" ? "stanza" : "ours"; }
  return { rowsOf, prefetch, current, choose, other, stats: () => ({ ...S, asked: S.memory + S.ours + S.stanza, escalateWords, kosa: { 0: S.memory, 1: S.ours, 2: S.stanza } }) };
}
