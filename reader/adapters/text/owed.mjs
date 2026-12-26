// owed.mjs: WHAT A DOING OWES (2026-12-25). For one doing of a parse, how strongly each slot is expected to be filled: a counted share with the steps behind it, never a list of slots a doing "takes".
// One recipe for every language; no language and no word is named here. The table is handed in (scripts/build-owed.mjs makes it); with none, the answer is a typed gap.
//   doingKey(head, kids)       what the reader sees of a doing: its word; its form (helpers by word, verb form, voice, the relation it hangs by); the coarse form (no helpers). NEVER a filler, nor an
//                              expletive, which can be a filler's double ("lo vio a Juan").
//   slotStates(rows, id, can)  what is there: each slot "1" filled, "0" empty, "?" cannot tell (a filled place with no name could be it; the trees or the reader never name it here)
//   owed(table, stem, key)     { slot: { share, form, adds, n, steps } }: log-odds(share) = log-odds(the slot in this form) + what this doing adds
// Expecting and being empty are two things: nothing here looks at what is filled.
import { KARAKAS } from "./karaka-total.mjs";
export const SLOTS = KARAKAS;
export const TIES = Object.freeze(["subject", "object", "second-object", "oblique", "clause-object", "clause-beside"]);
export const TIE_OF = Object.freeze({ nsubj: "subject", csubj: "subject", obj: "object", iobj: "second-object", obl: "oblique", ccomp: "clause-object", xcomp: "clause-object", advcl: "clause-beside" });
const baseOf = (d) => { const s = String(d ?? ""), i = s.indexOf(":"); return i < 0 ? s : s.slice(0, i); };
const attr = (feats, key) => { if (!feats || feats === "_") return "-"; for (const p of String(feats).split("|")) { const i = p.indexOf("="); if (i > 0 && p.slice(0, i) === key) return p.slice(i + 1); } return "-"; };
const low = (r) => String(r?.lemma && r.lemma !== "_" ? r.lemma : r?.form ?? "").toLowerCase();
/** the raw tie of a word to its doing, or null: the relation alone, no slot named */
export const tieOf = (r) => TIE_OF[baseOf(r.deprel)] ?? null;
export const isDoing = (r) => r?.upos === "VERB";

export function doingKey(head, kids) {
  const helpers = kids.filter((c) => baseOf(c.deprel) === "aux" || baseOf(c.deprel) === "cop").map((c) => `${c.deprel}=${low(c)}`).sort().join("+") || "-";
  const coarse = `${attr(head.feats, "VerbForm")}|${attr(head.feats, "Voice")}|${baseOf(head.deprel)}`;
  return { word: low(head), form: `${helpers}|${coarse}`, coarse };
}
const passiveChild = (kids) => kids.some((c) => String(c.deprel ?? "").endsWith(":pass"));

/** `can`: { named: Set of slots this source ever names, passives: does it ever mark a passive }. Rows must be labelled (karakaRows). */
export function slotStates(rows, id, can) {
  const kids = rows.filter((r) => r.head === id && baseOf(r.deprel) !== "conj"), filled = new Set(kids.map((k) => k.karaka).filter(Boolean)), unnamed = kids.some((k) => k.panini === "kāraka");
  const has = (b) => kids.some((k) => baseOf(k.deprel) === b), pass = passiveChild(kids), voiceUnknown = !can.passives && (has("nsubj") || has("csubj")) && !has("obj");
  const slots = {};
  for (const s of SLOTS) {
    const core = s === "kartṛ" || s === "karman";
    slots[s] = core && voiceUnknown ? "?" : filled.has(s) ? "1" : !can.named.has(s) ? "?" : unnamed && (s === "kartṛ" ? pass || !filled.has(s) && !has("nsubj") && !has("csubj") : s !== "karman") ? "?" : "0";
  }
  const seen = new Set(kids.map(tieOf).filter(Boolean)), ties = Object.fromEntries(TIES.map((t) => [t, seen.has(t) ? "1" : "0"]));
  return { slots, ties };
}

export const logit = (p) => Math.log(p / (1 - p)), sigmoid = (x) => 1 / (1 + Math.exp(-x));
export const clamp = (p) => Math.min(1 - 1e-5, Math.max(1e-5, p));   // a declared floor: no share is ever nought or one
/** the slot in this form, backed off all languages -> this language -> coarse form -> form (Witten-Bell, as karaka-total.mjs passiveShare) */
export function formShare(T, stem, key, slot, steps = null) {
  const L = T.languages[stem]; let p = (L ? null : T.allCoarse?.[key.coarse]?.[slot]) ?? T.all[slot] ?? 0.5; steps?.push(["all languages", p]);   // a language with no counts: this form, all languages
  if (L) for (const [name, c] of [["language", L.slot[slot]], ["coarse form", L.coarse[key.coarse]?.[slot]], ["form", L.form[key.form]?.[slot]]]) { if (!c) continue; const [y, n] = c, k = (y > 0) + (y < n); p = (y + k * p) / (n + k); steps?.push([name, p, y, n]); }
  return clamp(p);
}
/** what each slot is owed by this doing. A doing never met adds what doings met once add: back-off, never "nothing owed" */
export function owed(T, stem, key) {
  if (!T) return { gap: "no_owed_table" };
  const D = T.languages[stem]?.doing?.[key.word] ?? null, out = {};
  for (const slot of T.slots) { const steps = [], f = formShare(T, stem, key, slot, steps), i = T.slots.indexOf(slot), adds = D ? D.adds[i] : T.languages[stem] ? T.unseen[i] : 0, share = sigmoid(logit(f) + adds); out[slot] = { share, form: f, adds, n: D?.n ?? 0, steps }; }
  return out;
}
/** an unfilled slot: how surprising not seeing it is, the chance the reader missed it, and the chance it is truly empty. e: the expectation; m: how often the reader misses this slot when it is there */
export function notSeen(e, m) { const p = 1 - e + e * m; return { surprise: -Math.log2(p), missed: (e * m) / p, empty: (1 - e) / p }; }
/** how often the reader shows no filler of this slot where the trees have one, backed off slot -> language -> coarse form (counted on select, never on sentences its parsers learned from) */
export function missRate(T, stem, key, slot) { const i = T.slots.indexOf(slot); let p = 0.5; for (const k of [`${i}`, `${i}|${stem}`, `${i}|${stem}|${key.coarse}`]) { const q = T.miss?.[k]; if (!q) continue; const z = (q[0] > 0) + (q[0] < q[1]); p = (q[0] + z * p) / (q[1] + z); } return p; }
