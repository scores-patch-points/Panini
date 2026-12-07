// layered-reader.mjs — THE READER AS A GROUND–FIGURE–PATTERN HELIX (was "kośa", the owner's Sanskrit for a sheath; renamed 2026-12-06 once the loops
// were seen as the re-grounding, not as layers). One turn of the helix is the owner's eoHelix: a recurring figure compiles into a new ground, re-ground never stream.
//   ground   what is already re-grounded — a sentence read before (by the neural parser, kept in the pharos) is given back at once, nothing parsed. Possible, witnessed from below.
//   figure   the reading that stands against the ground — our parser first (about 1 to 3 ms); the neural parser is asked only where the figure is likely wrong. Probable, share from above.
//   pattern  the attention that re-grounds — a long or ill-formed sentence is re-read by the neural parser, and what it reads is kept (the pharos) so the ground has it next time;
//            where the neural reading beats ours, that is a correction (loop 2, trains ours) and an outcome (loop 5, re-derives the line). The line IS where possibility meets probability.
// The stats name the phases { gfp: { ground, figure, pattern } }; { kosa: {0,1,2} } is kept as the old name. The neural parser is NOT assumed: with none configured,
// ground and figure are the reader, and the stats say how many sentences would have gone up.
// DECLARED, typed in, and derived rather than set: ESCALATE_WORDS = 13, the knee of the curve "LAS against share of sentences sent up" on EWT dev (1,001 sentences), by length;
// on EWT test that sends 38% of sentences up for LAS 86.1 against 82.7 (ours) and 86.5 (Stanza alone), exploratory, 2026-12-06. English only: another language is derived from its own dev set.
// NOT RECONCILED: the message of the commit that added this (a5f9c89) states LAS 82.9 / 77.5 / 83.2 for the same test; which scorer gave which figures is not recorded, so quote neither until it is rerun.
// The line is LEARNED where the reader has logged outcomes (loop 5): see escalateWordsFrom. ESCALATE_WORDS stands as the declared default until the record is thick enough to move it.
export const ESCALATE_WORDS = 13;
// a verb has ONE subject, whatever its kind: an ordinary and a passive (or clausal) subject on one verb fill the same slot. `nsubj:outer` and `csubj:outer` are the outer clause's, a different slot.
const SLOT = new Map([["nsubj", "subject"], ["nsubj:pass", "subject"], ["csubj", "subject"], ["csubj:pass", "subject"], ["obj", "obj"], ["iobj", "iobj"]]);
/** violations(rows): how many things a parse says that no sentence can be: a verb with two subjects, two objects or two indirect objects, more than one root (conjuncts and appositions are other relations and do not count) */
export function violations(rows) {
  const n = new Map(); let roots = 0;
  for (const r of rows ?? []) { if (r.head === 0) roots++; const slot = SLOT.get(String(r.deprel ?? "")); if (slot) n.set(`${r.head}|${slot}`, (n.get(`${r.head}|${slot}`) ?? 0) + 1); }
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
/**
 * LOOP 5: the escalation line, learned from what the reader logged. An outcome is { words, oursWrong }: how long the sentence was
 * (the parse's length, the measure wantsUp draws the line on) and whether OUR parser was the one that read it wrong there (Stanza beat
 * it on violations, or the meaning level sent it back to Stanza). The line is derived, never set: a length is in the failing tail when
 * it holds a REAL failure and, with the smallest uniform prior (one right and one wrong imagined, as outcomes.mjs), its wrong-rate
 * stands above the record's own base rate; the tail is the run of failing lengths that reaches the longest one seen. A length counts
 * only from its second sighting (one sighting swings the rate the full width of the prior). With no such tail the declared default
 * (ESCALATE_WORDS, the EWT-dev knee) stands.
 * THE IMAGINED FAILURE IS NOT EVIDENCE (found 2026-12-07): without the real-failure condition, a record with no failure at all put every
 * rarely seen length "above base" and the line fell to the shortest length seen, sending every sentence up.
 * THE LINE NEVER RISES ABOVE THE ONE IT WAS GIVEN: the reader learns whether ours was wrong mostly on sentences it sent up, so a
 * raised line would not see below itself again and could not come back down. TYPED GAP: raising it needs a probe of sentences below
 * the line, which is not built.
 */
export function escalateWordsFrom(outcomes, { prior = ESCALATE_WORDS } = {}) {
  const by = new Map();
  for (const o of outcomes ?? []) { const w = o?.words; if (!Number.isInteger(w) || w < 1) continue; const b = by.get(w) ?? { wrong: 0, total: 0 }; b.total++; if (o.oursWrong) b.wrong++; by.set(w, b); }
  const lens = [...by.keys()].filter((w) => by.get(w).total >= 2).sort((a, b) => a - b);
  if (!lens.length) return prior;
  let wrong = 0, total = 0; for (const w of lens) { const b = by.get(w); wrong += b.wrong; total += b.total; }
  const base = (wrong + 1) / (total + 2);
  let line = prior;
  for (let i = lens.length - 1; i >= 0; i--) { const w = lens[i], b = by.get(w); if (b.wrong === 0 || (b.wrong + 1) / (b.total + 2) <= base) break; line = w; }
  return Math.min(line, prior);
}
const key = (t) => String(t ?? "").split(/\s+/).filter(Boolean).join(" ");   // regex-ok: white space only, as the parse memory keys it
export function layeredReader({ ours, stanza = null, stanzaPrefetch = null, recalled = null, cleaned = (t) => t, escalateWords = ESCALATE_WORDS, limit = 50000, onOutcome = null, onCorrection = null }) {
  const cache = new Map(), S = { memory: 0, ours: 0, stanza: 0, stanzaFailed: 0, wouldEscalate: 0, repaired: 0, sentBack: 0, oursWrong: 0, corrections: 0 };
  const outcomes = [];
  /** note(o): file an outcome (loop 5) — kept in the reader and handed to the caller, so the caller's own role wrapper can write it to the pharos */
  const note = (o) => { outcomes.push(o); if (o.oursWrong) S.oursWrong++; if (onOutcome) onOutcome(o); };
  // LOOP 2 (Stanza's corrections teach ours): where the neural parser read a sentence and our parser got it wrong, the sentence and the standing (neural) parse
  // are one training row for our parser. Kept here and handed to the caller the same way as an outcome; nothing is trained inside the reader.
  const corrections = [];
  const correct = (c) => { corrections.push(c); S.corrections++; if (onCorrection) onCorrection(c); };
  const keep = (k, rows) => { if (cache.size >= limit) cache.delete(cache.keys().next().value); cache.set(k, rows); };
  // two reasons to ask the neural parser: the sentence is long enough that ours is likely wrong in it (ESCALATE_WORDS), or ours finds no predicate at all in it: a bare word, a laugh, a mark.
  // Chat-register fragments ("HAHAHA", "Onz!", an emoticon) are read by Stanza as interjections and by ours as nothing in particular (found 2026-12-06 by the other session's 120-line replay: 9 lines).
  const noPredicate = (rows) => (rows?.length ?? 0) > 0 && !rows.some((r) => r.upos === "VERB" || r.upos === "AUX");
  const wantsUp = (rows) => (rows?.length ?? 0) >= escalateWords || noPredicate(rows);
  // A parse that cannot be right is a surprise a parser does not report: one verb with two subjects, two objects, or two roots. The other parser is asked, and the reading with fewer such impossibilities stands
  // (found 2026-12-06: the neural parser read "King Leopold, alleging ..., applied" with King and Leopold both subjects of "applied", and the essay's card then handed the mouth two names).
  const byOf = new Map();   // which reading stands for a sentence kept: "ours" or "stanza"
  const pick = (a, b, aBy = "stanza", bBy = "ours") => { const m = mend(a), n = mend(b), vM = violations(m), vN = violations(n); return { rows: vN < vM ? n : m, by: vN < vM ? bBy : aBy, oursWrong: vN > vM }; };
  function rowsOf(text, o) {
    const c = cleaned(text, o), k = key(c); if (!k) return ours(text, o);
    if (cache.has(k)) { S.memory++; return cache.get(k); }
    const mem = recalled?.(c);
    if (mem) { if (violations(mem) === 0) { S.memory++; keep(k, mem); byOf.set(k, "stanza"); return mem; } const mine = ours(text, o), best = pick(mem, mine); if (best.by === "ours") S.repaired++; S.memory++; keep(k, best.rows); byOf.set(k, best.by); return best.rows; }
    const mine = ours(text, o);
    if (!wantsUp(mine) && violations(mine) === 0) { S.ours++; return mine; }                       // short enough and well formed: ours stands (not kept: it is cheap to read again)
    if (!stanza) { S.ours++; S.wouldEscalate++; return mine; }
    try { const up = stanza(c), best = pick(up, mine); if (best.by === "ours") S.repaired++; S.stanza++; keep(k, best.rows); byOf.set(k, best.by); note({ words: (mine?.length ?? 0), oursWrong: best.oursWrong }); if (best.oursWrong) correct({ text: c, rows: best.rows }); return best.rows; } catch (e) { S.stanzaFailed++; S.ours++; return mine; }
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
  function choose(text, o, by) { const c = cleaned(text, o), k = key(c), was = byOf.get(k) ?? "ours", rows = readingBy(text, o, by); if (!rows) return false; keep(k, rows); chosen.set(k, by); byOf.set(k, by); S.sentBack++; if (by !== was) { note({ words: (ours(text, o)?.length ?? 0), oursWrong: was === "ours" }); if (was === "ours") correct({ text: c, rows }); } return true; }
  function other(text, o) { const now = current(text, o); return now === "ours" ? "stanza" : "ours"; }
  /** fold(): one turn of the helix, as the two re-groundings this reader has logged. `ground` is what compiles into the next ground (Stanza's corrections, to train ours);
   *  `line` is the pattern re-derived from the outcomes (the escalation line, learned). Nothing is written or trained inside the reader: the caller persists these. */
  const fold = () => ({ ground: [...corrections], line: escalateWordsFrom(outcomes, { prior: escalateWords }) });
  return { rowsOf, prefetch, current, choose, other, fold, outcomes: () => [...outcomes], corrections: () => [...corrections], stats: () => ({ ...S, asked: S.memory + S.ours + S.stanza, escalateWords, gfp: { ground: S.memory, figure: S.ours + S.stanza, pattern: S.corrections + S.sentBack }, kosa: { 0: S.memory, 1: S.ours, 2: S.stanza } }) };
}
