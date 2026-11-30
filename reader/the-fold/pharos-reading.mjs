// the-fold/pharos-reading.mjs: THE READING, WRITTEN INTO THE PHAROS (khora's half of the same-versus-other pipeline). Khora already records every read as an ACT (pharos-gate.mjs recordRead: sha, capacities,
// counts). This writes what the reading SAID about the text, as the entries the other repos read by kind, so no repo has to import khora to use a reading:
//   text          INS·Ground   addr text:<sha16(text)>     body { text, language }
//   text-reading  INS·Figure   addr reading:<sha16(text)>  body { rows }   of [the text entry]    rows = the reader's dependency rows { s, id, form, lemma, upos, feats, head, deprel }, s = the sentence
//   text-cuts     SEG·Figure   addr cuts:<sha16(text)>      body { cuts: [[start, end], ...] } of [the text entry]   the OBSERVATION "there is a cut here": the sentence cut offsets of khora's tokenizer. "This is a sentence" is a DEFINITION, and Penelope's.
//   The sentence index `s` and the labels in the rows (upos, feats, deprel) are NOMINATIONS by the UD parser prior, not definitions: the reading says so in its basis.
//   text-referents INS·Figure addr referents:<sha16(text)> body { referents: [{ ref, face, spans: [[at, end], ...] }] }  (only with { referents: true }: the canonical door's own cast, pronouns bound by presence)
// The rows come from the UD parser prior the reader's own clause layer is built on (adapters/text/ud-parser.js, the prior read through the prior door), with the reader's one sentence cut and tokenizer.
// It is a DERIVED write of the reading, not a second reading of meaning: no claims, no referents are decided here (khora reads; janus links; penelope judges). It is called with a text the canonical
// door (readToWeft) has read; a language with no parser prior is a typed gap, never another language's parse. Idempotent: an entry already at the address with the same body is not written again.
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";
import { loadModel, analyse, tagWithPredicate, readJsonMaybeGz, loadLexiconFile, openModelFile } from "../adapters/text/ud-parser.js";
import { sentences, tokenize } from "../adapters/text/ud-tokenizer.js";
import { priorsHome } from "./prior-source.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
export const sha16 = (s) => crypto.createHash("sha256").update(String(s), "utf8").digest("hex").slice(0, 16);
export const canon = (v) => (Array.isArray(v) ? `[${v.map(canon).join(",")}]` : v && typeof v === "object" ? `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${canon(v[k])}`).join(",")}}` : JSON.stringify(v));   // pharos stores bodies with sorted keys
export const TEXT_KIND = "text", READING_KIND = "text-reading", REFERENTS_KIND = "text-referents", CUTS_KIND = "text-cuts", LATEST = "descent";
const MODELS = new Map();
export const codecCacheDir = () => process.env.FOLD_UD_CODECS || path.join(os.homedir(), ".fold", "ud-codecs");
const manifestRow = (dir, code) => { try { const j = JSON.parse(fs.readFileSync(path.join(dir ?? "", "ud-codecs.json"), "utf8")); return j.codecs?.[code] ?? null; } catch { return null; } };
// a language adapter's own tokenizer, used ONLY when the codec has no tokenizer prior: declared here with its giver, never a default for another language
const ADAPTER_TOKENIZERS = Object.freeze({ eng: { module: "../adapters/text/english-parser.js", name: "adapters/text/english-parser.js tokenize (the English adapter; cuts n't, 's and keeps dotted abbreviations, as UD English-EWT does)" } });
/** the parser (and tokenizer) prior for a language, from the prior door's home; a typed gap when absent */
// CLITICS (2026-11-28, PREREG-ROUND35; opt-in `{ clitics: true }`, off: byte-identical to before). A language whose treebank taught no tokenizer prior is cut on spaces and punctuation only, so English "I'm", "it's", "don't" reach
// the parser as one token each: the pronoun is lost and the parser, trained on split tokens, reads the rest of the clause worse. The split is already a measured prior, the one the canonical read's ear uses: janus
// priors/contractions-<stem>.json (ContractionPrior@1, from the treebank's own multi-word and glued tokens: each bound suffix with the precision of its peel rule). Its suffixes become the tokenizer's suffix clitics (the written
// characters are kept, so every piece still has its address), only those the prior marks as written with their own boundary; its whole-word splits that write no apostrophe ("cannot") become multi-word splits. Nothing is listed here: the prior is read.
function tokenizerFromContractions(dir, code) {
  const f = dir && path.join(dir, `contractions-${code}.json`); if (!f || !fs.existsSync(f)) return null;
  const j = JSON.parse(fs.readFileSync(f, "utf8")); if (j.schema !== "ContractionPrior@1") return null;
  const hyphenClitics = (j.suffixes ?? []).filter((x) => x.marked === true).map((x) => x.affix).filter((a) => typeof a === "string" && a.length),   // only an affix the prior calls MARKED (its boundary is written: an apostrophe): an unmarked one ("k" after a number) holds only for its host class, which a tokenizer cannot see
    plain = (w) => !w.includes("'") && !w.includes("\u2019");
  const mwt = Object.fromEntries(Object.entries(j.splits ?? {}).filter(([k, v]) => plain(k) && v.every(plain) && v.join("") === k));   // only a split that is a cut of the written word keeps every piece addressable
  return { hyphenClitics, mwt, source: `contractions-${code}.json (ContractionPrior@1)` };
}
// THE LEXICON THE PRIOR WAS TRAINED WITH (2026-11-28, PREREG-ROUND35; opt-in `{ lexicon: true }`). A parser prior's meta names the lexicon its tagger was trained with (English: priors/unimorph-eng-pos.json.gz) and its recorded scores
// were measured with it. This loader read the prior WITHOUT it (the canonical read's adapters/text/grammar-ud.js loads it), so the fold's rows came from a tagger missing an input it was fitted to. With the option the lexicon is
// loaded from the same prior home when the meta names one and the file is there; when it is named and absent the grammar says so (`lexiconGap`), never silently.
export async function grammarFor(code = "eng", { clitics = false, lexicon = false } = {}) {
  if (lexicon) { const key = `${code}\u0000lexicon${clitics ? "\u0000clitics" : ""}`; if (MODELS.has(key)) return MODELS.get(key); const base = await grammarFor(code, { clitics }); if (base.gap) return base;
    const dir = priorsHome().dir, opened = await openModelFile(path.join(dir, base.prior)), named = opened.meta?.lexicon ? path.join(dir, path.basename(opened.meta.lexicon)) : null, raw = { meta: opened.meta };   // openModelFile: the compiled feature index when it is cached (ud-parser.js), so a later start does not rebuild it
    const out = named && fs.existsSync(named) ? { ...base, parser: opened.load({ lex: await loadLexiconFile(named) }), lexicon: path.basename(named) } : { ...base, ...(named ? { lexiconGap: { gap: "lexicon_absent", named: raw.meta.lexicon } } : {}) }; MODELS.set(key, out); return out; }
  if (clitics) { const key = `${code}\u0000clitics`; if (MODELS.has(key)) return MODELS.get(key); const g = await grammarFor(code); const t = g.gap || g.tokenizer ? null : tokenizerFromContractions(priorsHome().dir, code); const out = t ? { ...g, tokenizer: t, tokenizerSource: t.source, adapterTokenize: undefined } : g; MODELS.set(key, out); return out; }
  if (MODELS.has(code)) return MODELS.get(code);
  // WHERE A CODEC LIVES (the isthmus, native/docs/THE-ISTHMUS.md): the committed priors home first, then this machine's CODEC CACHE ($FOLD_UD_CODECS, else ~/.fold/ud-codecs), where a codec whose treebank licence forbids
  // redistribution is built on use. The manifest (priors/ud-codecs.json, a prior read through the prior door) says which codecs are POINTED AT: one that is pointed at and not yet in the cache is the typed gap
  // `codec_not_vendored`, with its licence and source, never `no_parser_prior` (found 2026-11-28: nine Genesis languages the manifest holds were reported as having no prior because this door never looked).
  const dir = priorsHome().dir, cache = codecCacheDir(), places = [dir, cache].filter((d) => d && fs.existsSync(d)).map((d) => ({ d, files: fs.readdirSync(d) }));
  const find = (pred) => { for (const { d, files } of places) { const f = files.find(pred); if (f) return { d, f }; } return null; };
  const P = find((f) => f.startsWith(`ud-parser-${code}-`) && f.endsWith(".json.gz")), T = find((f) => f === `ud-tokenizer-${code}.json.gz`), pf = P?.f ?? null, tf = T?.f ?? null;
  let g;
  if (!P) { const row = manifestRow(dir, code);
    g = row && row.redistribute === false ? { code, gap: "codec_not_vendored", licence: row.licence ?? null, treebank: row.treebank ?? null, why: `${code}'s codec is pointed at (${row.licence}, not redistributed) and is not in the codec cache ${cache}; vendor it on this machine with janus scripts/vendor-ud-codec.mjs ${code}` }
      : { code, gap: "no_parser_prior", why: `no ud-parser-${code}-*.json.gz in ${dir ?? "the prior home"} or the codec cache, and the manifest does not point at one` }; }
  else g = { code, parser: loadModel(await readJsonMaybeGz(path.join(P.d, pf))), tokenizer: T ? await readJsonMaybeGz(path.join(T.d, tf)) : null, prior: pf, from: P.d === dir ? "priors" : "codec-cache" };
  // A MISSING TOKENIZER PRIOR IS SAID, NOT SILENT (found 2026-11-27: English has a parser prior and NO ud-tokenizer-eng, so "didn't", "dog's" and "U.S." reached a parser trained on split tokens unsplit). The gap is typed on the grammar;
  // where the language's own adapter has a tokenizer that makes the treebank's tokens (ADAPTER_TOKENIZERS), it is used in the prior's place and the grammar says which. KHORA_UD_TOKENS=prior switches the adapter tokenizer off (the old behaviour, for comparison).
  if (!g.gap && !g.tokenizer) { g.tokenizerGap = { gap: "tokenizer_absent", why: `no ud-tokenizer-${code}.json.gz in ${dir ?? "the prior home"}: tokens are cut on spaces and punctuation only` };
    if (ADAPTER_TOKENIZERS[code] && process.env.KHORA_UD_TOKENS !== "prior") { const A = await import(ADAPTER_TOKENIZERS[code].module); g.adapterTokenize = (sent) => A.tokenize(sent).map((t) => t.form); g.tokenizerGap.filledBy = ADAPTER_TOKENIZERS[code].name; } }
  MODELS.set(code, g); return g;
}
// grammarForSync(code, { clitics, lexicon }): the same grammar, loaded WITHOUT awaiting, for a door that is not async (read-process.mjs readToWeft, through the-fold/fold-door.mjs). The files are read and parsed in place
// (the compiled-index cache is async and is not used here), once per process and option set. The typed gaps are the same.
import zlib from "node:zlib";
const SYNC = new Map();
export function grammarForSync(code = "eng", { clitics = false, lexicon = false } = {}) {
  const key = `${code}|${clitics ? 1 : 0}|${lexicon ? 1 : 0}`; if (SYNC.has(key)) return SYNC.get(key);
  const dir = priorsHome().dir, files = dir && fs.existsSync(dir) ? fs.readdirSync(dir) : [], gz = (f) => JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(dir, f))).toString("utf8"));
  const pf = files.find((f) => f.startsWith(`ud-parser-${code}-`) && f.endsWith(".json.gz")), tf = files.find((f) => f === `ud-tokenizer-${code}.json.gz`);
  let g; if (!pf) g = { code, gap: "no_parser_prior", why: `no ud-parser-${code}-*.json.gz in ${dir ?? "the prior home"}` };
  else { const raw = gz(pf), named = lexicon && raw.meta?.lexicon ? path.join(dir, path.basename(raw.meta.lexicon)) : null, haveLex = named && fs.existsSync(named);
    g = { code, parser: loadModel(raw, haveLex ? { lex: new Map(Object.entries(gz(path.basename(named)).forms)) } : {}), tokenizer: tf ? gz(tf) : null, prior: pf, ...(haveLex ? { lexicon: path.basename(named) } : named ? { lexiconGap: { gap: "lexicon_absent", named: raw.meta.lexicon } } : {}) };
    if (clitics && !g.tokenizer) { const t = tokenizerFromContractions(dir, code); if (t) { g.tokenizer = t; g.tokenizerSource = t.source; } } }
  SYNC.set(key, g); return g;
}
/** cutsOf(g, text) -> [[start, end], ...]: where khora's one sentence cut falls in the text (an observation: the offsets only) */
export function cutsOf(g, text) {
  const out = []; let cur = 0;
  for (const sent of sentences(text, "und", g.tokenizer)) { const i = text.indexOf(sent, cur); if (i < 0) continue; out.push([i, i + sent.length]); cur = i + sent.length; }
  return out;
}
/** readingRows(g, text) -> rows with the sentence index: { s, id, form, lemma, upos, feats, head, deprel } (head 0 is the root) */
export function readingRows(g, text, { predicate = false } = {}) {   // predicate: opt-in repair, a clause with no verb gets the word the tagger finds closest to a verb (row.repaired = "predicate")
  const rows = []; let s = 0, cur = 0;
  for (const sent of sentences(text, "und", g.tokenizer)) {
    const forms = g.adapterTokenize ? g.adapterTokenize(sent) : tokenize(sent, g.tokenizer); if (!forms.length) continue;
    const base = text.indexOf(sent, cur), b0 = base < 0 ? null : base; if (b0 != null) cur = b0 + sent.length;
    let c = 0;                                                         // each token's UTF-16 offsets in the text (null if the tokenizer changed the form and it cannot be found)
    const at = forms.map((f) => { const i = b0 == null ? -1 : sent.indexOf(f, c); if (i < 0) return null; c = i + f.length; return [b0 + i, b0 + c]; });
    const fix = predicate ? tagWithPredicate(g.parser, forms) : null;
    for (const r of analyse(g.parser, forms, fix?.repaired ? fix.tags : null)) rows.push({ ...(fix?.repaired && r.id - 1 === fix.repaired.at ? { repaired: "predicate", repairGap: fix.repaired.gap } : {}), s, id: r.id, form: r.form, lemma: r.lemma, upos: r.upos, feats: r.feats ?? "", head: r.head < 0 ? 0 : r.head, deprel: r.deprel, ...(at[r.id - 1] ? { at: at[r.id - 1][0], end: at[r.id - 1][1] } : {}) });
    s++;
  }
  return rows;
}
// where pharos is: PHAROS_HOME, else a checkout beside this repo, else <repo>/pharos, else ~/Documents/pharos (the same places the gate looks)
export const pharosLib = () => [process.env.PHAROS_HOME, path.join(ROOT, "..", "pharos"), path.join(ROOT, "pharos"), path.join(os.homedir(), "Documents", "pharos")].filter(Boolean).map((p) => path.join(path.resolve(p), "lib", "pharos.mjs")).find((f) => fs.existsSync(f));
/**
 * writeReading(text, { language, log, dir, writer }) -> { text: id, reading: id, written: [kinds], skipped: [kinds] } or { gap, why }
 * log / dir name the pharos log (PHAROS_LOG, PHAROS as the other doors); the writer is "khora".
 */
export async function writeReading(text, { language = "eng", log = process.env.PHAROS_LOG ?? "fold", dir = process.env.PHAROS ?? null, writer = "khora", referents = false, readWeft = null } = {}) {
  const lib = pharosLib(); if (!lib) return { gap: "no_pharos", why: "pharos was not found (set PHAROS_HOME); khora writes readings only into the pharos" };
  const g = await grammarFor(language); if (g.gap) return g;
  const P = await import(pathToFileURL(lib).href), h = P.open(log, { writer, ...(dir ? { dir } : {}) });
  // WHAT COUNTS AS LATEST (2026-11-28; pharos latestOf): each kind says it in its own declaration. These are woven with a causal frontier, so the latest is the head by DESCENT: a re-read that follows an earlier one supersedes it, and two
  // writers who wrote without seeing each other are a contested address, never silently one. A kind already declared without the rule gets a later declaration that says it (the schema is entries; the newest stands).
  const declare = (kind, cell, why) => { const have = (P.fold(h, { kind: "kind" }).entries ?? []).filter((e) => e.body?.name === kind); if (!have.some((e) => e.body?.schema?.latest === LATEST)) P.weave(h, { cell: "DEF·Figure", kind: "kind", addr: `kind:${kind}`, body: { name: kind, cell, why, schema: { latest: LATEST } } }); };
  declare(TEXT_KIND, "INS·Ground", "a text, whole, as read"); declare(CUTS_KIND, "SEG·Figure", "the sentence cut offsets of the reader's tokenizer: an observation, not a definition of a sentence"); declare(READING_KIND, "INS·Figure", "the reader's dependency rows for a text: sentence, token, lemma, part of speech, features, head, relation");
  const addrT = `text:${sha16(text)}`, addrR = `reading:${sha16(text)}`, rows = readingRows(g, text), out = { written: [], skipped: [], rows: rows.length };
  const put = (kind, cell, addr, body, of = [], basis = undefined) => { const have = (P.fold(h, { kind, addr }).entries ?? []).find((e) => canon(e.body) === canon(body)); if (have) { out.skipped.push(kind); return have; } const e = P.weave(h, { cell, kind, addr, body, of, ...(basis ? { basis } : {}) }); out.written.push(kind); return e; };
  const t = put(TEXT_KIND, "INS·Ground", addrT, { text, language }), c = put(CUTS_KIND, "SEG·Figure", `cuts:${sha16(text)}`, { cuts: cutsOf(g, text) }, [t.id]), r = put(READING_KIND, "INS·Figure", addrR, { rows }, [t.id], { nominated: g.prior, note: "the labels (upos, feats, deprel) and the sentence index s are nominations by the UD parser prior, not definitions: defining belongs to Penelope" });
  const res = { ...out, text: t.id, cuts: c.id, reading: r.id, addr: { text: addrT, reading: addrR, cuts: `cuts:${sha16(text)}` }, parser: g.prior };
  if (referents) {                                                    // the canonical door's own cast: who each mention is, pronouns bound by presence. `readWeft` is the door (readToWeft), injected; it is asked for the held spectrum (readerOptions.pronounCandidates).
    if (typeof readWeft !== "function") return { ...res, gap: "no_door", why: "referents need the canonical door: pass readWeft (the-fold/read-process.mjs readToWeft)" };
    const w = readWeft(text, { language, readerOptions: { pronounCandidates: true } }), pron = new Map();      // the weft's own cast (ref, surface, mentionSpans) and its pronoun bindings by presence (pronoun, at, ref)
    for (const x of w.pronounsPresence ?? []) if (x.ref && Array.isArray(x.at)) { if (!pron.has(x.ref)) pron.set(x.ref, []); pron.get(x.ref).push([x.at[0], x.at[1]]); }
    const list = (w.cast ?? []).map((c) => ({ ref: c.ref, face: c.surface, spans: (c.mentionSpans ?? []).map(([a, b]) => [a, b]), pronouns: pron.get(c.ref) ?? [] })).filter((c) => c.spans.length || c.pronouns.length);
    declare(REFERENTS_KIND, "INS·Figure", "the reader's referents for a text: each with its face and the spans of every mention, pronouns bound by presence");
    // THE HELD SPECTRUM: each pronoun the rung considered, with EVERY candidate it scored (the rung's own activations, before any choice) and what it chose (or null). Written as evidence, never collapsed here: committing is not khora's act.
    const faceOf = new Map((w.cast ?? []).map((c) => [c.ref, c.surface])), held = (w.pronounsCandidates ?? []).map((c) => ({ pronoun: c.pronoun, at: [c.at[0], c.at[1]], cands: c.cands.map((x) => [x.ref, x.activation]), bound: c.bound ?? null }));
    const f = put(REFERENTS_KIND, "INS·Figure", `referents:${sha16(text)}`, { referents: list, held, faces: Object.fromEntries(faceOf) }, [t.id]); res.referents = f.id; res.addr.referents = `referents:${sha16(text)}`;
  }
  return res;
}
