// layers.mjs — one text, read ONCE by the canonical reader (Zenodotus native/reading.js#readDocument), laid out by layer from its EOT. See CANON.md.
// Panini composes; it does not read: every number here comes from the EOT records of that one read, or from a module the reader's repo already holds.
// env: ZENODOTUS (checkout), FOLD_FEATCTX_DIR (Panini/tables), KHORA_PRIORS_DIR (priors). No model.
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { isAnaphor, candidates, cues, score } from "./anaphora.mjs";
export const SCHEMA = "PaniniLayers@1";
export const WORKING_LAYERS = Object.freeze(["morpheme", "word", "phrase", "clause", "sentence", "discourse"]); // a working list; the number of layers is open (CANON.md)
const CLAUSE_REL = new Set(["root", "ccomp", "xcomp", "csubj", "advcl", "acl", "parataxis"]);
const rowsFromLines = (lines) => lines.map((l) => l.split("\t")).filter((c) => /^\d+$/.test(c[0])).map((c) => ({ id: +c[0], form: c[1], lemma: c[2], upos: c[3], feats: c[5], head: +c[6], deprel: c[7] }));
function phrasesOf(rows, clauseHeads) { // a phrase is a word plus everything under it, when that is two words or more and the word does not head a clause
  const kids = new Map(); for (const r of rows) { if (!kids.has(r.head)) kids.set(r.head, []); kids.get(r.head).push(r); }
  const sub = (id) => [id, ...(kids.get(id) ?? []).filter((k) => !clauseHeads.has(k.id)).flatMap((k) => sub(k.id))];
  return rows.filter((r) => !clauseHeads.has(r.id) && r.upos !== "PUNCT").map((r) => { const ids = sub(r.id).sort((a, b) => a - b).filter((i) => rows[i - 1]?.upos !== "PUNCT"); return ids.length < 2 ? null : { head: r.id, relation: r.deprel, ids, text: ids.map((i) => rows[i - 1].form).join(" ") }; }).filter(Boolean);
}
/** the language's learned cue table (tables/ud-anaphora-<code>.json), or null: no table is a named gap, never another language's weights */
function cueTable(lang) { const f = fileURLToPath(new URL(`../tables/ud-anaphora-${lang}.json`, import.meta.url)); return /^[a-z]{3}$/.test(lang) && existsSync(f) ? JSON.parse(readFileSync(f, "utf8")) : null; } // regex-ok: an ISO 639-3 code shape
/** one PROPOSAL per third-person pronoun: which earlier word it may stand for, its score and its lead over the next. A proposal, never a merge. */
export function pronounLinks(docRows, table) {
  const w = new Map(Object.entries(table.weights)), out = [];
  docRows.forEach((s, si) => { for (const a of s) { if (!isAnaphor(a)) continue; const all = candidates(docRows, si, a); if (!all.length) { out.push({ from: { sentence: si, id: a.id }, to: null, gap: "no_candidate" }); continue; }
    const ranked = all.map((c, rank) => ({ c, v: score(w, cues(docRows, si, a, c, rank, all)) })).sort((x, y) => y.v - x.v);
    out.push({ from: { sentence: si, id: a.id }, to: { sentence: ranked[0].c.s, id: ranked[0].c.r.id }, score: +ranked[0].v.toFixed(3), lead: ranked[1] ? +(ranked[0].v - ranked[1].v).toFixed(3) : null, candidates: all.length }); } });
  return out;
}
export async function readLayers(text, { language }) {
  const Z = process.env.ZENODOTUS; if (!Z) throw new Error("set ZENODOTUS to a checkout of the reader");
  const at = (p) => import(pathToFileURL(join(Z, "native", p)).href);
  const { readDocument } = await at("reading.js"), { clausesOf } = await at("adapters/text/nested-clauses.js"), { karakaRows } = await at("adapters/text/karaka-total.mjs"), { appositionalDescriptorBindings } = await at("adapters/text/discourse-referents.js");
  const w = await readDocument(text, { language, rows: true });
  const base = { schema: SCHEMA, textSha256: createHash("sha256").update(text).digest("hex"), language, workingLayers: WORKING_LAYERS, layerCountOpen: true };
  const readerGaps = (w.gaps ?? []).map((g) => ({ gap: g.gap, detail: g.detail ?? null, from: "reader" }));
  if (!w.eot?.length) return { ...base, sentences: [], discourse: null, gaps: [...readerGaps, { gap: "no_eot", detail: w.error ?? "the canonical read returned no EOT records", from: "panini" }] };
  const sentences = w.eot.map((e) => {
    const rows = rowsFromLines(e.surface.lines), nodes = new Map((e.meaning?.nodes ?? []).map((n) => [n.key, n])), keyOf = e.surface.keyOfId ?? {}, nodeFor = (id) => nodes.get(keyOf[id] ?? keyOf[String(id)]);
    const clauses = clausesOf(rows), clauseHeads = new Set(clauses.map((c) => c.head)), roles = karakaRows(rows, { stem: e.language ?? language });
    const morpheme = rows.map((r) => { const n = nodeFor(r.id), sub = r.deprel.includes(":") ? r.deprel.slice(r.deprel.indexOf(":") + 1) : null; const own = !r.feats || r.feats === "_" ? [] : r.feats.split("|").map((x) => x.split("=")); const features = n ? (n.feats ?? []).map((f) => ({ name: f.name, value: f.value, cell: f.cell ?? null, basis: f.basis ?? null })) : own.map(([name, value]) => ({ name, value, cell: null, basis: "parse line; no EOT node (function word), so no cell" })); return features.length || sub ? { id: r.id, lemma: r.lemma, features, relationSubtype: sub } : null; }).filter(Boolean);
    const gaps = [...(e.gaps ?? []).map((g) => ({ ...(typeof g === "string" ? { gap: g } : g), gap: typeof g === "string" ? g : g.gap ?? g.kind ?? g.type ?? "unnamed_eot_gap", from: "eot" }))];
    if (!(e.meaning?.nodes ?? []).length) gaps.push({ gap: "no_meaning_nodes", from: "panini" });
    return { order: e.order, offset: e.offset, sentId: e.sentId,
      morpheme,
      word: rows.map((r) => ({ id: r.id, form: r.form, lemma: r.lemma, upos: r.upos, head: r.head, deprel: r.deprel, cell: nodeFor(r.id)?.uposCell ?? null })),
      phrase: phrasesOf(rows, clauseHeads),
      clause: clauses.map((c) => ({ id: c.id, head: c.head, parent: c.parent, relation: c.relation, depth: c.depth, marker: c.marker, polarity: c.polarity, subject: c.subject?.text ?? null, predicate: c.predicate.text, object: c.object?.text ?? null })),
      roles: roles.map((r) => ({ id: r.id, panini: r.panini, via: r.karakaVia })),
      gaps };
  });
  const lang = w.eot[0].language ?? language;
  const apposition = lang === "eng" ? appositionalDescriptorBindings(text).links : [];
  const table = cueTable(lang), docRows = w.eot.map((e) => rowsFromLines(e.surface.lines)), links = table ? pronounLinks(docRows, table) : [];
  const discourse = { pronouns: w.pronouns ?? [], pronounProposals: links, cueGiver: table ? { giver: table.giver, licence: table.licence, measured: table.measured } : null, appositionLinks: apposition.map((l) => ({ kind: l.kind, left: l.leftOccurrence, right: l.rightOccurrence })) };
  const gaps = [...readerGaps,
    { gap: "no_morpheme_cut", detail: "word parts are not cut; the morpheme layer carries the reader's features, lemma and relation subtype", from: "panini" },
    table ? { gap: "pronouns_only_coreference", detail: "only third-person pronouns are linked, as proposals; nouns that refer to the same thing, dropped subjects and referents more than three sentences back are not", from: "panini" } : { gap: "no_anaphora_table", detail: `no learned pronoun cues for ${lang}: nothing is linked`, from: "panini" },
    ...(lang === "eng" ? [] : [{ gap: "no_apposition_links", detail: "the apposition binder reads English only", from: "panini" }])];
  return { ...base, parseBy: w.parseBy ?? null, sentences, discourse, gaps };
}
/** counts and gaps only (no text): what goes into the shared log */
export const summary = (r) => ({ schema: r.schema, textSha256: r.textSha256, language: r.language, sentences: r.sentences.length, counts: Object.fromEntries(["morpheme", "word", "phrase", "clause", "roles"].map((k) => [k, r.sentences.reduce((a, s) => a + s[k].length, 0)])), discourse: r.discourse ? { pronouns: r.discourse.pronouns.length, pronounProposals: r.discourse.pronounProposals.length, appositionLinks: r.discourse.appositionLinks.length } : null, gaps: [...new Set([...r.gaps, ...r.sentences.flatMap((s) => s.gaps)].map((g) => g.gap))] });
