// Handle: Chomsky — deep structure is universal; each language is a projection.
// kernel/eot-rich.js — THE RICH EOT RECORD, AND THE ROUND TRIP THAT TESTS IT.
//
// A sentence enters as a Universal Dependencies annotation (any language we
// hold a treebank for) and becomes a record with TWO LAYERS:
//
//   SURFACE  — the exact bytes, in the exact order, every line kept. This is
//              provenance. It is lossless by construction and it is how
//              every later loss stays checkable (the user's standing rule:
//              the round trip is lossy, so all provenance is retained).
//
//   MEANING  — the EOT proper. Content words only, as nodes; the function
//              words a language happens to spend on case, determination,
//              tense, mood, subordination and coordination are ABSORBED as
//              cube-addressed markers on the node they serve; every relation
//              between content nodes is cube-addressed; every feature value
//              carries its cell beside its dimension and value. The meaning
//              layer holds NO WORD ORDER and NO TOKEN INDEX: node identities
//              are opaque, deliberately permuted, so nothing downstream can
//              recover the surface order by reading an id.
//
// Why absorb function words. English says "of" where Latin says genitive; the
// same relation is a separate word in one language and an ending in another.
// A meaning layer that keeps "of" as a node beside its noun is English-shaped.
// Absorbed as a marker at CON·Pattern on its nominal, it sits where the Latin
// ending's Case=Gen value also sits — one representation, two projections.
//
// THE ROUND TRIP, IN THREE LEVELS, each measured separately so a loss can be
// located:
//
//   L1 IN        Nothing is dropped on entry. Every word class, relation and
//                feature value gets a cube address (or is a declared surface
//                feature); the surface layer re-serializes to the exact
//                input bytes.
//   L2 MEANING   The full annotation — lemma, word class, features, head and
//                relation for every syntactic word — is rebuilt from the
//                MEANING layer alone, with the absorbed markers re-realized
//                as words. Forms and order are not used.
//   L3 ORDER     Word order is regenerated from the meaning layer plus the
//                language's own measured ordering parameters (which side of
//                its head each relation falls on, and how far), learned on
//                held-apart sentences. This is the projection back into SVO,
//                SOV, VSO: the part expected to be lossy, and measured.

import { addressOfFeature, addressOfRelation, addressOfUpos, splitFeature } from "./universal-grammar.js";

export const EOT_RICH_SCHEMA = "EOTRich@1";

/** Relations whose dependent is a function word the meaning layer absorbs
 *  into the node it serves. Punctuation is surface only. */
export const ABSORBED = Object.freeze(new Set(["case", "det", "aux", "cop", "mark", "cc", "clf"]));
export const SURFACE_ONLY = Object.freeze(new Set(["punct"]));

// ── CoNLL-U ─────────────────────────────────────────────────────────────────
export function parseConllu(text) {
  const out = [];
  let cur = null;
  const flush = () => { if (cur && cur.lines.length) out.push(cur); cur = null; };
  for (const raw of String(text ?? "").split("\n")) {
    if (!raw.trim()) { flush(); continue; }
    if (!cur) cur = { lines: [], comments: [], tokens: [], multi: [], empty: [], sentId: null, text: null };
    cur.lines.push(raw);
    if (raw.startsWith("#")) {
      cur.comments.push(raw);
      const m = /^#\s*sent_id\s*=\s*(.+)$/.exec(raw); if (m) cur.sentId = m[1].trim();
      const t = /^#\s*text\s*=\s*(.+)$/.exec(raw); if (t) cur.text = t[1];
      continue;
    }
    const c = raw.split("\t");
    if (c.length !== 10) { cur.malformed = (cur.malformed ?? 0) + 1; continue; }
    if (c[0].includes("-")) { cur.multi.push({ range: c[0], form: c[1], misc: c[9] }); continue; }
    if (c[0].includes(".")) { cur.empty.push(raw); continue; }
    cur.tokens.push({ id: Number(c[0]), form: c[1], lemma: c[2], upos: c[3], xpos: c[4], feats: c[5], head: c[6] === "_" ? null : Number(c[6]), deprel: c[7], deps: c[8], misc: c[9] });
  }
  flush();
  return out;
}

const parseFeats = (s) => (!s || s === "_" ? [] : s.split("|").map((kv) => { const i = kv.indexOf("="); return [kv.slice(0, i), kv.slice(i + 1)]; }));
/** UD's canonical feature order: by name, case-insensitive. */
const serializeFeats = (pairs) => (pairs.length ? [...pairs].sort((a, b) => a[0].toLowerCase().localeCompare(b[0].toLowerCase()) || a[0].localeCompare(b[0])).map(([k, v]) => `${k}=${v}`).join("|") : "_");

/** A deterministic permutation, so node identities carry no order. */
function opaqueIds(n, seedText) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seedText.length; i++) { h ^= seedText.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  const rand = () => { h ^= h << 13; h >>>= 0; h ^= h >>> 17; h ^= h << 5; h >>>= 0; return h / 4294967296; };
  const ids = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }
  return ids.map((k) => `n${k.toString(36)}`);
}

// ── IN: annotation → rich record ────────────────────────────────────────────
export function toEot(sent, { language = null, source = null } = {}) {
  const gaps = [];
  // A MULTI-VALUED FEATURE ("Gender=Fem,Masc") is UD's way of saying a form
  // is underspecified between values. Each value is addressed on its own; the
  // literal string is kept so the record stays lossless, and the set of cells
  // it spans is kept beside it. It is a gap only if some value is unplaced.
  const typeFeats = (featStr, where) => parseFeats(featStr).map(([name, value]) => {
    const { dim, layer } = splitFeature(name);
    const parts = String(value).split(",");
    const addrs = parts.map((v) => addressOfFeature(name, v));
    const missing = parts.filter((_, i) => !addrs[i]);
    for (const v of missing) gaps.push({ kind: "feature", item: `${name}=${v}`, where });
    if (addrs.every((a) => a?.form)) return { name, dim, layer, value, form: true };
    if (missing.length) return { name, dim, layer, value, gap: true };
    const cells = [...new Set(addrs.map((a) => a.cell))];
    return { name, dim, layer, value, cell: cells[0], ...(cells.length > 1 ? { cells } : {}), ...(parts.length > 1 ? { underspecified: parts } : {}), basis: addrs[0].basis };
  });
  const tok = new Map(sent.tokens.map((t) => [t.id, t]));
  const ids = opaqueIds(sent.tokens.length, `${source ?? ""}#${sent.sentId ?? ""}`);
  const key = new Map(sent.tokens.map((t, i) => [t.id, ids[i]]));

  // Which tokens are absorbed markers, and which content node each serves.
  // A marker attached to another marker climbs to the first content ancestor.
  const isAbsorbed = (t) => ABSORBED.has(String(t.deprel).split(":")[0]);
  const isSurfaceOnly = (t) => SURFACE_ONLY.has(String(t.deprel).split(":")[0]);
  const hostOf = (t) => {
    let h = t.head; let guard = 0;
    while (h && tok.has(h) && (isAbsorbed(tok.get(h)) || isSurfaceOnly(tok.get(h))) && guard++ < 50) h = tok.get(h).head;
    return h;
  };

  // THE ROLE TRAVELS WITH THE RELATION. A row a role labeller has read (karaka-total.mjs: `panini`, `karaka`, `karakaVia`, `karakaContested`) keeps
  // those on its arc or marker, because the role is what the relation MEANS where the deprel is only what this treebank calls it. A row with no
  // role carries no field at all (an unlabelled record is exactly what it was), and no role is ever derived here.
  const roleOf = (t) => (t.panini ? { panini: t.panini, karaka: t.karaka ?? null, ...(t.karakaVia ? { karakaVia: t.karakaVia } : {}), ...(t.karakaContested ? { karakaContested: [...t.karakaContested] } : {}) } : {});
  const nodes = [];
  const byKey = new Map();
  for (const t of sent.tokens) {
    if (isAbsorbed(t) || isSurfaceOnly(t)) continue;
    const u = addressOfUpos(t.upos); if (!u) gaps.push({ kind: "upos", item: t.upos, where: key.get(t.id) });
    const node = { key: key.get(t.id), lemma: t.lemma, upos: t.upos, uposCell: u?.cell ?? null, feats: typeFeats(t.feats, key.get(t.id)), markers: [] };
    nodes.push(node); byKey.set(node.key, node);
  }
  const arcs = [];
  const markers = [];
  for (const t of sent.tokens) {
    const rel = addressOfRelation(t.deprel);
    if (!rel) gaps.push({ kind: "deprel", item: t.deprel, where: key.get(t.id) });
    if (isSurfaceOnly(t)) continue;
    const headKey = t.head ? key.get(t.head) : null;
    if (isAbsorbed(t)) {
      const hostKey = t.head ? key.get(hostOf(t)) : null;
      const m = { key: key.get(t.id), lemma: t.lemma, upos: t.upos, rel: t.deprel, cell: rel?.cell ?? null, feats: typeFeats(t.feats, key.get(t.id)), attachedTo: headKey, ...roleOf(t) };
      markers.push(m);
      const host = hostKey ? byKey.get(hostKey) : null;
      if (host) host.markers.push(m.key);
      continue;
    }
    arcs.push({ from: headKey, to: key.get(t.id), rel: t.deprel, cell: rel?.cell ?? null, ...roleOf(t) });
  }
  // WHAT THE MEANING LAYER DOES NOT HOLD IS SAID, NOT HIDDEN (spec 5a, RC10). Enhanced dependencies (column 9: a control or shared subject, a
  // conjunct's own arguments) and empty nodes (an elided predicate) are in the annotation and in the surface layer, but arcs here are the
  // basic tree only. Each is a typed gap, so a consumer reading `gaps` knows a relation it needs may be absent rather than finding nothing.
  const basic = (t) => `${t.head ?? 0}:${t.deprel}`;
  const enhanced = sent.tokens.filter((t) => t.deps && t.deps !== "_" && t.deps.split("|").some((d) => d !== basic(t) && !/^\d+(\.\d+)?:(punct|root)$/.test(d) && d !== `0:${t.deprel}`));
  for (const t of enhanced) gaps.push({ kind: "enhanced_deps", item: t.deps, where: key.get(t.id) });
  for (const raw of sent.empty ?? []) gaps.push({ kind: "empty_node", item: raw.split("\t").slice(0, 4).join(" "), where: null });
  // A content word whose head is punctuation (rare, annotation noise) keeps
  // the arc as written; it is not silently rerouted.
  return {
    schema: EOT_RICH_SCHEMA,
    language, source, sentId: sent.sentId,
    surface: { lines: [...sent.lines], text: sent.text, keyOfId: Object.fromEntries(sent.tokens.map((t) => [t.id, key.get(t.id)])) },
    meaning: { nodes, markers, arcs },
    gaps,
  };
}

// ── OUT (L1): the surface layer re-serialized ──────────────────────────────
export function surfaceBytes(record) { return record.surface.lines.join("\n"); }

// ── OUT (L2): the full annotation, rebuilt from the meaning layer alone ────
/** Returns one row per syntactic word (punctuation excluded — it lives only in
 *  the surface), keyed by opaque identity: {key, lemma, upos, feats, head,
 *  deprel}. Order is not produced here; that is L3's job. */
export function annotationFromMeaning(record) {
  const rows = [];
  const featStr = (fs) => serializeFeats(fs.map((f) => [f.name, f.value]));
  for (const n of record.meaning.nodes) rows.push({ key: n.key, lemma: n.lemma, upos: n.upos, feats: featStr(n.feats), head: null, deprel: null });
  const row = new Map(rows.map((r) => [r.key, r]));
  const roleOf = (x) => (x.panini ? { panini: x.panini, karaka: x.karaka ?? null, ...(x.karakaVia ? { karakaVia: x.karakaVia } : {}), ...(x.karakaContested ? { karakaContested: [...x.karakaContested] } : {}) } : {});
  for (const a of record.meaning.arcs) { const r = row.get(a.to); if (r) { r.head = a.from; r.deprel = a.rel; Object.assign(r, roleOf(a)); } }
  for (const m of record.meaning.markers) rows.push({ key: m.key, lemma: m.lemma, upos: m.upos, feats: featStr(m.feats), head: m.attachedTo, deprel: m.rel, ...roleOf(m) });
  return rows;
}

/** The gold rows the L2 rebuild is scored against, from the original
 *  annotation, keyed the same opaque way. */
export function goldRows(sent, record) {
  const key = record.surface.keyOfId;
  return sent.tokens
    .filter((t) => !SURFACE_ONLY.has(String(t.deprel).split(":")[0]))
    .map((t) => ({ key: key[t.id], lemma: t.lemma, upos: t.upos, feats: serializeFeats(parseFeats(t.feats)), head: t.head ? key[t.head] : null, deprel: t.deprel }));
}

// ── OUT (L3): order, projected from measured parameters ────────────────────
// WHICH OF TWO COMES FIRST, when both hang on one head on one side. A mean distance answers another question: a long subject stands far out on average, yet
// "that" still goes before it (English: 2,904 of 3,136). Held-out trees of 28 languages, sentences put exactly as written: 17.9% by mean distance, 21.2% by pairs, 11.2% by dealt pairs.
const relOf = (r) => String(r.deprel).split(":")[0], pairKeys = [(r) => `${relOf(r)}|${r.upos}`, relOf];
/** side ("L"|"R") + the two kinds in alphabetical order -> [times the first kind came first, times the second did] */
export function measurePairs(sents) {
  const table = {};
  for (const s of sents) {
    const sides = new Map();
    for (const t of s.tokens) if (t.head) { const k = `${t.head}${t.id < t.head ? "L" : "R"}`; if (!sides.has(k)) sides.set(k, []); sides.get(k).push(t); }
    for (const [k, g] of sides) for (let i = 0; i < g.length; i++) for (let j = i + 1; j < g.length; j++) for (const kind of pairKeys) {
      const a = kind(g[i]), b = kind(g[j]); if (a === b) continue;
      const q = `${k.at(-1)} ${a < b ? `${a} ${b}` : `${b} ${a}`}`; (table[q] ??= [0, 0])[a < b ? 0 : 1]++;
    }
  }
  return table;
}
/** TWO WORDS OF ONE KIND (two auxiliaries, two adverbs hung on one verb) have no entry above: their kinds are the same. measureWordPairs counts the same thing word by word
 *  ("side kind|lemma kind|lemma" -> [first came first, second did]) and keeps a pair only where the two kinds are the same or its order goes against its kinds' order, and chance
 *  does not explain it (against an even chance, or against the kinds' own rate: fewer than one pair kept by chance over all tested). Handed to linearize inside the pair table. */
const wordKind = (r) => `${relOf(r)}|${r.upos}|${String(r.lemma ?? "").toLowerCase()}`;
export function measureWordPairs(sents, pairs) {
  const count = {};
  for (const s of sents) { const sides = new Map(); for (const t of s.tokens) if (t.head) { const k = `${t.head}${t.id < t.head ? "L" : "R"}`; if (!sides.has(k)) sides.set(k, []); sides.get(k).push(t); }
    for (const [k, g] of sides) for (let i = 0; i < g.length; i++) for (let j = i + 1; j < g.length; j++) { const a = wordKind(g[i]), b = wordKind(g[j]); if (a === b) continue; const q = `${k.at(-1)} ${a < b ? `${a} ${b}` : `${b} ${a}`}`; (count[q] ??= [0, 0])[a < b ? 0 : 1]++; } }
  const tail = (n, k, q) => { let p = 0, c = 1; for (let i = 0; i <= n; i++) { if (i >= k) p += c * q ** i * (1 - q) ** (n - i); c = c * (n - i) / (i + 1); } return p; };
  const keys = Object.keys(count).filter((q) => count[q][0] + count[q][1] >= 3), tested = keys.length || 1, out = {};
  for (const q of keys.sort()) { const [x, y] = count[q], n = x + y, [side, A, B] = q.split(" "); if (B === undefined || q.split(" ").length !== 3) continue; const first = x >= y, k = Math.max(x, y);
    const ka = A.slice(0, A.lastIndexOf("|")), kb = B.slice(0, B.lastIndexOf("|")), e = ka === kb ? null : pairs[`${side} ${ka < kb ? `${ka} ${kb}` : `${kb} ${ka}`}`];
    let rate = 0.5; if (e && e[0] + e[1] >= 3) { const kindsFirst = ka < kb ? e[0] >= e[1] : e[1] >= e[0]; if (kindsFirst === first) continue; const r = (ka < kb ? e[0] : e[1]) / (e[0] + e[1]); rate = first ? r : 1 - r; }
    rate = Math.min(1 - 1e-9, Math.max(1e-9, rate)); if (k * 2 > n && (n >= 400 ? k / n > rate : tail(n, k, rate) * tested < 1)) out[q] = [x, y]; }
  return out;
}
/** ONE WORD AGAINST A KIND ("muy" against any copula: adverbs go before it, most of them "no", and "muy" goes after), the step between the two tables above: "side kind|lemma ~kind" -> [the word came first, the
 *  kind did]. Kept by the same rule: only where it goes against its two kinds' order, or their kinds are one, and chance does not explain it. A word stands against its own kind too (two adverbs on one verb). */
export function measureHalfPairs(sents, pairs) {
  const count = {}, kindOf = pairKeys[0];
  for (const s of sents) { const sides = new Map(); for (const t of s.tokens) if (t.head) { const k = `${t.head}${t.id < t.head ? "L" : "R"}`; if (!sides.has(k)) sides.set(k, []); sides.get(k).push(t); }
    for (const [k, g] of sides) for (let i = 0; i < g.length; i++) for (let j = i + 1; j < g.length; j++) { (count[`${k.at(-1)} ${wordKind(g[i])} ~${kindOf(g[j])}`] ??= [0, 0])[0]++; (count[`${k.at(-1)} ${wordKind(g[j])} ~${kindOf(g[i])}`] ??= [0, 0])[1]++; } }
  const tail = (n, k, q) => { let p = 0, c = 1; for (let i = 0; i <= n; i++) { if (i >= k) p += c * q ** i * (1 - q) ** (n - i); c = c * (n - i) / (i + 1); } return p; };
  const keys = Object.keys(count).filter((q) => count[q][0] + count[q][1] >= 3), tested = keys.length || 1, out = {};
  for (const q of keys.sort()) { const [x, y] = count[q], n = x + y, parts = q.split(" "); if (parts.length !== 3) continue; const [side, A, b] = parts, kb = b.slice(1), ka = A.slice(0, A.lastIndexOf("|")), first = x >= y, k = Math.max(x, y);
    const e = ka === kb ? null : pairs[`${side} ${ka < kb ? `${ka} ${kb}` : `${kb} ${ka}`}`]; let rate = 0.5;
    if (e && e[0] + e[1] >= 3) { const f = ka < kb ? e[0] : e[1], all = e[0] + e[1]; if ((f * 2 >= all) === first) continue; rate = first ? f / all : 1 - f / all; }
    rate = Math.min(1 - 1e-9, Math.max(1e-9, rate)); if (k * 2 > n && (n >= 400 ? k / n > rate : tail(n, k, rate) * tested < 1)) out[q] = [x, y]; }
  return out;
}
const sure = (first, second) => (first + 0.5) / (first + second + 1) - 0.5;
const half = (pairs, side, a, b) => { const x = pairs[`${side} ${wordKind(a)} ~${pairKeys[0](b)}`], y = pairs[`${side} ${wordKind(b)} ~${pairKeys[0](a)}`]; if (!x && !y) return null; const u = x ? sure(...x) : 0, v = y ? -sure(...y) : 0; return Math.abs(u) >= Math.abs(v) ? u : v; };
// how surely a goes before b: the two words if they have an entry, else one of them against the other's kind, else the fine pair if seen 3 times, else the coarse one, else null (mean distance then says)
const goesFirst = (pairs, side, a, b) => {
  for (const kind of [wordKind, half, ...pairKeys]) { if (kind === half) { const v = half(pairs, side, a, b); if (v !== null) return v; continue; } const A = kind(a), B = kind(b); if (A === B) continue; const e = pairs[`${side} ${A < B ? `${A} ${B}` : `${B} ${A}`}`]; if (e && e[0] + e[1] >= 3) { const v = (e[0] + 0.5) / (e[0] + e[1] + 1) - 0.5; return A < B ? v : -v; } }
  return null;
};
const byPairs = (pairs, side, group, dist) => { const score = new Map(group.map((a) => [a, group.reduce((t, b) => (a === b ? t : t + (goesFirst(pairs, side, a, b) ?? 0.25 * Math.sign(dist(b) - dist(a)))), 0)])); return [...group].sort((a, b) => score.get(b) - score.get(a) || dist(a) - dist(b)); };

/** Learn a language's ordering parameters from annotated sentences: for each
 *  relation, how often the dependent precedes its head and its mean signed
 *  distance. This is the language's measured SVO/SOV/VSO, relation by
 *  relation — never declared, never English's. */
/** What a head says that a dependent's side may turn on: each of its features; which relation it stands in itself (a main clause's predicate, an embedded one); and which of
 *  the scheme's clause-level function words it carries (an auxiliary, a copula, a subordinator), or that it carries none. These are the annotation scheme's own labels, in any
 *  language; whether any of them matters is measured (verb-second languages put the object after a bare finite verb and before one that has an auxiliary or a subordinator). */
const CLAUSE_WORDS = new Set(["aux", "cop", "mark"]);
function headSays(head, kids, self) {
  if (!head) return []; const out = [], hf = String(head.feats ?? "_"); if (hf && hf !== "_") out.push(...hf.split("|"));
  out.push(`rel=${String(head.deprel ?? "root").split(":")[0]}`);
  const has = new Set(kids.filter((k) => k !== self).map((k) => String(k.deprel).split(":")[0]).filter((r) => CLAUSE_WORDS.has(r))); for (const r of has) out.push(`has=${r}`); if (!has.size) out.push("has=none");
  return out;
}
/** WHERE THE FINITE WORD OF A MAIN CLAUSE STANDS. Each dependent's side is measured by itself, and nothing in that says how many stand before the finite word together. In some languages that is fixed: whatever is
 *  put first, the finite word comes next. Asked of the clauses that can tell: a main clause with a subject, where something other than the subject stands before the finite word. finiteSecond(sents) -> { second, n }:
 *  how often just one thing stands before it there; kept only where that is so most of the time and beyond chance, else null. Joining words, marks and punctuation are no place in the clause. */
const SECOND = "#finite-second", NO_PLACE = new Set(["punct", "cc", "mark", "discourse", "vocative", "parataxis", "reparandum"]), featured = (r, kv) => String(r.feats ?? "").split("|").includes(kv);
// an auxiliary beside the finite word (Estonian "ei" of "ei ela") is part of it, not a place before it
const beside = (t, F) => t !== F && relOf(t) === "aux";
const finiteOf = (head, deps) => (featured(head, "VerbForm=Fin") ? head : deps.find((d) => (relOf(d) === "aux" || relOf(d) === "cop") && featured(d, "VerbForm=Fin")) ?? null);
function finiteSecond(sents) {
  let n = 0, second = 0, all = 0, none = 0;
  for (const s of sents) { const root = s.tokens.find((t) => t.head === 0), deps = root ? s.tokens.filter((t) => t.head === root.id && !NO_PLACE.has(relOf(t))) : [], F = root && finiteOf(root, deps); if (!F || featured(F, "Mood=Imp")) continue;
    const before = [root, ...deps].filter((t) => t !== F && !beside(t, F) && t.id < F.id), subject = deps.find((t) => relOf(t) === "nsubj"); if (subject && !/[?？؟]/u.test(s.tokens.at(-1).form)) { all++; if (before.every((t) => t.upos === "PART")) none++; /* a particle alone (Welsh "yr", "nid") fills no place */ } if (!subject || !before.some((t) => t !== subject)) continue; n++; if (before.length === 1) second++; }
  let p = 0, c = 1; if (n < 400) for (let i = 0; i <= n; i++) { if (i >= second) p += c * 0.5 ** n; c = c * (n - i) / (i + 1); } return n && none * 2 < all /* a language that mostly begins with the finite word (Welsh, Gaelic) has no place before it to fill */ && second * 2 > n && (n >= 400 || p < 0.01) ? { second, n } : null;
}
export function measureOrder(sents) {
  // Distances are kept PER SIDE: a relation that falls on both sides of its
  // head has a typical distance on each, and averaging them together blurs
  // exactly the sibling order the linearizer needs.
  const stat = new Map();
  const add = (kk, t) => { let e = stat.get(kk); if (!e) { e = { before: 0, n: 0, left: 0, right: 0 }; stat.set(kk, e); } e.n++; if (t.id < t.head) { e.before++; e.left += t.id - t.head; } else e.right += t.id - t.head; };
  for (const s of sents) {
    const byId = new Map(s.tokens.map((t) => [t.id, t])), kidsOf = new Map(); for (const t of s.tokens) { if (!kidsOf.has(t.head)) kidsOf.set(t.head, []); kidsOf.get(t.head).push(t); }
    for (const t of s.tokens) {
      if (!t.head) continue;
      const rel = String(t.deprel).split(":")[0], cls = `${rel}|${t.upos}`, word = `${cls}|${String(t.lemma).toLowerCase()}`;
      add(cls, t); add(rel, t); add(word, t);
      for (const kv of headSays(byId.get(t.head), kidsOf.get(t.head) ?? [], t)) { add(`${cls}@${kv}`, t); add(`${word}@${kv}`, t); }
    }
  }
  // AN EXCEPTION TO ITS PARENT ENTRY is kept only where it goes the other way AND chance does not explain it. Three kinds, each tested against the entry it departs from as the
  // null: a word against its class (French "vieille" before its noun where adjectives follow); a class under one feature of its head against the class (a pronoun object before a
  // finite verb); a word under one feature of its head against the word, or the class if the word has no entry of its own ("pas" after a finite verb, before a participle).
  // The line is set by the material, not typed in: over all the entries tested, fewer than one is expected to be there by chance.
  const tail = (n, k, q) => { let p = 0, c = 1; for (let i = 0; i <= n; i++) { if (i >= k) p += c * q ** i * (1 - q) ** (n - i); c = c * (n - i) / (i + 1); } return p; }; // P(at least k of n | rate q)
  const parentOf = (k) => { const at = k.indexOf("@"); if (at >= 0) return k.slice(0, at); return k.split("|").length > 2 ? k.slice(0, k.lastIndexOf("|")) : null; };
  const tested = [...stat.keys()].filter((k) => parentOf(k) !== null && stat.get(k).n < 400).length || 1;
  const params = {}, out = (e) => { const after = e.n - e.before; return { before: e.before / e.n, meanLeft: e.before ? e.left / e.before : -1, meanRight: after ? e.right / after : 1, n: e.n }; };
  const departs = (e, c) => { const eb = e.before / e.n >= 0.5, cb = c.before / c.n >= 0.5; if (eb === cb) return false; const q = Math.min(1 - 1e-9, Math.max(1e-9, eb ? c.before / c.n : 1 - c.before / c.n)), kk = eb ? e.before : e.n - e.before;
    return (e.n >= 400 ? kk / e.n > q : tail(e.n, kk, q) * tested < 1); }; // past 400 attestations the tail is beyond doubt and the product of powers underflows
  for (const [k, e] of stat) if (parentOf(k) === null) params[k] = out(e);
  for (const [k, e] of stat) { const par = parentOf(k); if (par === null || k.includes("@")) continue; const c = stat.get(par); if (c && departs(e, c)) params[k] = out(e); }
  const isWord = (k) => k.slice(0, k.indexOf("@") < 0 ? k.length : k.indexOf("@")).split("|").length > 2;
  for (const [k, e] of stat) { if (!k.includes("@") || isWord(k)) continue; const c = stat.get(parentOf(k)); if (c && departs(e, c)) params[k] = out(e); } // a class under a head feature, against the class
  for (const [k, e] of stat) { if (!k.includes("@") || !isWord(k)) continue; const at = k.indexOf("@"), word = k.slice(0, at), cls = word.slice(0, word.lastIndexOf("|")), clsAt = `${cls}${k.slice(at)}`;
    const c = params[word] ? stat.get(word) : params[clsAt] ? stat.get(clsAt) : stat.get(cls); if (c && departs(e, c)) params[k] = out(e); } // a word under a head feature, against what would otherwise answer for it: linearize asks the word's own entry before its class's, so that is the one it has to depart from (until 2027-01-01 the class's was compared first, and French "pas" lost its place before a predicate that has a copula)
  // AN EXCEPTION IS WEIGHED BESIDE THE CASES THAT GO WITH THE RULE. linearize takes the most decided entry among all that the head says; where only the exceptions were kept, one of them always won ("pas" beside a main clause's head, 0.47,
  // against "pas" beside a copula, 0.99, which had been dropped as nothing new). So a word with a kept exception keeps its other decided entries too: those one-sided beyond chance, by the same test.
  // Denying words put where the person put them, French development sentences: 19 of 29 before, 29 of 29 so. Kept for classes as well it did harm (Finnish 103 to 100 of 105, English 70 to 67 of 70), so it is for words only
  { const bases = new Set(Object.keys(params).filter((k) => k.includes("@") && isWord(k)).map((k) => k.slice(0, k.indexOf("@"))));
    for (const [k, e] of stat) { if (params[k] || !k.includes("@") || !bases.has(k.slice(0, k.indexOf("@")))) continue; const most = Math.max(e.before, e.n - e.before); if (most * 2 > e.n && (e.n >= 400 || tail(e.n, most, 0.5) * tested < 1)) params[k] = out(e); } }
  const second = finiteSecond(sents); if (second) params[SECOND] = second;
  return params;
}

/** Linearize a sentence's syntactic words from the meaning-layer tree and the
 *  measured parameters alone. Projective by construction: a head's left
 *  dependents precede it, right dependents follow, each ordered by its
 *  relation's mean distance, or, when a pair table is handed in (measurePairs), by which of
 *  two came first. Returns the opaque keys in produced order. */
export function linearize(rows, params, { pairs = null, asks = false } = {}) { // asks: what is written asks something; then the finite word is left where the sides put it
  const kids = new Map();
  let root = null;
  for (const r of rows) {
    if (!r.head) { root = root ?? r.key; continue; }
    if (!kids.has(r.head)) kids.set(r.head, []);
    kids.get(r.head).push(r);
  }
  const byKey = new Map(rows.map((r) => [r.key, r]));
  const p = (r) => {
    const rel = String(r.deprel).split(":")[0], cls = `${rel}|${r.upos}`, word = `${cls}|${String(r.lemma ?? "").toLowerCase()}`, hf = headSays(byKey.get(r.head), kids.get(r.head) ?? [], r);
    for (const base of [word, cls]) { let best = null; for (const kv of hf) { const e = params[`${base}@${kv}`]; if (e && (!best || Math.abs(e.before - 0.5) > Math.abs(best.before - 0.5))) best = e; } if (best) return best; if (params[base] && base === word) return params[base]; }
    return params[cls] ?? params[rel] ?? { before: 0.5, meanLeft: -1, meanRight: 1 };
  };
  const seen = new Set();
  const place = (key) => {
    if (seen.has(key)) return [];
    seen.add(key);
    const deps = kids.get(key) ?? [];
    // Left dependents: farthest first (most negative typical distance). Right
    // dependents: nearest first.
    const left = deps.filter((d) => p(d).before >= 0.5).sort((a, b) => p(a).meanLeft - p(b).meanLeft);
    const right = deps.filter((d) => p(d).before < 0.5).sort((a, b) => p(a).meanRight - p(b).meanRight);
    if (pairs) return [...byPairs(pairs, "L", left, (r) => p(r).meanLeft).flatMap((d) => place(d.key)), key, ...byPairs(pairs, "R", right, (r) => p(r).meanRight).flatMap((d) => place(d.key))];
    return [...left.flatMap((d) => place(d.key)), key, ...right.flatMap((d) => place(d.key))];
  };
  // the finite word second, where this language has that (finiteSecond): with nothing before it the subject goes there, or else what stands next; with more than one, the subject stays (or else the first) and the rest follow it
  const main = () => {
    const head = byKey.get(root), all = kids.get(root) ?? [], F = params?.[SECOND] && !asks ? finiteOf(head, all) : null; if (!F || featured(F, "Mood=Imp")) return place(root);
    const flat = place(root), top = new Set([root, ...all.map((d) => d.key)]), up = (k) => { let r = byKey.get(k); while (r && !top.has(r.key)) r = byKey.get(r.head); return r?.key ?? k; };
    const units = []; for (const k of flat) { const u = up(k); if (units.at(-1)?.u === u) units.at(-1).keys.push(k); else units.push({ u, keys: [k] }); }
    const counts = (x) => x.u === root || (!NO_PLACE.has(relOf(byKey.get(x.u))) && !beside(byKey.get(x.u), F)), at = units.findIndex((x) => x.u === F.key), before = units.slice(0, at).filter(counts), isSubject = (x) => x.u !== root && relOf(byKey.get(x.u)) === "nsubj"; if (at < 0 || before.length === 1) return flat;
    if (!before.length) { const go = units.slice(at + 1).find(isSubject) ?? units.slice(at + 1).find((x) => counts(x) && x.u !== root); if (!go) return flat; units.splice(units.indexOf(go), 1); { let to = at; while (to > 0 && units[to - 1].u !== root && beside(byKey.get(units[to - 1].u), F)) to--; units.splice(to, 0, go); } return units.flatMap((x) => x.keys); }
    const stays = before.find(isSubject) ?? before[0], moved = before.filter((x) => x !== stays), rest = units.filter((x) => !moved.includes(x)); rest.splice(rest.findIndex((x) => x.u === F.key) + 1, 0, ...moved); return rest.flatMap((x) => x.keys);
  };
  const order = root ? main() : [];
  for (const r of rows) if (!seen.has(r.key)) order.push(...place(r.key)); // any unreached word, never dropped
  return order;
}

/** Kendall's tau between a produced order and the gold order (1 = identical,
 *  0 = unrelated, −1 = reversed). */
export function kendallTau(produced, gold) {
  const pos = new Map(gold.map((k, i) => [k, i]));
  const seq = produced.filter((k) => pos.has(k)).map((k) => pos.get(k));
  const n = seq.length;
  if (n < 2) return 1;
  let c = 0, d = 0;
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { if (seq[i] < seq[j]) c++; else d++; }
  return (c - d) / (c + d);
}
