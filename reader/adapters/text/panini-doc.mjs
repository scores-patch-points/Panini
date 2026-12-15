// panini-doc.mjs — the Pāṇini role labels for a whole document's rows (the fold's rows: one array, sentences told apart by `s`), with the Wiktionary fallback for nouns WordNet misses.
// The fold door (the-fold/fold-door.mjs) writes them into the text-marks entry beside every other row field; readDocument adds them to the parse rows. English only: another language is a typed gap
// (`no_panini_table`), never English by default. Returns { rows, gap, summary }: rows are the same rows, each with `paniniRoles` where the labeller decided something; summary counts what it did.
import { paniniRolesOf, paniniPriors, nounClassOfLemma, PANINI_ROLES_GIVER } from "./panini-roles.mjs";
import { wiktionaryNounFallback, PANINI_WIKT_GIVER } from "./panini-wikt.mjs";

const FALLBACKS = new Map(); // one per rowsOf reader, kept for the process (the pack is opened once)
export function paniniDocRoles(rows, { stem = "eng", rowsOf = null, wiktionary = true } = {}) {
  if (!Array.isArray(rows)) return { rows, gap: { gap: "no_rows" }, summary: null };
  if (stem !== "eng") { const g = paniniRolesOf([], { stem }); return { rows, gap: g.gap ? g : null, summary: null }; }
  const pr = paniniPriors(); if (pr.gap) return { rows, gap: pr, summary: null };
  let fb = null, wiktGap = null;
  if (wiktionary && rowsOf) {
    let e = FALLBACKS.get(rowsOf); if (!e) { e = wiktionaryNounFallback({ rowsOf, nounClassOf: (w) => nounClassOfLemma(w, pr.nouns) }); FALLBACKS.set(rowsOf, e); }
    fb = e.fn; wiktGap = e.gap;
  }
  const bySentence = new Map(); rows.forEach((r, i) => { const k = r.s ?? 0; if (!bySentence.has(k)) bySentence.set(k, []); bySentence.get(k).push(i); });
  const out = rows.slice(); let labelled = 0, abstained = 0;
  for (const idx of bySentence.values()) {
    const r = paniniRolesOf(idx.map((i) => rows[i]), { stem, priors: pr, nounFallback: fb });
    if (r.gap) return { rows, gap: r, summary: null };
    for (const i of idx) { const l = r.roles.get(rows[i].id); if (!l) continue; out[i] = { ...rows[i], paniniRoles: l }; if (l.every((x) => x.status === "abstain")) abstained++; else labelled++; }
  }
  return { rows: out, gap: null, wiktionaryGap: wiktGap, summary: { labelled, abstained, giver: PANINI_ROLES_GIVER, ...(fb ? { fallback: PANINI_WIKT_GIVER } : {}) } };
}
