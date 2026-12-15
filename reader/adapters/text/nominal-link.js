// nominal-link.js — DOES THIS COMMON NOUN REFER BACK, OR START SOMETHING NEW? The owner (2026-11-24): "Yes, build it": the noun-phrase rung, from the read's OWN rows.
// The read's opt-in `admitNominals` made every heard common noun a being and clustered by SURFACE STRING, which the referent rule forbids ("the door" twice is often two doors). eval/chat-register/nominal-heads.mjs and
// nominal-link.mjs measured it on gold coreference: linking a repeated noun to the last mention of the same head is right 43% of the time over every common-noun mention (57% over definite descriptions); a model
// of ANAPHORICITY over generic features is right 70% (over every common noun, above one half; calibrated), 77% over definites. The features, all from the parse and nothing from a word list:
//   the distance in sentences to the last mention of that head (log), whether that mention was indefinite ("a man", then "the man"), whether the noun has a post-modifier (nmod / acl: "the president of France" is rarely
//   anaphoric), how many earlier mentions the being has (log), the determiner class of this mention from the reader's marks (definite / indefinite / demonstrative / other incl. possessives; bare is the baseline), and a constant for "one being has this head"
//   (true by construction in a string-clustered being, as in the evaluation the weights were measured on). A logistic model; a mention LINKS to the being when its probability is above one half (the point where a link is more
//   likely than not; not a tuned number), else it starts a NEW referent of the same noun. The weights are LEARNED (scripts/build-nominal-anaphoricity.mjs from gold coreference, with the licence of every corpus read from its
//   README and non-commercial ones kept out) and carried with their provenance and their measured held-out precision and calibration.
// Pure: the weights and the rows are injected. English only (the weights are English and the determiner marks are English's); another language is a typed gap, never an English guess.
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
import { libraryFile } from "../../the-fold/prior-source.mjs";
const HERE = path.dirname(fileURLToPath(import.meta.url));
export const WEIGHTS_FILE = libraryFile("native", "adapters", "text", "anaphoricity", "nominal-weights.json");
export const FEATURE_NAMES = Object.freeze(["bias", "log(1 + sentences back)", "the last same-head mention was indefinite", "post-modifier (nmod / acl)", "log(1 + earlier mentions of the being)", "one being has this head (constant here)", "determiner: the", "determiner: a / an", "determiner: this / that / these / those", "determiner: other (possessive and the rest); bare is the baseline"]);
/** loadNominalWeights(file) -> the NominalLink@1 table, or null (a typed gap: the caller says the rung has no weights, it does not link without saying so) */
export function loadNominalWeights(file = WEIGHTS_FILE) { try { const j = JSON.parse(fs.readFileSync(file, "utf8")); return j?.schema === "NominalLink@1" && j.weights?.length === FEATURE_NAMES.length ? j : null; } catch { return null; } }
const rowsHeadOf = (rows, id) => rows.find((r) => r.id === id) ?? null;
/** headRowOfSpan(rows, relStart, surface) -> the row of the mention's head noun: the row whose form is the mention's surface, nearest the mention's offset in the sentence; null when none matches */
export function headRowOfSpan(rows, relStart, surface) {
  const want = String(surface ?? "").toLowerCase().replace(/[.,;:!?)"”’']+$/u, "").trim(); let best = null, dist = Infinity;   // regex-ok: trailing punctuation a cast span can carry ("said Pierre.")
  for (const r of rows ?? []) { if (String(r.form ?? "").toLowerCase() !== want) continue; const d = Math.abs((r.start ?? 0) - relStart); if (d < dist) { best = r; dist = d; } }
  return best;
}
// THE DETERMINER CLASS comes from the reader's marks (UD features on the determiner row: Definite=Def | Ind, PronType=Dem), not from a list of words: 1 definite, 2 indefinite, 3 demonstrative, 4 any other determiner or possessor, 0 none.
const featOf = (row, key) => { for (const kv of String(row?.feats ?? "").split("|")) { const i = kv.indexOf("="); if (i > 0 && kv.slice(0, i) === key) return kv.slice(i + 1); } return null; };
const detClassOf = (rows, head) => {
  const d = rows.find((r) => r.head === head.id && (r.deprel === "det" || r.deprel === "nmod:poss") && (r.upos === "DET" || r.upos === "PRON" || r.upos === "PROPN")); if (!d) return 0;
  if (featOf(d, "Definite") === "Def") return 1; if (featOf(d, "Definite") === "Ind") return 2; if (featOf(d, "PronType") === "Dem") return 3; return 4;
};
/**
 * featuresOf({ rows, head, sentence, prev, k }) -> { dc, x }
 *   rows      the sentence's rows (UD: id, form, upos, feats, head, deprel); head the row of the head noun; sentence this sentence's index
 *   prev      { sentence, dc } the last earlier mention of the being (its sentence index and determiner class), or null; k how many earlier mentions the being has
 */
export function featuresOf({ rows, head, sentence, prev = null, k = 0 }) {
  const dc = detClassOf(rows, head), post = rows.some((r) => r.head === head.id && r.id > head.id && (r.deprel === "nmod" || r.deprel === "acl" || String(r.deprel).startsWith("acl:") || String(r.deprel).startsWith("nmod:") && r.deprel !== "nmod:poss"));
  return { dc, x: [1, Math.log(1 + (sentence - (prev?.sentence ?? sentence))), prev && prev.dc === 2 ? 1 : 0, post ? 1 : 0, Math.log(1 + k), 1, dc === 1 ? 1 : 0, dc === 2 ? 1 : 0, dc === 3 ? 1 : 0, dc === 4 ? 1 : 0] };
}
/** makeNominalLinker({ table }) -> { missing, probability(x), links(x, level = 0.5) } */
export function makeNominalLinker({ table = loadNominalWeights() } = {}) {
  const w = table?.weights ?? null, probability = (x) => 1 / (1 + Math.exp(-x.reduce((z, v, i) => z + v * w[i], 0)));
  return { missing: !table, table, probability: (x) => (w ? probability(x) : null), links: (x, level = 0.5) => (w ? probability(x) > level : false) };
}
/**
 * splitNominalBeings({ cast, text, sentences, parsed, linker }) -> { cast, gaps, changed }
 *   cast       the read's cast rows ({ ref, surface, allSurfaces, mentionSpans: [[a, b], ...] in the text's offsets, standing })
 *   sentences  [{ text, offset, order }] (offset in the text's own coordinates); parsed [{ order, rows | null }] the read's rows per sentence
 * A NOMINAL being is one whose surface does not begin with a capital (the heard tier admitted by admitNominals). Its mentions, in order: the first starts it; each later mention links to the being when the model says
 * so, else it starts a new referent (ref `<ref>#<n>`, the same surface, its own spans). A mention whose sentence has no rows, or whose head the rows do not show, keeps the string link (and is counted in a gap).
 */
export function splitNominalBeings({ cast, text, sentences, parsed, linker }) {
  const gaps = []; if (!linker || linker.missing) return { cast, gaps: [{ gap: "nominal_link_no_weights", detail: "native/adapters/text/anaphoricity/nominal-weights.json has not been built (scripts/build-nominal-anaphoricity.mjs)" }], changed: 0 };
  if (!(parsed ?? []).some((p) => p?.rows)) return { cast, gaps: [{ gap: "nominal_link_needs_rows", detail: "the read was not handed a parser: nominal beings stay clustered by surface string" }], changed: 0 };
  const sentOf = (a) => { let lo = 0, hi = sentences.length - 1, best = 0; while (lo <= hi) { const m = (lo + hi) >> 1; if ((sentences[m].offset ?? 0) <= a) { best = m; lo = m + 1; } else hi = m - 1; } return best; };
  const out = []; let changed = 0, unrowed = 0;
  for (const c of cast) {
    const nominal = !/^\p{Lu}/u.test(String(c.surface ?? "")), spans = [...(c.mentionSpans ?? [])].sort((x, y) => x[0] - y[0]);   // regex-ok: a capital letter test on a surface, to tell the heard tier from a name
    if (!nominal || spans.length < 2) { out.push(c); continue; }
    const groups = [[]]; let prev = null, k = 0;
    for (const [a, b] of spans) {
      const si = sentOf(a), rows = parsed?.[si]?.rows, head = rows ? headRowOfSpan(rows, a - (sentences[si].offset ?? 0), text.slice(a, b)) : null;
      if (!head) { unrowed++; groups[groups.length - 1].push([a, b]); k++; continue; }   // no rows for this mention: it keeps the string link
      const f = featuresOf({ rows, head, sentence: si, prev, k });
      if (k > 0 && !linker.links(f.x)) groups.push([[a, b]]); else groups[groups.length - 1].push([a, b]);
      prev = { sentence: si, dc: f.dc }; k++;
    }
    if (groups.length === 1) { out.push(c); continue; }
    changed++; groups.forEach((g, i) => out.push({ ...c, ref: i ? `${c.ref}#${i}` : c.ref, mentionSpans: g, mentionsAt: g.map(([a]) => (c.mentionsAt ?? [])[(c.mentionSpans ?? []).findIndex(([x]) => x === a)] ?? a) }));
  }
  if (unrowed) gaps.push({ gap: "nominal_link_unparsed_mentions", detail: `${unrowed} mentions had no parse row for their head and kept the string link` });
  return { cast: out, gaps, changed };
}
