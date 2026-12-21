// carry-givers.js — THE SPEAKER OF A QUOTATION, CARRIED TO THE SENTENCES INSIDE IT. (Owner, 2026-12-20: an "I" that nothing re-defines stays the same; the speaker holds until a quotation or a tag changes it.)
// Panini's own speaker code (adapters/text/speakers.js: the tag beside the quotation, the same paragraph, turns, who was addressed) names who says each quotation; this only hangs that on the
// giver ladder of the sentences it covers, ABOVE what the sentence's own frames gave, and says it is a carried guess. Nothing is overwritten: the ladder keeps every rung it had.
// TYPED GAPS: a speaker the cast did not admit stays unnamed; turns and carrying are guesses (the speaker code says which in `via`); only double quotation marks are read.
import { readFileSync } from "node:fs";
import { quotesOf, speakerReferents } from "../adapters/text/speakers.js";

let table = null;
/** the measured track record of each cue for naming a speaker (tables/cue-record.json, measured in tekne). env PANINI_BASIS_RECORD names another file, or "off" for none (a typed gap: the name is offered with no record). */
export function basisRecords() {
  const f = process.env.PANINI_BASIS_RECORD; if (f === "off") return null;
  table ??= JSON.parse(readFileSync(f || new URL("../../tables/cue-record.json", import.meta.url), "utf8")); return table;
}
const nameOf = (ref) => String(ref).split(":").pop().split("_").join(" ");
/** w: a readDocument result (eot, cast, givers). Returns w.givers with the quotation's speaker added where one is named. rowsOf is the parser, handed in, for who was addressed. */
export function carryGivers(text, w, { rowsOf = null } = {}) {
  if (!w?.givers?.length || !w.eot?.length) return w?.givers ?? [];
  const sp = speakerReferents(text, w, { carry: true, turns: true, ...(rowsOf ? { addressed: rowsOf } : {}) }), qs = quotesOf(text);
  return w.givers.map((g, i) => {
    const from = w.eot[i].offset;
    // only a sentence that STARTS inside a quotation is the speaker's; narration that merely holds one is not
    const k = qs.findIndex((q) => q.open <= from && from <= q.close), said = k >= 0 ? sp.said[k] : null;
    // plain turn-taking (the other of the last two) was right 0 of 7 over two fresh draws: left unnamed (NOTURN-PREREG.md); turns from who was addressed stay
    if (!said?.ref || said.via === "turn") return g;
    return { ...g, ladder: [...g.ladder, { rung: 4, who: nameOf(said.ref), basis: `says the quotation here (${said.via}): a carried guess`, person: null, carried: true, possible: true, cue: said.via, record: basisRecords()?.[said.via] ?? null }] };
  });
}
