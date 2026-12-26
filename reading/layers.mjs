// layers.mjs — one text, read ONCE by the canonical reader (reader/reading.js#readDocument), laid out by layer from its EOT. See CANON.md.
// Panini composes; it does not read: every number here comes from the EOT records of that one read, or from a module the reader's repo already holds.
// env: ZENODOTUS (checkout: the apposition binder is still the library's), FOLD_FEATCTX_DIR (Panini/tables), KHORA_PRIORS_DIR (priors). No model.
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { createHash } from "node:crypto";
import { gridOf } from "./cube-parse.mjs";
export const SCHEMA = "PaniniLayers@1";
export const WORKING_LAYERS = Object.freeze(["morpheme", "word", "phrase", "clause", "sentence", "discourse"]); // a working list; the number of layers is open (CANON.md)
const CLAUSE_REL = new Set(["root", "ccomp", "xcomp", "csubj", "advcl", "acl", "parataxis"]);
const rowsFromLines = (lines) => lines.map((l) => l.split("\t")).filter((c) => /^\d+$/.test(c[0])).map((c) => ({ id: +c[0], form: c[1], lemma: c[2], upos: c[3], feats: c[5], head: +c[6], deprel: c[7] }));
function phrasesOf(rows, clauseHeads) { // a phrase is a word plus everything under it, when that is two words or more and the word does not head a clause
  const kids = new Map(); for (const r of rows) { if (!kids.has(r.head)) kids.set(r.head, []); kids.get(r.head).push(r); }
  const sub = (id) => [id, ...(kids.get(id) ?? []).filter((k) => !clauseHeads.has(k.id)).flatMap((k) => sub(k.id))];
  return rows.filter((r) => !clauseHeads.has(r.id) && r.upos !== "PUNCT").map((r) => { const ids = sub(r.id).sort((a, b) => a - b).filter((i) => rows[i - 1]?.upos !== "PUNCT"); return ids.length < 2 ? null : { head: r.id, relation: r.deprel, ids, text: ids.map((i) => rows[i - 1].form).join(" ") }; }).filter(Boolean);
}
export async function readLayers(text, { language }) {
  const Z = process.env.ZENODOTUS; if (!Z) throw new Error("set ZENODOTUS to a checkout of the library");
  const { readDocument } = await import("../reader/reading.js"), { clausesOf } = await import("../reader/adapters/text/nested-clauses.js"), { karakaRows } = await import("../reader/adapters/text/karaka-total.mjs"), { appositionalDescriptorBindings } = await import(pathToFileURL(join(Z, "native/adapters/text/discourse-referents.js")).href);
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
  // PRONOUNS ARE THE READ'S OWN (its presence rung, adapters/text/pronouns.js, on by default). Panini binds nothing: it lays each binding out as a PROPOSAL.
  const pronounProposals = (w.pronounsPresence ?? []).map((p) => ({ at: p.at, sentence: p.sentence, ref: p.ref, mechanism: p.mechanism, activation: +(+p.activation).toFixed(3), margin: +(+p.margin).toFixed(3) }));
  const discourse = { pronouns: w.pronouns ?? [], pronounProposals, pronounGuesses: w.pronounsGuess?.length ?? 0, appositionLinks: apposition.map((l) => ({ kind: l.kind, left: l.leftOccurrence, right: l.rightOccurrence })) };
  const gaps = [...readerGaps,
    { gap: "no_morpheme_cut", detail: "word parts are not cut; the morpheme layer carries the reader's features, lemma and relation subtype", from: "panini" },
    pronounProposals.length ? { gap: "pronouns_partial", detail: "only what the read's presence rung binds (third-person singular, he/she class); nouns that refer to the same thing are not linked", from: "panini" } : { gap: "no_pronoun_binding", detail: w.skipped ? `the read bound no pronoun (read skipped: ${w.skipped})` : "the read bound no pronoun in this text", from: "panini" },
    ...(lang === "eng" ? [] : [{ gap: "no_apposition_links", detail: "the apposition binder reads English only", from: "panini" }])];
  // THE SAME PARSE, PLACED IN THE HYPERCUBE: which words witness which operator at which layer (cube-parse.mjs). Grain is a named gap.
  const cube = gridOf(w.eot.map((e) => { const l = e.surface.lines.map((x) => x.split("\t")); return { toks: rowsFromLines(e.surface.lines), mwt: l.filter((c) => /^\d+-\d+$/.test(c[0])).length, empty: l.filter((c) => /^\d+\.\d+$/.test(c[0])).length, newdoc: false }; }), { stem: lang, karakaRows }); // regex-ok: CoNLL-U line ids
  gaps.push({ ...cube.grain, from: "panini" });
  return { ...base, parseBy: w.parseBy ?? null, sentences, discourse, cube, gaps };
}
/** counts and gaps only (no text): what goes into the shared log */
export const summary = (r) => ({ cubeCellsWitnessed: r.cube ? r.cube.cells.filter((c) => c.witnesses > 0).length : 0, schema: r.schema, textSha256: r.textSha256, language: r.language, sentences: r.sentences.length, counts: Object.fromEntries(["morpheme", "word", "phrase", "clause", "roles"].map((k) => [k, r.sentences.reduce((a, s) => a + s[k].length, 0)])), discourse: r.discourse ? { pronouns: r.discourse.pronouns.length, pronounProposals: r.discourse.pronounProposals.length, appositionLinks: r.discourse.appositionLinks.length } : null, gaps: [...new Set([...r.gaps, ...r.sentences.flatMap((s) => s.gaps)].map((g) => g.gap))] });
