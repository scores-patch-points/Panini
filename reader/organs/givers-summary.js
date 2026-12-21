// givers-summary.js — WHAT THE LOG HOLDS OF THE GIVER LADDER. A read computes who gives each sentence (organs/givers.js, carry-givers.js); until now that was thrown away when the read returned, so nothing that
// reads the log, her inner-state view included, could ever see it. This is the compact form written into the read's own entry: only sentences with a giver beyond the text, capped, each row
// [sentence, rung, who, person, and for a carried speaker its cue and the record [[right, of], ...] of that cue]. The ladder itself is not rewritten and nothing is concluded here.
export const MAX_ROWS = 120;
export function giversSummary(w) {
  const all = w?.givers; if (!Array.isArray(all)) return null;
  const rows = [];
  all.forEach((g, i) => {
    const t = g?.ladder?.at(-1); if (!t || !(t.rung >= 1)) return;
    if (rows.length < MAX_ROWS) rows.push([i, t.rung, t.who ?? null, t.person ?? null, ...(t.carried ? [t.cue ?? null, Array.isArray(t.record) ? t.record.map((r) => [r.right, r.of]) : null] : [])]);
  });
  return { sentences: all.length, withGiver: rows.length, rows };
}
