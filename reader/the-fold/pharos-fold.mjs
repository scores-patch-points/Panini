// the-fold/pharos-fold.mjs: THE FOLD LEAVES ITS TRACE IN THE LOG (2026-11-28, PREREG-ROUND33 ADDENDUM-1). Stigmergy: no repo calls another;
// each reads what is in the pharos by kind and leaves what it found there for whoever comes next. pharos-reading.mjs writeReading left a
// text, its cuts and its rows. This reads those THREE ENTRIES (never the reader, never a document on its own) and writes the fourth, in the
// shape the canonical door writes it, so janus (organs/binding-evidence.mjs) and penelope (gym/anaphor-run.mjs) pick it up unchanged:
//   text-referents  INS·Figure  addr referents:<sha16>  body { referents: [{ ref, face, spans, pronouns }], held, faces, guess, fold }
//                   of [the text entry, the text-reading entry, the text-cuts entry]
// NOTHING NEW DECIDES ANYTHING HERE. The beings are the-fold/fold-coref.mjs beingsFromRows over the rows in the log. The pronouns are bound
// by the activation system khora already has and measured: the PRESENCE RUNG (adapters/text/pronouns.js resolvePronounsByPresence over
// kernel/activation.js's decay), called with the canonical options (read-process.mjs canonicalReaderOptions: the language's own pronoun
// register and dials, the name ruling, the gender giver chain, the guess dials), exactly as read-core.mjs calls it. Only its inputs differ:
// the mentions come from the fold, the sentences from the cuts entry. `held` is the rung's spectrum before any choice (penelope's to commit);
// `pronouns` are the default rung's bindings; `guess` is the always-answering rung's (khora's nomination, each marked confident or not).
// THE TRACE IS THE MEMORY: a text whose live text-referents entry already has this body is not folded again (counted `reused`), so a second
// pass over an unchanged log costs a lookup. A language with no pronoun register, or no rows in the log, is a typed gap in the result.
import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import { pathToFileURL, fileURLToPath } from "node:url";
import { beingsFromRows, speakersFromRows, nominalsFromRows, neuterFromRows, constructsFromRows, nestedNames } from "./fold-coref.mjs"; import { canonicalReaderOptions } from "./read-process.mjs"; import { resolvePronounsByPresence } from "../adapters/text/pronouns.js";
import { TEXT_KIND, READING_KIND, CUTS_KIND, REFERENTS_KIND, LATEST, sha16, grammarFor, readingRows, cutsOf } from "./pharos-reading.mjs"; import { episodesByCarry, episodesBySurprise, groupOfSentence, blockAt, blocksOfText } from "./fold-episodes.mjs"; import { packRows, unpackRows, PACK_SCHEMA } from "./reading-pack.mjs";
export const MARKS_KIND = "text-marks";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const pharosLib = () => [process.env.PHAROS_HOME].filter(Boolean).map((p) => path.join(path.resolve(p), "lib", "pharos.mjs")).find((f) => fs.existsSync(f));
const canon = (v) => (Array.isArray(v) ? `[${v.map(canon).join(",")}]` : v && typeof v === "object" ? `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${canon(v[k])}`).join(",")}}` : JSON.stringify(v));

/** foldReferents({ text, rows, cuts, language }) -> { body } | { gap, why }: pure; one text's text-referents body from its three entries' bodies. */
// `kinds` (PREREG-ROUND34): which kinds of referent the fold nominates beyond names and he/she. Absent, the body is what it was (names, the presence rung): { speakers: true, nominals: "strict" | "definite" | "head", neuter: { window } }.
// AN ID BELONGS TO THE WHOLE THAT MINTED IT (2026-11-28). The fold names a referent by a hash of its words (ref:name:<hash>, ref:nominal:<hash>, ref:speaker). Inside one text that is a sound local key. Carried out of the text
// unchanged it would say that every "John Smith", every "report" and every speaker in every document is one being: a corpus-level judgement made by nobody. So a referent's id is SCOPED to its text: ref:<scope>:name:<hash>, where
// the scope is the text's own address (its sha16). What two texts share is then only the KEY (keyOfRef: the id without its scope), which is evidence a later, corpus-level reader may weigh ("the same name occurs in both") and
// never an identity. scopeRefs(body, scope) renames every ref in a folded body; foldReferents({ scope }) applies it; with no scope the body is what it was (a text read on its own, its keys local by construction).
const SCOPED = (ref, scope) => (typeof ref === "string" && ref.startsWith("ref:") ? `ref:${scope}:${ref.slice(4)}` : ref);
export const keyOfRef = (ref, scope) => (scope && typeof ref === "string" && ref.startsWith(`ref:${scope}:`) ? `ref:${ref.slice(5 + scope.length)}` : ref);
export function scopeRefs(body, scope) {
  if (!scope) return body; const R = (r) => SCOPED(r, scope);
  return { ...body, scope, referents: body.referents.map((r) => ({ ...r, ref: R(r.ref) })), held: (body.held ?? []).map((h) => ({ ...h, cands: h.cands.map(([r, a]) => [R(r), a]), bound: h.bound == null ? h.bound : R(h.bound) })), faces: Object.fromEntries(Object.entries(body.faces ?? {}).map(([k, v]) => [R(k), v])),
    guess: (body.guess ?? []).map((g) => ({ ...g, ref: R(g.ref) })), ...(body.neuter ? { neuter: body.neuter.map((n) => ({ ...n, ref: R(n.ref) })) } : {}), ...(body.relative ? { relative: body.relative.map((n) => ({ ...n, ref: R(n.ref) })) } : {}), ...(body.same ? { same: body.same.map(([a, b]) => [R(a), R(b)]) } : {}) };
}
// `names` and `settle` (opt-in): how the names are joined (beingsFromRows' own option) and a last join over them, BEFORE the pronouns are bound, so one being does not compete with itself for a "he". Absent, the body is what it was.
export function foldReferents({ text, rows, cuts, language = "eng", kinds = null, scope = null, blocks = null, names = undefined, settle = null }) { const r = foldReferentsLocal({ text, rows, cuts, language, kinds, blocks, names, settle }); return r.body ? { body: scopeRefs(r.body, scope) } : r; }
function foldReferentsLocal({ text, rows, cuts, language = "eng", kinds = null, blocks = null, names = undefined, settle = null }) {
  if (typeof text !== "string" || !Array.isArray(rows) || !rows.length) return { gap: "no_rows", why: "the log holds no text-reading rows for this text" };
  const B0 = beingsFromRows(rows, names), B = settle ? settle(B0) : B0, O = canonicalReaderOptions(), pp = O.pronounPresence(language);
  const cast = B.beings.map((b) => { const longest = [...b.spans].sort((x, y) => (y[1] - y[0]) - (x[1] - x[0]) || x[0] - y[0])[0]; return { ref: b.ref, surface: text.slice(longest[0], longest[1]), mentionSpans: b.spans }; });
  const out = { referents: cast.map((c) => ({ ref: c.ref, face: c.surface, spans: c.mentionSpans, pronouns: [] })), held: [], faces: Object.fromEntries(cast.map((c) => [c.ref, c.surface])), guess: [],
    fold: { beings: "the-fold/fold-coref.mjs#beingsFromRows over the text-reading rows", pronouns: "adapters/text/pronouns.js#resolvePronounsByPresence with read-process.mjs#canonicalReaderOptions", names_held_open: B.counts.ambiguous, gaps: [] } };
  if (!pp || pp.gap) { out.fold.gaps.push(pp?.gap ?? { gap: "pronoun_presence_no_register" }); return { body: out }; }
  const sentences = (cuts ?? []).map(([a, b]) => ({ text: text.slice(a, b), offset: a })), mentions = B.mentions.map((m) => ({ ref: m.being, start: m.at, end: m.end }));
  let np = []; try { const nf = O.namePersonhood(language); if (typeof nf === "function") np = [...(nf({ text, cast }) ?? [])]; } catch { np = []; }
  let priorGender = null; try { const gf = O.genderPrior(language); if (typeof gf === "function") { const g = gf({ text, cast }); if (g?.size) priorGender = g; } } catch { priorGender = null; }
  const common = { nonPersonal: np, nonPersonalSoft: pp.nonPersonalSoft ?? true, ...(priorGender ? { priorGender } : {}) };
  const r = resolvePronounsByPresence(sentences, mentions, { ...pp, ...common, keepCandidates: true });
  const chosen = new Map(r.bindings.map((b) => [b.offset, b.referentId])), byRef = new Map(out.referents.map((x) => [x.ref, x]));
  for (const b of r.bindings) byRef.get(b.referentId)?.pronouns.push([b.offset, b.offset + b.pronoun.length]);
  out.held = (r.candidateLog ?? []).map((c) => ({ pronoun: c.pronoun, at: [c.offset, c.offset + c.pronoun.length], cands: c.cands, bound: chosen.get(c.offset) ?? null }));
  const gd = O.pronounGuess(language);
  if (gd) { const g = resolvePronounsByPresence(sentences, mentions, { ...pp, ...gd, ...common }); out.guess = g.bindings.map((b) => ({ at: [b.offset, b.offset + b.pronoun.length], ref: b.referentId, confident: chosen.get(b.offset) === b.referentId })); }
  for (const g of r.gaps ?? []) out.fold.gaps.push(g);
  if (kinds) {
    out.fold.kinds = kinds; const add = (ref, kind, span) => { let x = byRef.get(ref); if (!x) { x = { ref, face: null, kind, spans: [], pronouns: [] }; byRef.set(ref, x); out.referents.push(x); } if (!x.spans.some((q) => q[0] === span[0])) x.spans.push(span); return x; };
    // BLOCKS AND EPISODES (PREREG-ROUND36; fold-episodes.mjs). `blocks` is what the document declares; kinds.speakers === "turn" lets a declared speaker's turn say who I and you are; kinds.episodes finds the reader's own episodes and writes them.
    if (kinds.speakers) for (const m of speakersFromRows(rows, kinds.speakers === "turn" ? { blocks } : {}).mentions) add(m.being, "speaker", [m.at, m.end]);
    if (kinds.nested) for (const m of nestedNames(rows, B)) { const x = byRef.get(m.being); if (x && !x.spans.some((q) => q[0] === m.at && q[1] === m.end)) x.spans.push([m.at, m.end]); }
    let nominal = null; if (kinds.nominals) { nominal = nominalsFromRows(rows, { rule: kinds.nominals, compounds: kinds.compounds === true }); const keep = new Set(nominal.referents.filter((x) => !x.single).map((x) => x.ref)); for (const m of nominal.mentions) if (keep.has(m.being)) add(m.being, "nominal", [m.at, m.end]); }
    // which referent stands at a token: a name's every token, a noun's own (a noun met once is known here though not yet listed)
    const at = new Map(); for (const m of nominal?.mentions ?? []) at.set(m.at, { ref: m.being, span: [m.at, m.end], kind: "nominal" }); for (const r of rows) if (r.at != null && r.upos === "PROPN") { const m = B.mentions.find((x) => x.at <= r.at && r.end <= x.end); if (m) at.set(r.at, { ref: m.being, span: [m.at, m.end], kind: null }); }
    const admit = (x) => { if (x.kind === "nominal") add(x.ref, "nominal", x.span); return x.ref; };   // ADMIT (kinds.admit): a noun met once becomes a listed referent when something else in the rows is found to be it
    let groupOf = null;
    if (kinds.episodes || kinds.neuter?.scope === "episode") { const all = [...B.mentions, ...(nominal?.mentions ?? []).filter((m) => byRef.has(m.being)), ...speakersFromRows(rows, kinds.speakers === "turn" ? { blocks } : {}).mentions]; const ec = episodesByCarry(rows, all), es = kinds.episodes === "both" ? episodesBySurprise(rows) : null;
      out.episodes = { by: "carry", window: 2, boundaries: ec.boundaries, cut: ec.cut, ...(es ? { surprise: { boundaries: es.boundaries, cut: es.cut, refused: es.refused ?? null } } : {}) }; if (kinds.neuter?.scope === "episode") { const g = groupOfSentence(ec.boundaries); groupOf = (x) => g(x.s); } }
    if (kinds.neuter?.scope === "block" && blocks?.length) groupOf = (x) => blockAt(blocks, Array.isArray(x.at) ? x.at[0] : x.at);
    if (kinds.neuter) { const persons = new Set(out.guess.map((g) => g.ref)); const pool = [...(nominal?.mentions ?? []), ...B.mentions.map((m) => ({ ...m, number: "", subject: false }))]; out.neuter = neuterFromRows(rows, pool, { window: kinds.neuter.window ?? 2, exclude: kinds.neuter.things === true ? persons : new Set(), gendered: kinds.neuter.gendered ? new Set(out.held.filter((h) => !out.guess.some((g) => g.at[0] === h.at[0])).map((h) => h.at[0])) : null, groupOf }).bindings.map((x) => ({ at: x.at, ref: x.ref }));
      if (kinds.admit) for (const n of out.neuter) { const m = (nominal?.mentions ?? []).find((q) => q.being === n.ref); if (m && !byRef.has(n.ref)) add(n.ref, "nominal", [m.at, m.end]); } }
    // THE PRECISE CONSTRUCTS (kinds.constructs: { relatives, appositions }): identity the parse states. A relative pronoun is a mention of its noun's referent; an apposition makes two referents one (`same`: pairs a reader merges).
    if (kinds.constructs) { const C = constructsFromRows(rows); out.fold.constructs = { relatives: 0, appositions: 0 };
      if (kinds.constructs.relatives) for (const r of C.relatives) { const x = at.get(r.nounAt); if (!x) continue; const ref = kinds.admit ? admit(x) : x.ref; if (!byRef.has(ref)) continue; (out.relative ??= []).push({ at: [r.at, r.end], ref }); out.fold.constructs.relatives++; }
      if (kinds.constructs.appositions) for (const a of C.appositions) { const x = at.get(a.at), y = at.get(a.headAt); if (!x || !y || x.ref === y.ref) continue; if (kinds.admit) { admit(x); admit(y); } if (!byRef.has(x.ref) || !byRef.has(y.ref)) continue; (out.same ??= []).push([y.ref, x.ref]); out.fold.constructs.appositions++; } }
  }
  return { body: out };
}

// ── THE REFERENTS, PACKED (2026-11-28, PREREG-ROUND34 ADDENDUM-2) ────────────────────────────────────────────────────────────────────────
// Measured on one 320,000-character book: the text-referents body was 2,921,808 bytes of JSON, 82% of it the held spectrum (for every
// he/she pronoun, every being present), against 242,163 for the packed rows. The spectrum is a pure function of the marks: it is NOT
// stored; a reader that needs it folds it again (foldReferents) for the text it is asking about. What is kept is who is mentioned where:
//   packReferents(body) -> Buffer   Referents@1: the referents (a name or nominal ref as its 8 hash bytes, any other as a string), then
//                                   every mention in text order as (address delta, length, referent, how), squeezed. `how`: 0 a mention,
//                                   1 a pronoun the default rung bound, 2 a guess it did not confirm, 3 a confident guess, 4 an it/they,
//                                   5 a pronoun the default rung bound and the guess gave to the same referent.
//   unpackReferents(buffer, text) -> { referents: [{ ref, face, kind?, spans, pronouns }], guess, neuter, faces }  (no `held`); a face is
//                                   the text at the referent's longest mention, so with no text the faces are null.
import zlib from "node:zlib";
const RP = { NAME: "ref:name:", NOMINAL: "ref:nominal:" }, HEX16 = (x) => x.length === 16 && [...x].every((c) => "0123456789abcdef".includes(c));
const putV = (o, n) => { do { let b = n % 128; n = Math.floor(n / 128); if (n > 0) b |= 128; o.push(b); } while (n > 0); };
export const REFERENTS_PACK = "Referents@1";
export function packReferents(body) {
  // a ref a guess or an it/they names that is no listed referent (a nominal met once: the fold lists a nominal only when it recurs) is carried as a ref ONLY: kept for the mention that names it, not listed back
  const scope = body.scope ?? null, L = (r) => keyOfRef(r, scope); body = scope ? { ...body, referents: body.referents.map((r) => ({ ...r, ref: L(r.ref) })), guess: (body.guess ?? []).map((g) => ({ ...g, ref: L(g.ref) })), neuter: (body.neuter ?? []).map((n) => ({ ...n, ref: L(n.ref) })) } : body;   // the scope is written once, not in every ref
  const listed = body.referents, only = [...new Set([...(body.guess ?? []), ...(body.neuter ?? [])].map((x) => x.ref))].filter((r) => !listed.some((x) => x.ref === r)).map((ref) => ({ ref, kind: "\u0000only" }));
  const all = [...listed, ...only], refs = all.map((r) => r.ref), ix = new Map(refs.map((r, i) => [r, i])), ms = [];
  for (const r of body.referents) { for (const [a, b] of r.spans ?? []) ms.push([a, b - a, ix.get(r.ref), 0]); for (const [a, b] of r.pronouns ?? []) ms.push([a, b - a, ix.get(r.ref), 1]); }
  // a pronoun the default rung bound AND the guess gave to the same referent is one record (how 5); where they differ, or only one spoke, each keeps its own
  const byAt = new Map(ms.filter((m) => m[3] === 1).map((m) => [m[0], m]));
  for (const g of body.guess ?? []) { const d = byAt.get(g.at[0]), r = ix.get(g.ref); if (d && d[2] === r && g.confident) d[3] = 5; else ms.push([g.at[0], g.at[1] - g.at[0], r, g.confident ? 3 : 2]); }
  for (const n of body.neuter ?? []) ms.push([n.at[0], n.at[1] - n.at[0], ix.get(n.ref), 4]);
  ms.sort((x, y) => x[0] - y[0] || x[3] - y[3] || x[2] - y[2]);
  const o = []; { const sb = Buffer.from(scope ?? "", "utf8"); putV(o, sb.length); o.push(...sb); } putV(o, refs.length);
  for (const r of all) { const code = r.ref.startsWith(RP.NAME) && HEX16(r.ref.slice(RP.NAME.length)) ? 0 : r.ref.startsWith(RP.NOMINAL) && HEX16(r.ref.slice(RP.NOMINAL.length)) ? 1 : 2, kind = r.kind === "speaker" ? 1 : r.kind === "nominal" ? 2 : r.kind == null ? 0 : r.kind === "\u0000only" ? 3 : -1;
    if (kind < 0) throw new TypeError(`packReferents: unknown referent kind ${r.kind}`); o.push(code * 4 + kind); if (code < 2) o.push(...Buffer.from(r.ref.slice(code === 0 ? RP.NAME.length : RP.NOMINAL.length), "hex")); else { const b = Buffer.from(r.ref, "utf8"); putV(o, b.length); o.push(...b); } }
  putV(o, ms.length); let cur = 0; for (const [a, len, ref, how] of ms) { putV(o, a - cur); putV(o, len); putV(o, ref); o.push(how); cur = a; }
  return Buffer.concat([Buffer.from([0x53]), zlib.brotliCompressSync(Buffer.from(o), { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 9 } })]);
}
export function unpackReferents(buffer, text = null) {
  if (buffer[0] !== 0x52 && buffer[0] !== 0x53) throw new TypeError("unpackReferents: not a Referents@1 pack"); const b = zlib.brotliDecompressSync(buffer.subarray(1)); let i = 0;
  const get = () => { let n = 0, mul = 1; for (;;) { const x = b[i++]; n += (x & 127) * mul; if (x < 128) return n; mul *= 128; } };
  let scope = null; if (buffer[0] === 0x53) { const n = get(); scope = n ? b.subarray(i, i + n).toString("utf8") : null; i += n; }   // 0x52: the earlier form, with no scope
  const referents = []; for (let n = get(); n > 0; n--) { const c = b[i++], code = c >> 2, kind = c & 3; let ref; if (code < 2) { ref = (code === 0 ? RP.NAME : RP.NOMINAL) + b.subarray(i, i + 8).toString("hex"); i += 8; } else { const len = get(); ref = b.subarray(i, i + len).toString("utf8"); i += len; }
    referents.push({ ref, face: null, ...(kind === 1 ? { kind: "speaker" } : kind === 2 ? { kind: "nominal" } : kind === 3 ? { only: true } : {}), spans: [], pronouns: [] }); }
  const guess = [], neuter = []; let cur = 0;
  for (let n = get(); n > 0; n--) { const a = cur + get(), len = get(), r = referents[get()], how = b[i++]; cur = a; const sp = [a, a + len];
    if (how === 0) r.spans.push(sp); else if (how === 1) r.pronouns.push(sp); else if (how === 5) { r.pronouns.push(sp); guess.push({ at: sp, ref: r.ref, confident: true }); } else if (how === 2 || how === 3) guess.push({ at: sp, ref: r.ref, confident: how === 3 }); else neuter.push({ at: sp, ref: r.ref }); }
  guess.sort((x, y) => x.at[0] - y.at[0]);
  const faces = {}; for (const r of referents) if (r.kind == null && !r.only && r.spans.length) { const l = [...r.spans].sort((x, y) => (y[1] - y[0]) - (x[1] - x[0]) || x[0] - y[0])[0]; r.face = text == null ? null : text.slice(l[0], l[1]); faces[r.ref] = r.face; }
  const body = { referents: referents.filter((r) => !r.only), guess, neuter, faces }; if (!scope) return body;
  const S = scopeRefs({ ...body, held: [] }, scope); return { scope, referents: S.referents, guess: S.guess, neuter: S.neuter, faces: S.faces };
}
/** referentsOf(P, h, entry, text) -> the entry's referents in the canonical shape, whether it holds them as JSON or as a Referents@1 blob. */
export function referentsOf(P, h, entry, text = null) {
  if (!entry?.body?.blob) return entry?.body ?? null;
  const pack = P.getBlob(h, entry.body.blob); return pack ? { ...unpackReferents(pack, text), ...(entry.body.same ? { same: entry.body.same } : {}), ...(entry.body.relative ? { relative: entry.body.relative } : {}), ...(entry.body.episodes ? { episodes: entry.body.episodes } : {}), fold: entry.body.fold } : null;
}

// THE CANONICAL FOLD (2026-11-28): the one place that says which encoding and which kinds the fold uses, so every door uses the same. It is the configuration round 35 measured (identity/novels/NOVELS-RESULTS-ROUND35.md:
// 52.65 CoNLL on GUM test against round 34's 48.08 and the read's 30.35); round 36's additions (speakers by declared turn, episodes) were falsified there and are NOT in it. Change it here, with a round, never in a caller.
export const CANONICAL_FOLD = Object.freeze({ codec: Object.freeze({ clitics: true, lexicon: true }), kinds: Object.freeze({ speakers: true, nominals: "head", compounds: true, neuter: Object.freeze({ window: 2 }), admit: true, constructs: Object.freeze({ appositions: true }) }), round: "35" });
/** foldText(text, { language, log, dir, writer, source, blocks }) -> { marks, sha, rows, written, fold: { written, reused, gaps } } | { gap, why }
 *  THE FOLD'S OWN DOOR: one text in, its packed marks and its packed, scoped referents left in the pharos log named, under the canonical fold. `blocks` defaults to what the text declares by layout (fold-episodes.mjs blocksOfText).
 *  Reading the same text again writes nothing. A caller that wants another configuration calls writeMarks and writeFoldReferents itself and says so. */
export async function foldText(text, { language = "eng", log = process.env.PHAROS_LOG ?? "fold", dir = process.env.PHAROS ?? null, writer = "khora", source = null, blocks = undefined } = {}) {
  const m = await writeMarks(text, { language, log, dir, writer, source, codec: CANONICAL_FOLD.codec, blocks: blocks === undefined ? blocksOfText(text) : blocks }); if (m.gap) return m;
  const f = await writeFoldReferents({ log, dir, writer, language, only: [m.sha], textOf: () => text, kinds: CANONICAL_FOLD.kinds, compact: true });
  return { ...m, fold: { written: f.written, reused: f.reused, gaps: f.gaps } };
}

/** writeMarks(text, { language, log, dir, writer, source }) -> { marks: id, sha, rows, bytes, written } | { gap, why }
 *  THE ENCODING AS ONE SMALL ENTRY (PREREG-ROUND34 ADDENDUM-1). Where pharos-reading.mjs writeReading leaves the text and its rows as JSON
 *  (three entries, about 100 bytes of log for a character of text), this leaves the rows PACKED as a blob (reading-pack.mjs: labels, heads,
 *  addresses; not the text) and one entry that names it:
 *    text-marks  INS·Figure  addr marks:<sha16(text)>  body { source, language, parser, rows, cuts, blob, bytes, pack }   latest by descent
 *  The text is not written: `source` says where it lives (a document address); a fold that needs a form opens the text there. */
export async function writeMarks(text, { language = "eng", log = process.env.PHAROS_LOG ?? "fold", dir = process.env.PHAROS ?? null, writer = "khora", source = null, codec = null, blocks = null } = {}) {   // blocks (PREREG-ROUND36): what the document declares (fold-episodes.mjs), kept with the marks
  const lib = pharosLib(); if (!lib) return { gap: "no_pharos", why: "pharos was not found (set PHAROS_HOME)" };
  const g = await grammarFor(language, codec ?? {}); if (g.gap) return g;   // codec (PREREG-ROUND35): { clitics, lexicon }, the options pharos-reading.mjs grammarFor takes; what ran is written in the entry
  const P = await import(pathToFileURL(lib).href), h = P.open(log, { writer, ...(dir ? { dir } : {}) });
  if (typeof P.latestOf !== "function") return { gap: "pharos_without_latest", why: "this pharos has no latestOf; update the pharos checkout" };
  if (P.latestRuleOf(h, MARKS_KIND).rule !== LATEST) P.weave(h, { cell: "DEF·Figure", kind: "kind", addr: `kind:${MARKS_KIND}`, body: { name: MARKS_KIND, cell: "INS·Figure", why: "the codec's rows for a text, packed with their addresses and without the text: nominations by the UD parser prior, not definitions", schema: { latest: LATEST } } });
  const sha = sha16(text), rows = readingRows(g, text), pack = packRows(rows), blob = P.putBlob(h, pack);
  const body = { source: source ?? `text:${sha}`, language, parser: g.prior, ...(g.lexicon ? { lexicon: g.lexicon } : {}), ...(g.tokenizerSource ? { tokenizer: g.tokenizerSource } : {}), rows: rows.length, cuts: cutsOf(g, text), ...(blocks?.length ? { blocks } : {}), blob, bytes: pack.length, pack: PACK_SCHEMA };
  const prev = P.latestOf(h, { kind: MARKS_KIND, addr: `marks:${sha}` }); if (!prev.gap && !prev.contested && prev.entries[0] && canon(prev.entries[0].body) === canon(body)) return { marks: prev.entries[0].id, sha, rows: rows.length, bytes: pack.length, written: false };
  const e = P.weave(h, { cell: "INS·Figure", kind: MARKS_KIND, addr: `marks:${sha}`, body, basis: { door: "the-fold/pharos-reading.mjs#readingRows, packed by reading-pack.mjs (the encoding only: no cast, no binding)", nominated: g.prior } });
  return { marks: e.id, sha, rows: rows.length, bytes: pack.length, written: true };
}

/** writeFoldReferents({ log, dir, writer, language, only }) -> { texts, written, reused, gaps: [{ text, gap }], touched, total } | { gap, why }
 *  BACKWARD, ONE TEXT AT A TIME. For each text asked for (`only`: its sha16s; absent: every text address in the log) the three entries it
 *  needs and its own earlier trace are each asked of the log by pharos latestOf: the LATEST DEFINITION of that one address, read backward
 *  under the rule the kind declares (descent: stop on proof). The risk of that read is reading more than was needed, never a wrong entry.
 *  A kind that has not said what latest means, or an address with two rival heads, is a typed gap (no_latest_rule, contested), not a pick. */
export async function writeFoldReferents({ log = process.env.PHAROS_LOG ?? "fold", dir = process.env.PHAROS ?? null, writer = "khora", language = null, only = null, kinds = null, textOf = null, compact = false } = {}) {
  const lib = pharosLib(); if (!lib) return { gap: "no_pharos", why: "pharos was not found (set PHAROS_HOME); the fold reads and writes only the pharos" };
  const P = await import(pathToFileURL(lib).href), h = P.open(log, { writer, ...(dir ? { dir } : {}) });
  if (typeof P.latestOf !== "function") return { gap: "pharos_without_latest", why: "this pharos has no latestOf (the kind's declared rule for what counts as latest); update the pharos checkout" };
  if (P.latestRuleOf(h, REFERENTS_KIND).rule !== LATEST) P.weave(h, { cell: "DEF·Figure", kind: "kind", addr: `kind:${REFERENTS_KIND}`, body: { name: REFERENTS_KIND, cell: "INS·Figure", why: "the reader's referents for a text: each with its face and the spans of every mention, pronouns bound by presence", schema: { latest: LATEST } } });
  const shas = only ?? [...new Set([...(P.fold(h, { kind: TEXT_KIND }).entries ?? []).map((e) => e.addr.slice(TEXT_KIND.length + 1)), ...(P.fold(h, { kind: MARKS_KIND }).entries ?? []).map((e) => e.addr.slice("marks:".length))])];   // with no `only` the addresses are listed forward (a batch); each is still answered backward
  const out = { texts: 0, written: 0, reused: 0, gaps: [], touched: 0, total: 0 };
  const ask = (kind, addr) => { const r = P.latestOf(h, { kind, addr }); out.touched += r.touched ?? 0; out.total += r.total ?? 0; if (r.gap) return { gap: r.gap }; if (r.contested) return { gap: "contested", heads: r.entries.map((e) => e.id) }; return { entry: r.entries[0] ?? null }; };
  for (const sha of shas) {
    out.texts++;
    // THE PACKED PATH: a text whose encoding is a text-marks entry (writeMarks). Its rows come from the blob, opened against the text the caller's `textOf(sha, marksEntry)` gives (the text is not in the log); one question for the marks, one for the earlier trace.
    if (typeof textOf === "function") { const mk = ask(MARKS_KIND, `marks:${sha}`);
      if (!mk.gap && mk.entry) { const prev = ask(REFERENTS_KIND, `referents:${sha}`); if (prev.gap) { out.gaps.push({ text: sha, gap: prev.gap, of: "referents" }); continue; }
        const text = textOf(sha, mk.entry), pack = P.getBlob(h, mk.entry.body.blob); if (typeof text !== "string" || !pack) { out.gaps.push({ text: sha, gap: typeof text !== "string" ? "no_text_at_source" : "blob_missing" }); continue; }
        const r = foldReferents({ text, rows: [...unpackRows(pack, text)], cuts: mk.entry.body.cuts, language: language ?? mk.entry.body.language ?? "eng", kinds, scope: sha, blocks: mk.entry.body.blocks ?? null }); if (r.gap) { out.gaps.push({ text: sha, gap: r.gap }); continue; }
        // COMPACT (`compact: true`): the entry names a Referents@1 blob (who is mentioned where; the held spectrum is not stored, it is folded again on ask) instead of holding the JSON body.
        let body = r.body; if (compact) { const pk = packReferents(r.body), blob = P.putBlob(h, pk); body = { blob, bytes: pk.length, pack: REFERENTS_PACK, referents: r.body.referents.length, mentions: r.body.referents.reduce((n, x) => n + x.spans.length, 0) + (r.body.guess?.length ?? 0) + (r.body.neuter?.length ?? 0), held: "not stored: a function of the marks, folded again on ask", scope: r.body.scope ?? null, ...(r.body.same?.length ? { same: r.body.same } : {}), ...(r.body.relative?.length ? { relative: r.body.relative } : {}), ...(r.body.episodes ? { episodes: r.body.episodes } : {}), fold: r.body.fold }; }
        if (prev.entry && canon(prev.entry.body) === canon(body)) { out.reused++; continue; }
        P.weave(h, { cell: "INS·Figure", kind: REFERENTS_KIND, addr: `referents:${sha}`, body, of: [mk.entry.id], basis: { by: "khora.fold", note: "folded from the latest text-marks entry at this address (pharos latestOf, by descent), cited in `of`, opened against the text at its source; no reader ran" } }); out.written++; continue; } }
    const t = ask(TEXT_KIND, `text:${sha}`), rd = ask(READING_KIND, `reading:${sha}`), ct = ask(CUTS_KIND, `cuts:${sha}`), prev = ask(REFERENTS_KIND, `referents:${sha}`);
    const bad = [["text", t], ["reading", rd], ["cuts", ct], ["referents", prev]].find(([, x]) => x.gap); if (bad) { out.gaps.push({ text: sha, gap: bad[1].gap, of: bad[0], ...(bad[1].heads ? { heads: bad[1].heads } : {}) }); continue; }
    if (!t.entry) { out.gaps.push({ text: sha, gap: "no_text" }); continue; }
    const r = foldReferents({ text: t.entry.body?.text, rows: rd.entry?.body?.rows, cuts: ct.entry?.body?.cuts, language: language ?? t.entry.body?.language ?? "eng", kinds, scope: sha });
    if (r.gap) { out.gaps.push({ text: sha, gap: r.gap }); continue; }
    if (prev.entry && canon(prev.entry.body) === canon(r.body)) { out.reused++; continue; }
    P.weave(h, { cell: "INS·Figure", kind: REFERENTS_KIND, addr: `referents:${sha}`, body: r.body, of: [t.entry.id, rd.entry.id, ...(ct.entry ? [ct.entry.id] : [])], basis: { by: "khora.fold", note: "folded from the latest text, cuts and reading entries at this address (pharos latestOf, by descent), cited in `of`; no reader ran; the presence rung is khora's own, with the canonical options" } });
    out.written++;
  }
  return out;
}
