// reading.js — THE READING PIPELINE'S FRONT DOOR under Node (2026-10-24; the hyperlexicon asked through its door since 2026-10-25).
//
// One call reads a document the canonical way and asks the hyperlexicon first. The read itself is synchronous
// (the-fold/read-core.mjs::readWith, through read-process.mjs::readToWeft); a lookup is not, so this door asks the hyperlexicon about
// the dotted forms the priors and the text cannot settle, then reads with the aliases it kept. The hyperlexicon is janus's ledger,
// asked through its door (janus native/organs/hyperlexicon/door.mjs, on loopback): its givers' claims sit there as candidates beside
// the concordance of every use; no giver's pack is read directly. Where no door answers, the entry says so (a typed gap), and the cut
// still has the priors' read-ahead dotted words (janus priors/dotted-<stem>.json, whose giver is the same hyperlexicon).
//
//   readDocument(text, { language, lexicon, address, category, quality, forWhom }) → Promise<WeftEntry@4>
//   readForDoor(text, { name, language, category, maxCharacters, lexicon }) → Promise<EORead@1> (POST /v1/read's body)
//   lexiconFor(language) → the hyperlexicon for a language, through its door (cached)
//   openSentences(sentences, { paragraphEnds, session, languages: those it may be in besides English }) → Promise<{ context, gaps, read(i) }>: a book's sentences for a caller that keeps rows by sentence, each read in its own bounded passage
//   readSentences(sentences, { paragraphEnds, session }) → Promise<{ verdicts, rowsOf(i), gaps, context }>: the same reading for a text short enough to hold
//   sentenceContext() · readingSession() · readySentences(): what a sentence's rows may depend on, by name; one errand's own dictionary organs; the codecs loaded ahead   (see A BOOK'S SENTENCES below)
//
// `lexicon`: "hyperlexicon" (the default; "local" is the same) · false (read without asking; the aliases are then the text's own and
// the prior's) · or a lexicon organ a caller built (organs/lexicon.js::makeHyperlexicon over its own door, or makeLexicon over a giver).
// HL_DOOR names the door (default http://127.0.0.1:11450).

import { PACKS as ASKS_PACKS } from "./adapters/text/grammar-packs.js";
import { composeCodec } from "./the-fold/composed-codec.mjs";
import { assertPharos, recordRead, weaveReaderOutcome, weaveReaderCorrection, readerOutcomes } from "./the-fold/pharos-gate.mjs";
import { readToWeft, canonicalReaderOptions, canonicalDeclension, noteMissingRuling, assertPrimed } from "./the-fold/read-process.mjs";
import { readCanonical } from "./the-fold/read-door-canonical.mjs";
import { priorsFor, consultAliases, abbreviationsFor, readDocument as readCore } from "./the-fold/read-core.mjs";
import { registerCodec } from "./the-fold/eot-codecs.mjs";
import { languageContextFor } from "./the-fold/language-context.js";
import { stemOf, iso1Of } from "./the-fold/language-grammar.js";
import { karakaRows } from "./adapters/text/karaka-total.mjs";
import { sniffByExemplar } from "./adapters/text/exemplar-pool.mjs";
import { nearestCellByString } from "./adapters/text/exemplar-pool.mjs";
import { makeHyperlexicon } from "./organs/lexicon.js";
import { wordsOf } from "./adapters/text/dictionary-words.js";
import { openPieces } from "./organs/pieces.js";
import { readFileSync } from "node:fs";

export { readToWeft } from "./the-fold/read-process.mjs";
export { readCanonical } from "./the-fold/read-door-canonical.mjs";
export { readWith, makeReader, relationsFor, priorsFor, buildPriors, abbreviationsFor, consultAliases } from "./the-fold/read-core.mjs";

const DOOR = () => (process.env.HL_DOOR || "http://127.0.0.1:11450").replace(/\/$/, "");
// A question to the door only reads, so one that met a dead line is asked again. The reader works for seconds without a pause, the door closes a line left idle for five, and the next question went out on it: ECONNRESET, taken
// for "no answer", and the read went on without its dictionary (all 15 English books of the 2026-12-22 library). A door that is down refuses every try at once. An answer that breaks off while it is being read is asked again too.
// The reader holds several lines open at once and they go dead together, so each try could be handed the next dead one: three were too few (2026-12-25, one library question in 106 refused while the door was up).
const DEAD = new Set(["ECONNRESET", "EPIPE", "UND_ERR_SOCKET"]), LINES = 40; // LINES: a declared bound on how many dead lines one question may meet
export const doorAsk = async (body) => {
  for (let i = 1; ; i++) {
    try {
      const r = await fetch(`${DOOR()}/v1/batch`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(60000) });
      return r.ok ? await r.json() : { gap: `the hyperlexicon's door (${DOOR()}) answered ${r.status}` };
    } catch (e) { if (i >= (DEAD.has(e?.cause?.code) ? LINES : 3) || e?.name === "TimeoutError") throw e; }
  }
};
const lexicons = new Map();
/** The code the givers file a language under. The reader's own table first; else the standard's own short form of the stem (cat → ca, hun → hu), which no list here has to keep: before 2026-12-22 a language
 *  missing from that table (Catalan, Esperanto, Hungarian, Afrikaans, Telugu) was read with no dictionary at all while the dictionary held it. */
// WHERE THE GIVER FILES A LANGUAGE UNDER ANOTHER CODE than the standard's. Measured, not recalled (2026-12-28, pack of 2026-12-27): of 120 words of each language's own Universal Declaration, the
// standard's code held none and this one held the count beside it. Until then Tagalog, Croatian and Guarani were refused, or read with another code's silence. Yue and Wu are filed under Chinese.
// NOW ON THE RECORD: tables/language-codes.json (scripts/build-language-codes.mjs), one row for each language and scheme, the dictionary's code measured the same way for every language of the Declaration.
// A code is looked up there, never worked out here. A language the table has no dictionary row for (it has no Declaration to measure on) falls to the standard's short form, as before.
let _codes; const recorded = () => { if (_codes === undefined) { try { _codes = new Map(); for (const r of JSON.parse(readFileSync(new URL("../tables/language-codes.json", import.meta.url), "utf8")).rows) _codes.set(`${r.scheme}|${r.language}`, r.code); } catch { _codes = null; } } return _codes; };
/** codeOf(language, scheme) → the code that giver files the language under | null (recorded: that giver holds too little of it) | undefined (not recorded) */
export function codeOf(language, scheme) { return recorded()?.get(`${scheme}|${language}`); }
export function giverCode(language) {
  // a stem the reader's own table does not know (a held codec with no word-class file beside it: Haitian Creole, Nigerian Pidgin, Persian were read with NO dictionary) is still a code the standard knows
  const stem = stemOf(language) ?? (String(language ?? "").trim().toLowerCase().split(/[-_]/)[0] || null); if (!stem) return null; // regex-ok: a language tag's own separators
  const filed = codeOf(stem, "wiktionary-en"); if (filed) return filed;
  const own = iso1Of(stem); if (own) return own;
  try { return new Intl.Locale(Intl.getCanonicalLocales(stem.split("-")[0])[0]).language; } catch { return stem; }
}
export function lexiconFor(language) {
  const code = giverCode(language);
  if (!code) return null;
  if (!lexicons.has(code)) lexicons.set(code, makeHyperlexicon({ ask: doorAsk, lang: code, door: DOOR() }));
  return lexicons.get(code);
}
// WHAT A WORD NEVER MET MAY BE (organs/pieces.js): the table scripts/learn-pieces.mjs counted from the dictionary, kept in WORD_PIECES (a folder), else with the other priors: it follows the dictionary, so an instance that makes its own keeps it beside its own. None filed is a typed gap; another language's is never used.
const pieces = new Map();
export function vocabOf(stem) { const V = new Map(); for (const [w, tags] of Object.entries(priorsFor(stem)?.posPrior?.forms ?? {})) { const l = w.normalize("NFC").replaceAll("’", "'").toLowerCase(); V.set(l, (V.get(l) ?? 0) + Object.values(tags).reduce((a, b) => a + b, 0)); } return V; }
async function piecesFor(stem) {
  if (!pieces.has(stem)) { const fs = await import("node:fs"), path = await import("node:path"), dir = process.env.WORD_PIECES || process.env.KHORA_PRIORS_DIR, at = dir ? path.join(dir, `pieces-${stem}.json`) : null; pieces.set(stem, at && fs.existsSync(at) ? openPieces(JSON.parse(fs.readFileSync(at, "utf8")), vocabOf(stem)) : null); }
  return pieces.get(stem);
}
const fits = new Map(); // how words stand together in a language (organs/word-fit.mjs), or null where no table of it is held
async function fitFor(stem) {
  if (!fits.has(stem)) { const fs = await import("node:fs"), { openFit } = await import("./organs/word-fit.mjs"), at = new URL(`./priors-shipped/word-fit-${stem}.bin.gz`, import.meta.url); fits.set(stem, fs.existsSync(at) ? openFit(fs.readFileSync(at)) : null); }
  return fits.get(stem);
}
const isDefault = (lexicon) => lexicon === "hyperlexicon" || lexicon === "local";

// A READ THAT LEFT THE HYPERLEXICON OUT NEVER LOOKS CLEAN (2026-12-22): read without it (lexicon: false, none handed, none filed), or asked and not
// answered, is a named gap. `from` is where the lexicon's log stood when this read began, so an earlier read's unanswered ask is not this read's.
export function lexiconLeftOut({ lexicon, lex, stem, from = 0, reported = [] }) {
  if (!lex) return { gap: lexicon === false || !isDefault(lexicon) ? "hyperlexicon_not_asked" : "no_hyperlexicon_for_language", stem, detail: lexicon === false || !isDefault(lexicon) ? "the caller read without the hyperlexicon" : `no hyperlexicon is filed for ${stem}` };
  const why = (lex.log ?? []).slice(from).find((x) => x.gap)?.gap ?? reported.find(Boolean);
  return why ? { gap: "hyperlexicon_unanswered", stem, detail: String(why) } : null;
}

// THE DICTIONARY IS INVIOLABLE (owner, 2026-12-22): it answers for every read, or there is no read. Asked before the reading starts, so a silent door costs a moment and not a book. `allowDegraded` (or
// KHORA_ALLOW_DEGRADED=1, as for missing priors) reads without it on purpose, and the gap is on the read.
const mayDegrade = (o) => o?.allowDegraded === true || process.env.KHORA_ALLOW_DEGRADED === "1";
async function holdsCommonest(lex, stem) {
  const F = priorsFor(stem)?.posPrior?.forms; if (!F) return false; const words = Object.entries(F).map(([w, tags]) => [w, Object.values(tags).reduce((a, n) => a + n, 0)]).filter(([w]) => /\p{L}/u.test(w)).sort((a, b) => b[1] - a[1]).slice(0, 20).map(([w]) => w.toLowerCase()); // regex-ok: a letter of any script
  await lex.want(words.filter((w) => lex.get(w) === undefined)); return words.some((w) => lex.get(w));
}
async function assertDictionary(text, { lexicon, lex, stem }) {
  const refuse = (why) => { throw new Error(`read refused: the dictionary did not answer for ${stem} (${why}). Nothing is read without it; allowDegraded: true reads degraded on purpose.`); };
  if (!lex) refuse(lexiconLeftOut({ lexicon, lex, stem }).gap);
  const from = lex.log?.length ?? 0, some = [...wordsOf(String(text ?? "").slice(0, 4000), stem).values()].flatMap((x) => [...x]).slice(0, 200), fresh = some.filter((w) => lex.get(w) === undefined); if (!some.length) return;
  // words already answered earlier prove the door then, not now: one is asked again past the cache
  if (fresh.length) await lex.want(fresh); else await lex.context?.([some[0]], { ground: { asked: Date.now() } });
  const down = (lex.log ?? []).slice(from).find((x) => x.gap); if (down) refuse(`hyperlexicon_unanswered: ${down.gap}`);
  // none of twenty words or more: either the dictionary holds nothing under this language, or this is no language's words (a cipher, letters run together). The language's own commonest words, as the reader counted them,
  // tell the two apart: where the dictionary holds any of those it has answered, and what it answered is that it knows none of these
  if (some.length >= 20 && !some.some((w) => lex.get(w)) && !(await holdsCommonest(lex, stem))) refuse(`hyperlexicon_holds_none_of_these_words: ${some.length} asked under "${lex.lang}"`);
}

async function aliasesFor(text, { language, lexicon }) {
  const stem = (language ? stemOf(language) : null) ?? languageContextFor(String(text ?? ""), {}).language ?? "eng";
  const lex = isDefault(lexicon) ? lexiconFor(stem) : lexicon || null;
  if (!lex) return { stem, aliases: [], report: { giver: null, rows: [], gap: lexicon === false ? "the caller read without the hyperlexicon" : `no hyperlexicon is filed for ${stem}`, leftOut: lexiconLeftOut({ lexicon, lex, stem }) } };
  const from = lex.log?.length ?? 0;
  const c = await consultAliases(text, lex, { priors: priorsFor(stem) });
  return { stem, aliases: c.aliases, report: { giver: c.giver, rows: c.rows, gap: c.gap, ...(c.settled ? { settled: c.settled } : {}), leftOut: lexiconLeftOut({ lexicon, lex, stem, from, reported: [c.gap] }) } };
}

// THE UNIVERSAL PARSE for a language (opt-in: `rows: true`). Every language, English among them, reads through grammar-ud's loadGrammar (a UD
// parser and tokenizer per language, from the prior door and this machine's codec cache); it is lazy, so a read that does not ask for rows loads
// none. A language with no codec is a typed gap that names the missing file, and its rows are BARE (grammar-ud.js bareReader: the words, no
// parse, `by: "bare"`): never English applied to it. A caller that reads `gap` sees no parse; a parser that does read lists on `gaps` what it
// reads without. The hook is what read-core.mjs::readWith hands each sentence to: one parse, beside the one cut.
const parsers = new Map();
/** Panini's warm Stanza parser (scripts/rows-from.mjs), its parses remembered in the log. The parser's working files hold the text in the plain, so they live in a private temporary folder and are removed after each read. */
async function stanzaReader({ memory: at = null } = {}) {
  const need = ["STANZA_PYTHON", "STANZA_MODELS", "PHAROS_REPO"].filter((k) => !process.env[k]);
  if (need.length) throw new Error(`the English reader is Stanza: set ${need.join(", ")}`);
  const fs = await import("node:fs"), os = await import("node:os"), path = await import("node:path");
  const R = await import("../scripts/rows-from.mjs");
  const { byForm } = await import("./adapters/text/verb-forms.mjs");
  const log = process.env.READER_MEMORY ?? at ?? (process.env.CHAT_PHAROS_DIR ? path.join(process.env.CHAT_PHAROS_DIR, "who", "memory") : null);
  const memory = log ? await R.parseMemory({ pharosRepo: process.env.PHAROS_REPO, dir: log }) : null;
  const work = fs.mkdtempSync(path.join(os.tmpdir(), "fold-parse-")); process.on("exit", () => fs.rmSync(work, { recursive: true, force: true }));
  const st = R.stanzaRows({ python: process.env.STANZA_PYTHON, models: process.env.STANZA_MODELS, work, memory }), had = new Map();
  const read = (text) => {
    const t = String(text ?? ""); if (!t.trim()) return [];
    if (!had.has(t)) { try { had.set(t, st.parse(t)); } finally { fs.rmSync(work, { recursive: true, force: true }); } }
    // Stanza hangs some first names on the surname as a title (UD nmod:desc: "Sigma Quill"). A proper noun there is part of the name, written as the rest of
    // the chat knows name parts (compound). A common noun there ("king Leopold") stays a title.
    // and a past form filed under another verb (verb-forms.mjs). What it leaves unmarked of denial is settled in rowsOfFor, for every parser alike.
    return had.get(t).map((x) => byForm({ ...x, ...(x.deprel === "nmod:desc" && x.upos === "PROPN" ? { deprel: "compound" } : {}) }));
  };
  // a page's sentences are parsed in one go: measured 2026-12-05 on 30 sentences, 5.9 s one at a time against 1.0 s together
  read.prefetch = (texts) => { try { st.prefetch(texts.map((t) => String(t ?? "")).filter((t) => t.trim())); } finally { fs.rmSync(work, { recursive: true, force: true }); } };
  read.recalled = (text) => st.recalled([String(text ?? "")])[0];   // what the pharos remembers of a sentence, nothing parsed (the layered reader asks this first)
  read.reader = st.name; return read;
}
/** rowsOfFor(stem, { reader, priors, memory }) -> { rowsOf(text), by, denials, ... } | { gap }. THE ONE PLACE TEXT BECOMES ROWS (tests/one-reading.test.mjs holds it).
 *  reader: "ours" | "stanza" | "layered" (FOLD_READER where none is given); priors: the folder of the codec to read with; memory: the log its parses are remembered in.
 *  denials: what settled which words deny, and where. Where a denial lands is settled for English only; in any other language which words deny has a second witness (the dictionary's definitions,
 *  negators.mjs definedDenials) and the rest is as its parser left it, and `denials` says so. */
/** WHICH WORDS ASK, AND AFTER WHAT. A word its treebank calls asking or relative (PronType=Int,Rel: German "was", "wer") asks where it opens the sentence and stands by its head, and is then marked as asking and nothing else: every part that
 *  looks for an asking word looks for PronType=Int. Elsewhere it is left as it was. An asking pronoun is marked with what it asks after, a person (Animacy=Hum) or not (Animacy=Nhum): as the language's pack says (grammar-packs.js `asks`),
 *  else as the dictionary defines it (negators.mjs definedAsks, `defined`). */
function asksAfter(rows, stem, defined = null) {
  const own = ASKS_PACKS[iso1Of(stem) ?? stem]?.asks, asks = own ? (r) => { const w = String(r.form ?? "").toLowerCase(); return Object.hasOwn(own, w) ? own[w] : null; } : defined, roots = new Set(rows.filter((r) => !r.head).map((r) => r.id));
  const opens = (r) => rows.slice(0, rows.indexOf(r)).every((x) => ["PUNCT", "CCONJ", "INTJ", "SYM"].includes(x.upos) || (x.head === r.id && x.upos === "ADP"));   // "Und was ist das?", "Zu wem ...": what may stand before it
  return rows.map((r) => {
    let f = String(r.feats ?? "").split("|"); const k = (f.find((x) => x.startsWith("PronType=")) ?? "").slice(9).split(","); if (!k.includes("Int")) return r;
    if (k.length > 1) { if (!k.every((x) => x === "Int" || x === "Rel") || (!roots.has(r.id) && !roots.has(r.head)) || !opens(r)) return r; f = f.map((x) => (x.startsWith("PronType=") ? "PronType=Int" : x)); }
    const a = r.upos === "PRON" && !f.some((x) => x.startsWith("Animacy=")) ? asks?.(r) : null; return a || k.length > 1 ? { ...r, feats: (a ? [...f, `Animacy=${a}`].sort() : f).join("|") } : r;
  });
}
export async function rowsOfFor(stem, { reader = process.env.FOLD_READER || "ours", priors = null, memory = null } = {}) {
  const held = JSON.stringify([stem, stem === "eng" ? reader : "ours", priors, memory]), plain = !priors && !memory && reader === (process.env.FOLD_READER || "ours");
  if (parsers.has(held)) return parsers.get(held);
  let p, settle = null;
  try {
    // a pronunciation in brackets ("Mount Rainier ( ray-NEER)") breaks every parser and is no part of the sentence: it is cut out BEFORE the parse, here, with the parser, so the
    // reader's rows are those of the cleaned sentence and no layer above re-cleans (read-atoms.js::cleanText is the one cut; the entry's rows are keyed by it, see weft-atoms.js)
    const { cleanText } = await import("./organs/read-atoms.js");
    // THE CLITIC SLICE (adapters/text/clitic-slice.mjs), kept only where nothing else cuts clitics. English had it until 2026-11-30: its codec's
    // tokenizer cuts clitics itself, and on UD_English-EWT dev the slice changed 1 sentence of 2001 and no token's score, while moving byte offsets
    let sliceSentence = (t) => t;
    if (stem === "san") {
      try {
        const { loadModel, smell } = await import("./adapters/text/emergent-smell.mjs");
        const markers = new Set(JSON.parse(await (await fetch(new URL(`./adapters/text/data/clitic-markers-${stem}.json`, import.meta.url))).text()));
        const model = loadModel(stem);
        const { proposeCut } = await import("./adapters/text/clitic-slice.mjs");
        const smellFn = (form) => { try { return smell({ model, form }); } catch { return null; } };
        sliceSentence = (t) => t.split(/(\s+)/).map((tok) => {
          if (!tok.trim()) return tok;
          const pc = proposeCut({ form: tok, smell: smellFn, markers });
          if (!pc) return tok;
          return pc.host + " " + pc.marker;
        }).join("");
      } catch (e) { /* model-missing or marker-missing: slice is a no-op */ }
    }
    // the language's codec, committed, shipped or vendored on this machine (grammar-ud.js reads all three through the prior door); a pointed-at
    // codec not yet vendored names its source
    const code = iso1Of(stem) ?? stem, { loadGrammar, codecStatus, bareReader } = await import("./adapters/text/grammar-ud.js"), g = await loadGrammar(code, priors ? { priors } : {});
    if (!g) {
      // no claimsOf: a claim needs a parse, and a caller asking for claims gets the gap
      const bare = await bareReader(stem);
      p = { gap: codecStatus(stem).why ?? `no UD parser is filed for ${stem}`, by: "bare", cut: bare.cut, rowsOf: (t) => bare.rowsOf(cleanText(sliceSentence(t)).text) };
    } else {
      let rowsOf = (t, o = {}) => g.rowsOf(cleanText(sliceSentence(t)).text, { mix: o?.mix ?? null, sorts: o?.sorts ?? null });
      // MECHANIC 3 (names without capitals), for a language whose pack declares a recaser: the capitals a message was typed without are restored from givers with provenance BEFORE the
      // parse (recase.mjs: the treebank's own casing and the Wikidata given names). A prior, never a verdict: a word the writer cased is left alone, and each row it changed says what
      // was typed and which giver (row.recased).
      if (g.recaser) {
        const [file, name] = g.recaser.split("#"), R = await import(`./adapters/text/${file}`);
        rowsOf = (t, o = {}) => { const c = R[name](cleanText(sliceSentence(t)).text, { known: o.known ?? null }); return R.markRecased(g.rowsOf(c.text, { mix: o?.mix ?? null, sorts: o?.sorts ?? null }), c.changes, c.candidates); };
      }
      p = { rowsOf, grammar: g, by: `grammar-ud:${code}`, claimsOf: (t, rows) => g.claimsOf(t, rows ?? (settle ? settle(g.rowsOf(t)) : undefined)), model: g.parser?.file ?? null };
      p.denials = { gap: `where a denial lands is settled for English only; the rows of ${stem} are as its parser left them` };
      if (stem === "eng") {
        const { denyingRows, closedWords } = await import("./adapters/text/negators.mjs"), { definesDenial } = await import("./adapters/text/carried-denial.mjs"), { readyLexicon, lexiconGap } = await import("./adapters/text/wiktionary-pack.js"), { PACKS } = await import("./adapters/text/grammar-packs.js");
        const lexicon = await readyLexicon("en"), words = closedWords({ codec: g, lexicon });
        p.definesDenial = definesDenial({ lexicon, denies: (w) => !!g.negatorMark?.(w, "PART") && !g.negatorMark(w, "DET") });
        settle = (rows) => denyingRows(rows, { codec: g, words, helped: PACKS.en.helped });
        p.denials = { codec: String(g.parser?.file ?? code).split("/").at(-1), dictionary: lexicon?.giver ?? { gap: lexiconGap() ?? "no dictionary on this machine" } };
      } else {
        // which words deny, by a second witness: their definitions, where the treebank never marked them (negators.mjs definedDenials). Where the denial lands is still as the parser left it
        const { definedDenials, definedAsks, landsElsewhere, closedWords } = await import("./adapters/text/negators.mjs"), { readyLexicon, lexiconGap } = await import("./adapters/text/wiktionary-pack.js"), lexicon = await readyLexicon(giverCode(stem) ?? code), en = lexicon ? await loadGrammar("en", priors ? { priors } : {}) : null;
        if (lexicon) p.asked = definedAsks({ lexicon, asks: ASKS_PACKS.en.asks });
        if (lexicon && en?.negatorMark) {
          const defined = definedDenials({ lexicon, english: (w, u) => en.negatorMark(w, u) }), english = await readyLexicon("en"), lands = english ? landsElsewhere({ lexicon, words: closedWords({ codec: en, lexicon: english }) }) : (rows) => rows;
          settle = (rows) => lands(rows.map((r) => { const f = String(r.feats ?? "_"); if (/Polarity=Neg|PronType=Neg/.test(f) || String(r.deprel).split(":")[0] === "discourse") return r; const m = defined(r); return m ? { ...r, feats: [...f.split("|").filter((x) => x && x !== "_" && !(m.startsWith("PronType=") && x.startsWith("PronType="))), m].sort().join("|") } : r; })); // regex-ok: the marks a row carries
          p.denials = { codec: String(g.parser?.file ?? code).split("/").at(-1), dictionary: lexicon.giver, gap: "which words deny has two witnesses; where a denial lands is as the parser left it" };
        } else p.denials.dictionary = { gap: lexiconGap() ?? "no English codec to judge the definitions by" };
      
      }
      // ENGLISH THROUGH STANZA where the process asks for it (FOLD_READER=stanza; the owner, 2026-12-05: "Yes, switch to Stanza"). Ours tagged plain past verbs as passive, so
      // "He regretted it." was never read as stated (measured against gold, another session 2026-12-05: false passive 7% and 15% against 0.4% and 1.2%). Asked for and not
      // had is a refusal: there is no fall back to the weaker reader.
      if (stem === "eng" && reader === "stanza") {
        const st = await stanzaReader({ memory });
        let rows2 = (t) => st(cleanText(sliceSentence(t)).text);
        if (g.recaser) { const [file, name] = g.recaser.split("#"), R = await import(`./adapters/text/${file}`); rows2 = (t, o = {}) => { const c = R[name](cleanText(sliceSentence(t)).text, { known: o.known ?? null }); return R.markRecased(st(c.text), c.changes, c.candidates); }; }
        // the same cleaning (and recasing) as a single read, so what is prefetched is what is asked for
        let cleaned = (t) => cleanText(sliceSentence(t)).text;
        if (g.recaser) { const [file, name] = g.recaser.split("#"), R = await import(`./adapters/text/${file}`); cleaned = (t, o = {}) => R[name](cleanText(sliceSentence(t)).text, { known: o.known ?? null }).text; }
        p = { ...p, rowsOf: rows2, prefetch: (texts, o) => st.prefetch(texts.map((t) => cleaned(t, o))), by: st.reader };
      }
      // ENGLISH AS LAYERS (FOLD_READER=layered, or kosa for the same; the owner, 2026-12-06: "lets not assume we will use stanza built in by default"): remembered parses, then our parser, then the neural parser
      // only for a long sentence our parser is likely wrong in, whose parse is kept for next time. No neural parser configured is not a refusal here: layers 0 and 1 are the reader.
      if (stem === "eng" && ["layered", "kosa"].includes(reader)) {
        // the layers are Panini's (the reading pipeline: reading/layered-reader.mjs), found the way the neural parser's script is, through PANINI_HOME; without it this is a refusal that says how to get it
        if (!process.env.PANINI_HOME) throw new Error("the layered reader is Panini's: set PANINI_HOME to a Panini checkout (reading/layered-reader.mjs)");
        const { pathToFileURL } = await import("node:url"), pathMod = await import("node:path");
        const { layeredReader, escalateWordsFrom, ESCALATE_WORDS } = await import(pathToFileURL(pathMod.join(process.env.PANINI_HOME, "reading", "layered-reader.mjs")).href);
        let st = null; try { st = await stanzaReader({ memory }); } catch { /* none configured */ }
        let cleaned = (t) => cleanText(sliceSentence(t)).text;
        if (g.recaser) { const [file, name] = g.recaser.split("#"), R = await import(`./adapters/text/${file}`); cleaned = (t, o = {}) => R[name](cleanText(sliceSentence(t)).text, { known: o.known ?? null }).text; }
        // the helix closed (loops 2 and 5): the line is re-derived from the outcomes already logged (P.recent by kind), and each new outcome and correction
        // is woven back, so the next reader starts from a higher ground. The reader stays pure: these are the write and re-derive sides, and a miss never fails the read.
        const L = layeredReader({ ours: p.rowsOf, stanza: st ? (c) => st(c) : null, stanzaPrefetch: st ? (xs) => st.prefetch(xs) : null, recalled: st ? st.recalled : null, cleaned,
          escalateWords: escalateWordsFrom(readerOutcomes(), { prior: ESCALATE_WORDS }),
          onOutcome: (o) => { try { weaveReaderOutcome({ ...o, parser: st?.reader ?? null }); } catch { /* additive; a miss never blocks an answer */ } },
          onCorrection: (c) => { try { weaveReaderCorrection({ ...c, parser: st?.reader ?? null }); } catch { /* additive; a miss never blocks an answer */ } } });
        p = { ...p, rowsOf: L.rowsOf, prefetch: L.prefetch, layered: L, by: `layered:${p.by}${st ? `+${st.reader}` : ""}` };
      }
    }
    // the priors this read does without, by name (no `gaps` field when it has them all)
    const gaps = [...priorsFor(stem).gaps, ...(g?.gaps ?? [])]; if (gaps.length) p.gaps = gaps;
  } catch (e) { p = { gap: `parser for ${stem} did not load: ${String(e?.message ?? e).slice(0, 80)}` }; }
  // a held parser is kept for the process; a gap is not, so a codec vendored after the first ask is read by the next one
  // Wire the Pāṇinian relations into the parse rows, read over the WHOLE sentence (karaka-total.mjs): every row gets
  // `panini` (one label of a closed set, never null), `karaka` (one of the nine, or null for a non-kāraka relation or an
  // undetermined participant), `karakaVia` (the evidence) and, when the evidence was ambiguous, `karakaContested`.
  // (Was: two copies of a row-local karakaOf wrapper that looked up only the base relation; see karaka-map.mjs.)
  // the words a sentence is cut into here, cleaned and recased as it is read: what word-sorts.js weighs over the whole text (our own parser only)
  if (p.rowsOf && !p.gap && p.by?.startsWith("grammar-ud:")) { const { cleanText } = await import("./organs/read-atoms.js"), g = p.grammar, R = g.recaser ? (await import(`./adapters/text/${g.recaser.split("#")[0]}`))[g.recaser.split("#")[1]] : null; p.formsOf = (t) => { const c = cleanText(t).text; return g.cut(R ? R(c, { known: null }).text : c).map((x) => x.form); }; }
  if (p.rowsOf && !p.gap) {
    const origRowsOf = p.rowsOf, { rowsInOther } = await import("./organs/alphabets.mjs"), { countedIn } = await import("./organs/word-weights.mjs"), known = countedIn(stem), tag = iso1Of(stem) ?? stem;
    // a text in the language's other alphabet is read in the letters this grammar was learnt from, and given back as it was typed (2027-01-02: Serbian in Cyrillic)
    p.rowsOf = (text, o) => (known ? rowsInOther(text, tag, known, (t) => read(t, o)) : read(text, o));
    const read = (t, o) => {
      const rows = origRowsOf(t, o);
      if (!Array.isArray(rows)) return rows;
      return asksAfter(karakaRows(settle ? settle(rows) : rows, { stem }), stem, p.asked).map((row) => { const ex = sniffByExemplar(row.form); const near = nearestCellByString(row.form); const phasepost = ex ? ex.cell : (near && near.similarity > 0.8 ? near.cell : null); return { ...row, phasepost }; });
    };
  }
  if (!p.gap) { parsers.set(held, p); if (plain) registerCodec(stem, p.rowsOf); }   // every read of this language in this process, through any door, can now become EOT
  return p;
}

/** The parser for a stem with the Pāṇini-faithful role labels added to each row (`paniniRoles`; adapters/text/panini-roles.mjs). Opt-in and additive: the rows are the canonical ones plus that field.
 *  English only; any other stem is a typed gap (`no_panini_table`), never English by default, and missing priors a typed gap that names the build script. The gap is kept on `.paniniGap`. */
const NOUN_FALLBACKS = new WeakMap();   // one for each parser, kept with it: what a noun's gloss says does not change from text to text
export async function rowsOfWithPaniniRoles(stem, { wiktionary = true } = {}) {
  const p = await rowsOfFor(stem);
  if (!p.rowsOf || p.gap) return p;
  const { withPaniniRoles, paniniRolesOf, paniniPriors, nounClassOfLemma } = await import("./adapters/text/panini-roles.mjs");
  const probe = paniniRolesOf([], { stem });
  const q = { ...p, paniniGap: probe.gap ? probe : null };
  if (probe.gap) return q;
  // the Wiktionary fallback for a noun WordNet misses (panini-wikt.mjs); a pack that is not here is a typed gap beside the read, the labeller still runs on WordNet
  let nounFallback = null;
  if (wiktionary) {
    await (await import("./adapters/text/wiktionary-pack.js")).ensurePack();   // the standard: the pack is downloaded where it is missing
    const { wiktionaryNounFallback } = await import("./adapters/text/panini-wikt.mjs"), nouns = paniniPriors().nouns;
    const wf = NOUN_FALLBACKS.get(p) ?? wiktionaryNounFallback({ rowsOf: (g) => p.rowsOf(g), nounClassOf: (w) => nounClassOfLemma(w, nouns) }); if (wf.fn) NOUN_FALLBACKS.set(p, wf);
    nounFallback = wf.fn; if (wf.gap) q.paniniWiktGap = wf.gap;
  }
  q.rowsOf = (t, o) => { const rows = p.rowsOf(t, o); return Array.isArray(rows) ? withPaniniRoles(rows, { stem, nounFallback }).rows : rows; };
  registerCodec(stem, q.rowsOf);   // the role-labelled codec supersedes the plain one for the reads that follow
  return q;
}

/** READ ONE MESSAGE (mechanic 5): which language is it, then its rows; when no codec can read it, a typed gap and no rows. NEVER English by default (nexus rule 8).
 *  The man in the box asks what language a line is before he reads it (adapters/text/language-gate.mjs: the language identifier, then how much of it is English the reader knows).
 *    readerFor(text, { thread, known }) -> { rows, language, evidence, parseBy?, gap: null | { gap: "no_codec" | "no_language", language: <stem>|null, evidence: "script" | "detector", detail, candidate?, readable, knownToEnglish } }
 *  `readable` = the message's words of two or more letters with no digit; `knownToEnglish` = how many of them the English POS prior has met (so a caller can tell "Hmm" from "kal milte hai yaar").
 *  gap "no_codec": the language is known and no codec reads it (language says which); gap "codec_not_vendored": a codec is catalogued for it (pointed at, not redistributable) but not built on this machine, and the detail says the command; gap "no_language": the message's language could not be established (language is null; evidence says whether
 *  it is a script no prior holds or the identifier did not decide). `candidate` is the identifier's weak guess when it did not stand ("it might be Welsh"): for the words of the reply, never an assertion.
 *  per message, never per thread (a thread can code-switch). `thread` is the thread's language, used only when the message has nothing in it to read; `known` is the names the thread was
 *  told (the notebook), handed to the English recaser. rowsOf(text) from rowsOfFor("eng") is unchanged, for callers that have already decided the language. */
/** placeLanguage(text, { thread }) → what language a message is in, without loading any parser: the identifier, then the same identifier with every held codec among its candidates */
export async function placeLanguage(text, { thread = null } = {}) {
  const { classifyWord } = await import("./adapters/text/wordclass.js"), { identifyLanguage, availableStems } = await import("./the-fold/langid.mjs");
  const { languageOf } = await import("./adapters/text/language-gate.mjs"), { givenNames } = await import("./adapters/text/recase.mjs");
  const pr = priorsFor("eng"), names = givenNames();
  const countOf = (w) => { const c = classifyWord(w, { posPrior: pr.posPrior }); return c?.found ? c.total : 0; };
  const lexicons = new Map(), knownIn = (w, stem) => { if (!lexicons.has(stem)) { let p = null; try { p = priorsFor(stem)?.posPrior ?? null; } catch { /* no prior for that stem: null says so */ } lexicons.set(stem, p); } const p = lexicons.get(stem); if (!p) return null; const c = classifyWord(w, { posPrior: p }); return c?.found ? c.total : 0; };
  let lang = languageOf(text, { thread, countOf, knownIn, isName: (w) => !!names?.has(w), identify: (t, o) => identifyLanguage(t, o) });
  // A LANGUAGE WITH A READER THAT THE IDENTIFIER WAS NOT MEASURED ON (2026-12-07). Its candidates are pinned (langid-stems.json), so Icelandic, Tagalog and others with a codec here were "undecided" and never read.
  // Only when the pinned ask places nothing: ask again with the held codecs added, and take the answer only if the identifier is confident AND more of the words are known to that language's prior than to English's.
  if (!lang.language) {
    const { heldCodecs } = await import("./adapters/text/grammar-ud.js"), held = new Set(heldCodecs()), pinned = new Set(availableStems()), more = availableStems({ pin: null }).filter((s) => held.has(s) && !pinned.has(s));
    const wide = more.length ? identifyLanguage(text, { stems: [...pinned, ...more] }) : null;
    if (wide?.confident && more.includes(wide.language)) {
      const words = String(text).toLowerCase().match(/\p{L}[\p{L}\p{M}]*/gu) ?? [];   // regex-ok: runs of letters in any script; no language is assumed
      const there = words.filter((w) => knownIn(w, wide.language) > 0).length, here = words.filter((w) => countOf(w) > 0).length;
      if (there > here) lang = { ...lang, language: wide.language, evidence: "detector-wide", detail: `placed only when the held codecs were added to the identifier's candidates (${there} of ${words.length} words known to ${wide.language}, ${here} to English)` };
    }
  }
  return lang;
}

export async function readerFor(text, { thread = null, known = null } = {}) {
  const lang = await placeLanguage(text, { thread });
  const gapEvidence = lang.evidence === "script" ? "script" : "detector";
  if (!lang.language) return { rows: [], language: null, evidence: lang.evidence, gap: { gap: "no_language", language: null, evidence: gapEvidence, detail: lang.detail, ...(lang.candidate ? { candidate: lang.candidate } : {}), readable: lang.readable, knownToEnglish: lang.knownToEnglish } };
  const p = await rowsOfFor(lang.language);
  // A CODEC THAT IS CATALOGUED BUT NOT INSTALLED IS NOT "NO CODEC" (found 2026-11-29): a treebank whose licence forbids redistribution is pointed at in janus priors/ud-codecs.json and built on the machine that uses it
  // (janus scripts/vendor-ud-codec.mjs <code>). Saying "no codec" for it tells the user nothing can be done; the gap says what is missing and the command that fills it.
  if (p.gap) { const { codecStatus } = await import("./adapters/text/grammar-ud.js"), cs = codecStatus(lang.language);
    if (cs.pointed && !cs.held) return { rows: [], language: lang.language, evidence: lang.evidence, gap: { gap: "codec_not_vendored", language: lang.language, evidence: gapEvidence, detail: cs.why, licence: cs.licence, source: cs.source, readable: lang.readable, knownToEnglish: lang.knownToEnglish } }; }
  if (p.gap) return { rows: [], language: lang.language, evidence: lang.evidence, gap: { gap: "no_codec", language: lang.language, evidence: gapEvidence, detail: p.gap, readable: lang.readable, knownToEnglish: lang.knownToEnglish } };
  return { rows: p.rowsOf(text, { known }) ?? [], language: lang.language, evidence: lang.evidence, parseBy: p.by, gap: null };
}

/** for every codec this read may use: how each word of the text is to be weighed (word-sorts.js), filled into `sorts`; what cannot be weighed is a typed gap. PANINI_WORD_SORTS=off leaves the tagger alone. */
async function weighSorts(text, codecs, sorts, lexFor) {
  if (process.env.PANINI_WORD_SORTS === "off") return [{ gap: "word_sorts_off", detail: "each word's sort is the tagger's alone (PANINI_WORD_SORTS=off)" }];
  const { sortsReader } = await import("./adapters/text/word-sorts.js"), { splitSentences } = await import("./adapters/text/spans.js"), gaps = [], norm = String(text ?? "").replace(/\r\n?/g, "\n");
  // THE SENTENCES WEIGHED ARE THE SENTENCES READ (2027-01-01; Zola: the cut). This cut was bare, so "Robert Downey Sr. made films for Warner Bros. Pictures." was four sentences here and one in the
  // read beside it (read-core hands its cut the language's dotted words): each language's words are weighed on its own cut, with the same priors the read uses. TYPED GAP: the live aliases and a
  // script's own full stop, which read-core's cut also takes, are not handed in here.
  const cutFor = (c) => { const pr = priorsFor(c); return splitSentences(norm, { abbreviations: abbreviationsFor(norm, { priors: pr }).set, ...(pr?.numberDot ? { numberDot: pr.numberDot } : {}) }).map((s) => s.text); };
  for (const [c, p] of codecs) { if (!p.formsOf) continue; const r = await sortsReader(p.grammar.model, cutFor(c).map(p.formsOf), { stem: c, lexicon: lexFor(c) }); if (typeof r === "function") sorts.set(c, r); else gaps.push(r); }
  return gaps;
}

/** A BOOK'S SENTENCES, FOR A CALLER THAT KEEPS ROWS BY SENTENCE (Tekne's read-ahead and scout; 2026-12-24). Two things such a caller must not do for itself, and did: decide the language (it asked one sentence
 *  and took "not told" for English) and read with no dictionary (the bare rowsOf). Here the language is decided per passage and vouched by the dictionary (the-fold/passage-language.js), and each word's sort is
 *  weighed with the dictionary (word-sorts.js), as readDocument does.
 *
 *  THE CONTEXT OF A SENTENCE IS BOUNDED AND DECLARED (sentenceContext). Each sentence is read in ITS OWN PASSAGE: itself and its neighbours on both sides in the list handed in, until they hold the vouch table's
 *  minWords words, never more than `reach` (that many) sentences on a side (passageAround). The passage's language is the sentence's; the passage's other sentences are the witnesses for its words' sorts. An open
 *  quotation is carried to the sentence from the start of its PARAGRAPH (`paragraphEnds`), `reach` sentences back at most; the edition's quotation marks are read off the `reach` sentences either side. Nothing
 *  else of the text is looked at. So the rows of a sentence are a function of the sentence, that neighbourhood, the reader's files and the dictionary's answers, and a caller may hand in a whole book or only
 *  the neighbourhood (`reach` sentences either side, or to the book's edge, with their paragraph ends) and gets the same rows. Before this (the same day) a sentence's passage was cut from the book's start, its
 *  witnesses were the whole book and the quotation was carried through the whole book: to read one line of a long book the whole book was parsed, and a live question ran out of memory.
 *
 *    openSentences(sentences, { paragraphEnds?, session? }) -> { context, gaps, read(i) -> Promise<{ verdict: { outcome: "read" | "named" | "unknown", language, named?, near?, held, span }, rows: rows | null }> }
 *  One sentence at a time, nothing kept but the last passages' own tagging: a book is streamed in constant memory. rows is null for a sentence that is UNREAD (named, unknown, or a vouched language with no
 *  codec here): it is never another language's rows. A caller keeps a sentence as read only where it has rows, whatever the outcome is called. THE DICTIONARY MUST ANSWER, or read() throws an error marked
 *  `dictionary: true`: nothing is read without it. Each call asks a dictionary organ of its own, so words answered for an earlier read prove nothing for this one; a caller that makes many small reads in one
 *  errand hands the same `session` (readingSession) to each.
 *  A row inside a quotation carries `quoted` ("here": opened in its own sentence; "before": in an earlier sentence of the same paragraph; only where the caller gives `paragraphEnds`, the indexes of the sentences
 *  that end a paragraph); a row in what a verb of saying reports without marks carries `reported`.
 *
 *    readSentences(sentences, { paragraphEnds?, session? }) -> { verdicts, rowsOf(i) -> rows | null, gaps, context }
 *  the same reading for a text short enough to hold (a test, a tool, a page): the dictionary is asked for every sentence at once, then a sentence's language and rows are worked out when they are asked for,
 *  without waiting, and kept. A book goes through openSentences. */
export async function sentenceContext(languages) { const { vouchTable, minWordsOf } = await import("./the-fold/passage-language.js"), n = minWordsOf(vouchTable(languages)); return { name: `passage-around@2: ${n} words, ${n} sentences a side at most; quotation from its paragraph's start, ${n} sentences back at most`, minWords: n, reach: n }; }
const SESSION_MOST = 200000;   // typed gap: the forms a session's dictionary organs may hold before they are renewed is hand-set; it bounds memory and changes no reading (a renewed organ asks again)
/** one errand's own dictionary organs: asked afresh, never the answers of an earlier read */
export function readingSession() { const own = new Map(), asked = new Set(); return { asked, lexiconFor: (stem) => { if (!own.has(stem)) { const code = giverCode(stem); own.set(stem, code ? makeHyperlexicon({ ask: doorAsk, lang: code, door: DOOR() }) : null); } return own.get(stem); }, renew: () => { own.clear(); asked.clear(); } }; }
/** what openSentences will need, loaded ahead: the codec of every language the vouch table can vouch, and the tables. Asks nothing of the dictionary. */
export async function readySentences(languages) { const { vouchTable } = await import("./the-fold/passage-language.js"); await import("./adapters/text/word-sorts.js"); for (const stem of Object.keys(vouchTable(languages).languages)) await rowsOfWithPaniniRoles(stem); }
/** the door's workings, shared by its two forms. read(i) asks the dictionary for what sentence i needs, then reads it. askAll() asks for every sentence at once; after it verdictNow(i) and rowsNow(i) give any
 *  sentence's language and rows without asking again. What is decided and read is the same either way: only when the dictionary is asked differs. */
async function sentencesDoor(sentences, { paragraphEnds = null, session = readingSession(), languages } = {}) {
  const S = sentences.map((s) => String(s ?? "")), { languageOfPassage, passageAround, formsToAsk, vouchTable } = await import("./the-fold/passage-language.js"), { sortsNow, askForSorts, tagAlone } = await import("./adapters/text/word-sorts.js");
  const T = vouchTable(languages), stems = Object.keys(T.languages), context = await sentenceContext(languages), gaps = T.noFloor.map((l) => ({ gap: "no_floor", language: l, detail: "no counted floor in tables/language-vouch.json: a passage cannot be vouched as this language" })), codecs = new Map(), tagged = new Map(), most = 4 * context.reach + 8;
  const refused = (m) => Object.assign(new Error(m), { dictionary: true }), refuse = (stem, why) => { throw refused(`read refused: the dictionary did not answer for ${stem} (${why}). Nothing is read without it.`); };   // .dictionary: a caller tells this from a codec refusing one sentence
  // every ask of the dictionary is checked: an ask the door did not answer stops the read
  const asking = async (stem, lex, fn) => { const from = lex.log.length, r = await fn(), bad = lex.log.slice(from).find((x) => x.gap); if (bad) refuse(stem, `hyperlexicon_unanswered: ${bad.gap}`); return r; };
  // a language's codec is loaded once for this opening; that there is none is a gap only once a sentence of that language was to be read
  const loaded = new Map(), load = async (stem) => { if (!loaded.has(stem)) loaded.set(stem, await rowsOfWithPaniniRoles(stem)); return loaded.get(stem); }, usable = (p) => !!(p?.rowsOf && !p.gap && p.formsOf);
  const codecOf = (stem) => { if (!codecs.has(stem)) { const p = loaded.get(stem), ok = usable(p); if (!ok) gaps.push({ gap: "no_codec", language: stem, detail: String(p?.gap ?? "no codec whose words can be weighed") }); codecs.set(stem, ok ? p : null); } return codecs.get(stem); };
  // a neighbour's own tagging is the same in every passage it stands in: kept for the passages that follow, the oldest let go
  const formsOf = (p, stem, s) => { const k = `${stem}\n${s}`; let f = tagged.get(k); if (!f) { f = p.formsOf(s); tagged.set(k, f); if (tagged.size > most) tagged.delete(tagged.keys().next().value); } return f; }, tags = new WeakMap();
  // WHOSE WORDS (2026-12-24). A caller that keeps rows by sentence lost every quotation that runs past a sentence's end, and nothing on a saved row said "these are someone's words": the quotation frames
  // (adapters/text/quote-frames.js) and the mark-free speech frames (speech-frames.js) were read only by the full document read. Here the open quotation is carried from sentence to sentence from the start of
  // the sentence's paragraph (quotedStretches, by the edition's own marks: codecQuotes, read off the sentences within reach) and each row inside one carries `quoted`: "here" (it opened in this sentence) or
  // "before" (in an earlier one). A row that stands in what a verb of saying reports with no marks ("said that …", "And God said, Let there be …") carries `reported`: "indirect", "direct", or "unknown" where
  // the frame cannot tell (speechFrames; the verbs of saying are the learned ones, organs/givers.js sayingVerbs). Marks and rows only. Offsets are those of the sentence as it is read (cleaned), which the rows carry.
  const { quotedStretches, codecQuotes } = await import("./adapters/text/quote-frames.js"), { speechFrames, heldAt } = await import("./adapters/text/speech-frames.js"), { cleanText } = await import("./organs/read-atoms.js"), { sayingVerbs, sayingVerbsLack } = await import("./organs/givers.js");
  // with no paragraphs given every sentence is taken to end one: nothing is carried, since a mark that never closes would then run on for pages (measured: 212 sentences of a reference list)
  const said = sayingVerbs(), ends = paragraphEnds ? new Set(paragraphEnds) : null, cleaned = new Map(), clean = (j) => { let c = cleaned.get(j); if (c === undefined) { c = cleanText(S[j]).text; cleaned.set(j, c); if (cleaned.size > most) cleaned.delete(cleaned.keys().next().value); } return c; }, noTable = new Set();
  if (!paragraphEnds) gaps.push({ gap: "no_paragraphs", detail: "the caller did not say which sentences end a paragraph (paragraphEnds): a quotation is not carried past its own sentence, so no row is marked quoted \"before\"" });
  if (!said) { const lack = sayingVerbsLack(); gaps.push({ gap: "no_saying_verbs", why: lack.why, detail: lack.detail + ": no row is marked reported" }); }
  const spansAt = (i, stem) => { const lo = Math.max(0, i - context.reach), hi = Math.min(S.length, i + context.reach + 1), near = []; for (let j = lo; j < hi; j++) near.push(clean(j)); const Q = codecQuotes(stem, near.join("\n"));
    if (!Q.table) { if (!noTable.has(stem)) { noTable.add(stem); gaps.push({ gap: "no_quote_table", language: stem, detail: "the codec carries no quotation marks and the text shows no convention: no row is marked quoted" }); } return []; }
    let from = i; if (ends) while (from > lo && !ends.has(from - 1)) from--;   // the start of the sentence's paragraph, no further back than the reach
    return quotedStretches(near.slice(from - lo, i - lo + 1), Q.table, { paragraphEnds: new Set() }).stretches[i - from].spans; };
  const marked = (rows, i, stem) => { const spans = spansAt(i, stem), frames = said ? speechFrames(rows, (l) => said.has(l), { quotes: spans.map((q) => ({ open: q.a - 1, close: q.b, depth: 0 })) }) : []; if (!spans.length && !frames.length) return rows;
    return rows.map((r) => { const q = spans.find((x) => r.start >= x.a && r.end <= x.b); if (q) return { ...r, quoted: q.from }; if (r.upos === "PUNCT") return r; const h = frames.length ? heldAt(frames, r.start) : null; return h ? { ...r, reported: h.unknown ? "unknown" : h.mode } : r; }); };
  // this read's dictionary organs: one for each language of the vouch table, or nothing is read
  const organs = () => { const lex = {}; for (const s of stems) { lex[s] = session.lexiconFor(s); if (!lex[s]) refuse(s, `no_hyperlexicon_for_language: no hyperlexicon is filed for ${s}`); } return lex; };
  // a stretch of sentences asked for at once: its words for the language decision, and, for each language that has a codec here, what the weighing of its words' sorts will ask (askForSorts)
  const askStretch = async (stretch, lex) => { const forms = formsToAsk(stretch); for (const s of stems) { await asking(s, lex[s], () => lex[s].want(forms)); const p = await load(s); if (usable(p)) await asking(s, lex[s], () => askForSorts(p.grammar.model, stretch.map((x) => p.formsOf(x)), { stem: s, lexicon: lex[s] })); } for (const f of forms) session.asked.add(f); };
  // a caller going through a book in order: the dictionary is asked for the stretch ahead at once, not sentence by sentence. It only saves asks: the answers, and so the rows, are the same.
  let last = -1, aheadTo = 0; const AHEAD = 256, ahead = async (i, lex) => { if (i <= last || last < 0) { last = Math.max(last, i); return; } last = i; if (i + context.reach < aheadTo) return; const from = Math.max(aheadTo, i - context.reach); aheadTo = Math.min(S.length, i + context.reach + 1 + AHEAD); await askStretch(S.slice(from, aheadTo), lex); };
  // ONCE THE DICTIONARY HAS BEEN ASKED (nothing in these three asks it): the sentence's passage; the passage's language; and the sentence's rows where a codec here reads that language
  const passageOf = (i) => { const [a, b] = passageAround(S, i, context.minWords, context.reach); return { a, b, W: S.slice(a, b) }; };
  const verdictOf = (i, P, lex) => ({ ...languageOfPassage(P.W, { lex, T }), span: [P.a - i, P.b - 1 - i] });
  const rowsFor = (i, P, stem, l) => { const p = codecOf(stem); if (!p) return null; const model = p.grammar.model, tagOf = (f) => { let t = tags.get(f); if (!t) { t = tagAlone(model, f); tags.set(f, t); } return t; };
    const sorts = sortsNow(model, P.W.map((s) => formsOf(p, stem, s)), { stem, lexicon: l, tagOf });
    if (typeof sorts !== "function") throw refused(`read refused: the words of ${stem} could not be weighed with the dictionary (${sorts?.gap}: ${sorts?.detail}). Nothing is read without it.`);
    const rows = p.rowsOf(S[i], { sorts }); return Array.isArray(rows) ? marked(rows, i, stem) : rows; };
  async function read(i) {
    if (!Number.isInteger(i) || i < 0 || i >= S.length) return null;
    if (session.asked.size > SESSION_MOST) { session.renew(); aheadTo = 0; }
    const lex = organs(); await ahead(i, lex);
    const P = passageOf(i), forms = formsToAsk(P.W); for (const s of stems) await asking(s, lex[s], () => lex[s].want(forms)); for (const f of forms) session.asked.add(f);
    const verdict = verdictOf(i, P, lex); if (verdict.outcome !== "read") return { verdict, rows: null };
    const stem = verdict.language, p = await load(stem); if (usable(p)) await asking(stem, lex[stem], () => askForSorts(p.grammar.model, P.W.map((s) => formsOf(p, stem, s)), { stem, lexicon: lex[stem] }));
    return { verdict, rows: rowsFor(i, P, stem, lex[stem]) };
  }
  // every sentence asked for at once (a text short enough to hold); the organs that answered are kept, so a later renewal of the session takes nothing from what is read here
  let all = null; const told = new Map(), askAll = async () => { const lex = organs(); for (let a = 0; a < S.length; a += AHEAD) await askStretch(S.slice(a, a + AHEAD), lex); for (const s of stems) await load(s); all = lex; };
  const inside = (i) => all && Number.isInteger(i) && i >= 0 && i < S.length, verdictNow = (i) => { if (!inside(i)) return null; let v = told.get(i); if (!v) { const P = passageOf(i); v = { P, verdict: verdictOf(i, P, all) }; told.set(i, v); } return v; };
  const rowsNow = (i) => { const v = verdictNow(i); return v && v.verdict.outcome === "read" ? rowsFor(i, v.P, v.verdict.language, all[v.verdict.language]) : null; };
  return { context, gaps, read, askAll, verdictNow, rowsNow };
}
export async function openSentences(sentences, opts = {}) { const D = await sentencesDoor(sentences, opts); return { context: D.context, gaps: D.gaps, read: D.read }; }
export async function readSentences(sentences, opts = {}) { const D = await sentencesDoor(sentences, opts); await D.askAll(); const rows = new Map(); let verdicts = null;
  return { get verdicts() { return (verdicts ??= sentences.map((_, i) => D.verdictNow(i).verdict)); }, gaps: D.gaps, context: D.context, rowsOf: (i) => { if (!D.verdictNow(i)) return null; if (!rows.has(i)) rows.set(i, D.rowsNow(i)); return rows.get(i) ?? null; } }; }

/** THE MASTER PIPELINE under Node: read-core.mjs::readDocument asking the hyperlexicon through its door (lexicon: "hyperlexicon", the
 *  default), or a caller's own lexicon organ, or false to read without one. `rows: true` adds the universal parse (entry.parse). */
export async function readDocument(text, { language = null, lexicon = "hyperlexicon", rows = false, paniniRoles = true, forWhom = null, ...opts } = {}) {
  assertPharos(); // khora works only through pharos: its rules are held there (pharos-gate.mjs)
  // each language's codec, handed this text's own weighing of what sort each word is (word-sorts.js), once the dictionary has been asked (below)
  const sorts = new Map(), codecs = new Map(), weighing = (c, p) => { if (!p?.rowsOf || p.gap) return p; codecs.set(c, p); return { ...p, rowsOf: (t, o) => p.rowsOf(t, { ...o, sorts: sorts.get(c) ?? null }) }; }, codecFor = async (c) => weighing(c, await (paniniRoles ? rowsOfWithPaniniRoles(c) : rowsOfFor(c)));
  const composed = language || opts.rowsOf || opts.eotRowsOf ? null : await composeCodec(String(text ?? ""), { load: codecFor });
  const stem = (language ? stemOf(language) : null) ?? composed?.primary ?? languageContextFor(String(text ?? ""), {}).language ?? "eng";
  const lex = isDefault(lexicon) ? lexiconFor(stem) : lexicon || null;
  if (!mayDegrade(opts)) await assertDictionary(text, { lexicon, lex, stem });
  const lexiconFrom = lex?.log?.length ?? 0;
  // a language declared but with no stem filed is read with the default priors (a typed gap on the entry, read-core's own); its sentences are NOT parsed by the
  // English parser on top of that: no parse is a gap, never English applied to it (Greenberg)
  const unknown = !!language && !stemOf(language);
  // a declared language with no stem filed may still have its CODEC on this machine (a UD parser, committed or vendored): its sentences decode
  // through it. Only with neither is the parse a gap.
  let parser = null;
  if (rows && !opts.rowsOf) {
    if (!unknown) parser = await codecFor(stem);
    else {
      const { codecStatus } = await import("./adapters/text/grammar-ud.js");
      const st = codecStatus(language);
      parser = st.held ? await rowsOfFor(st.code) : { gap: `no parser: ${language} has no stem filed${st.why ? `; ${st.why}` : ""}` };
    }
  }
  // EVERY READ IS EOT: the codec is loaded whether or not the caller asked for parser rows (`rows` now only says whether they are returned beside the records).
  // One parse: a codec already chosen for the rows (the caller's, or this door's) is the one the records are made from.
  const eotCodec = unknown || opts.eotRowsOf || opts.rowsOf || parser ? null : weighing(stem, await rowsOfWithPaniniRoles(stem));
  const sortGaps = await weighSorts(text, codecs, sorts, (c) => (c === stem ? lex : isDefault(lexicon) ? lexiconFor(c) : null));
  // THE ONE DOOR (2026-11-18): this front door reads with the SAME canonical options as read-process.mjs::readToWeft (pronoun presence, name ruling, case-marked clauses, declension), so a caller who
  // enters here gets the canonical read, not a weaker one. A caller's own readerOptions win; `readerOptions: { pronounPresence: null }` turns the rung off. native/tests/one-door.test.mjs holds the two doors equal.
  // bare rows are not a parse: the entry's `parse` holds parsed sentences only, so a gap parser's rows are not handed in
  const core = { declension: canonicalDeclension, ...(eotCodec?.rowsOf && !eotCodec.gap ? { eotRowsOf: eotCodec.rowsOf } : {}), ...(composed ? { composed, eotRowsOf: composed.rowsOf } : {}), ...opts, language, lexicon: lex, readerOptions: { ...canonicalReaderOptions(), ...(opts.readerOptions ?? {}) }, ...(parser?.rowsOf && !parser.gap ? { rowsOf: parser.rowsOf } : {}) };
  const w = await readCore(text, core);
  for (const g of [...(composed?.gaps ?? []), ...sortGaps]) (w.gaps ??= []).push(g);
  assertPrimed(w, { allowDegraded: opts.allowDegraded === true });
  if (!w.aliasReport?.nonPersonal) noteMissingRuling(w, opts.readerOptions ?? {});
  if (parser?.gap) (w.gaps ??= []).push({ gap: "no_parser", stem, detail: parser.gap });
  for (const g of parser?.gaps ?? []) if (!(w.gaps ??= []).some((x) => x.gap === g.gap)) w.gaps.push(g);
  if (parser?.paniniWiktGap) (w.gaps ??= []).push({ gap: parser.paniniWiktGap.gap, stem, detail: parser.paniniWiktGap.detail });
  if (parser?.paniniGap) (w.gaps ??= []).push({ gap: parser.paniniGap.gap, stem, detail: parser.paniniGap.detail });
  if (parser?.by && w.parse) w.parseBy = parser.by;
  if (!lex) w.aliasReport = { giver: null, rows: [], gap: lexicon === false ? "the caller read without the hyperlexicon" : `no hyperlexicon is filed for ${stem}` };
  // A SECOND READING, carried beside the first and never in its place (owner, 2026-12-20: slang and typos). Only when the caller says whose
  // reading it is: every word the reader's own list does not know is offered another form (the dictionary's form-of; a typo one edit from a
  // known word, a tie refused), the text is read again with those forms, and each sentence keeps the second read as a guess beside the first.
  if (forWhom && w.eot?.length) {
    try {
      const { secondReading } = await import("./organs/second-reading.js");
      const vocab = new Set(Object.keys(priorsFor(stem)?.posPrior?.forms ?? {}).map((x) => x.toLowerCase()));
      const recs = Object.keys(w.eot).sort((a, b) => a - b).map((key) => ({ key, rec: w.eot[key] }));
      const at = [];
      for (const { key, rec } of recs) for (const l of rec.surface?.lines ?? []) { const c = l.split("\t"); if (c.length >= 8 && /^\d+$/.test(c[0])) at.push({ form: c[1], lemma: c[2], key, id: c[0], upos: c[3], feats: c[5], head: c[6], rel: c[7] }); }
      // "barkin'" comes from the tokenizer as "barkin" and a quote mark: where the two stand together and no quote is open, the mark is the word's own and they are weighed as one
      let pos = 0; for (const x of at) { const j = text.indexOf(x.form, pos); x.at = j; if (j >= 0) pos = j + x.form.length; }
      // A mark before a word and one after another word in the same sentence may be a quotation: neither is then taken for part of a word (a typed gap: "'bout ... doin'" is left as typed).
      const mark = (i) => at[i] && /^['’]$/.test(at[i].form), opens = (i) => { for (let k = i - 1; k >= 0 && at[k].key === at[i].key; k -= 1) if (/^['’‘]\p{L}/u.test(text.slice(at[k].at)) && !/\p{L}/u.test(text[at[k].at - 1] ?? " ")) return true; return false; }, closes = (i) => { for (let k = i + 1; at[k]?.key === at[i].key; k += 1) if (mark(k) && /\p{L}|\p{P}/u.test(text[at[k].at - 1] ?? " ")) return true; return false; }; // regex-ok: where the marks stand
      at.forEach((x, i) => { const n = at[i + 1]; if (n && n.key === x.key && mark(i + 1) && !opens(i) && x.at >= 0 && n.at === x.at + x.form.length && /\p{L}$/u.test(x.form) && !vocab.has(x.form.toLowerCase())) x.whole = x.form + "'"; }); // regex-ok: is it the mark, and a letter before it // regex-ok: a CoNLL-U id, not language
      const near = new Set([...vocab, ...at.map((x) => x.form.toLowerCase())]);
      const { heldBy, writings } = await import("./organs/word-fit-held.mjs"), held = (x) => vocab.has(x) || Array.isArray(lex?.get(x)), P = await piecesFor(stem), FIT = lex ? await fitFor(stem) : null;
      if (lex) await lex.want([...new Set(at.filter((x) => FIT || !held(x.form.toLowerCase())).flatMap((x) => [...(FIT ? writings(x.form) : []), x.form, x.form.toLowerCase(), ...(x.whole ? [x.whole.toLowerCase()] : [])]))]);
      // An unmet word the dictionary calls a form of others is one of those; if it is also a word of its own ("dey", a ruler of Algiers), that is weighed against them, neither favoured beforehand (declared: even). A plain inflection the reader undid
      // by itself ("chinquapins") is left alone: undoing it in the text would lose what it says. A word the dictionary does not list is taken apart. One it lists as nothing but itself is known.
      const listed = (l, lemma) => (lex?.aliasOf(l) ?? []).map((x) => String(x).toLowerCase()).filter((x) => x !== l && x !== String(lemma ?? "").toLowerCase() && !/[\s\[:]/.test(x)); // regex-ok: is it one token
      // where a table says how words stand together, every word is weighed by its place in its sentence, known or not
      const heldAs = heldBy(lex, at.map((x) => x.form), FIT?.defined), words = new Map(); at.forEach((x, i) => (words.get(x.key) ?? words.set(x.key, []).get(x.key)).push(i));
      const stood = FIT ? (form, i) => { if (/^['’]/.test(form) && closes(i)) return null; const row = words.get(at[i].key).filter((j) => !at[j - 1]?.whole), as = heldAs(form.toLowerCase().replaceAll("’", "'")), l = as?.of ?? [], met = FIT.met(form), own = met || !!as?.own; return FIT.meant(row.map((j) => at[j].whole ?? at[j].form), row.indexOf(i), { held: heldAs, lemma: at[i].lemma, whole: ["PRON", "DET", "ADV", "ADP", "PART", "CCONJ", "SCONJ", "INTJ"].includes(at[i].upos) }).filter((x) => x.belief > 0).map((x) => (x.form ? { ...x, ...(l.includes(x.form) ? { listed: true } : {}), ...(own && (met || !l.includes(x.form)) ? { own: true } : {}) } : x)); } : null; // regex-ok: where a mark stands
      const weigh = P ? (form, i) => { const l = form.toLowerCase(), of = listed(l, at[i].lemma), rows = lex?.get(l); if (Array.isArray(rows) && !of.length) return null; if (/^['’]/.test(form) && closes(i)) return null; const all = P.weigh(l, of.length ? { among: of, share: .5 } : {}); if (!of.length) return all;
        const mine = rows.some((x) => x.kind !== "form-of"), some = all.filter((x) => mine || x.form), sum = some.reduce((a, x) => a + x.belief, 0); if (mine && !some.some((x) => x.form)) return null; /* a word of its own, and of the others none was ever met ("crane", also a form of "cran") */ return sum ? some.map((x) => ({ ...x, belief: +(x.belief / sum).toFixed(4), ...(x.form ? { listed: true } : {}) })) : of.map((f) => ({ form: f, belief: 1 / of.length, listed: true })); } : null;
      const known = (x) => vocab.has(x) || (Array.isArray(lex?.get(x)) && !(P && listed(x, null).length));
      if (!P && !FIT && at.some((x) => !held(x.form.toLowerCase()))) (w.gaps ??= []).push({ gap: "no_word_pieces", stem, detail: "a word never met is not taken apart: learn the table with reader/scripts/learn-pieces.mjs" });
      // WHERE A NAME STANDS, by behaviour and not by its capital: the reader classed it a name, or it is one thing, done by or done to, with nothing on it that says which (no article, no owner, no number), in a text whose language is seen here to write articles
      const articles = at.some((x) => /PronType=Art/.test(x.feats)), main = new Set(["nsubj", "obj", "iobj", "nsubj:pass"]); // regex-ok: a feature of the reader's, not language
      const named = (i) => { const x = at[i]; return x.upos === "PROPN" || (articles && main.has(x.rel) && ["NOUN", "ADJ", "X"].includes(x.upos) && !/Number=Plur/.test(x.feats) && !at.some((y) => y.key === x.key && y.head === x.id && ["det", "nmod:poss", "nummod", "amod"].includes(y.rel))); }; // regex-ok: a feature of the reader's
      const second = await secondReading(at.map((x) => x.whole ?? x.form), { known, formOf: lex ? async (x) => (lex.aliasOf(x) ?? [])[0] ?? null : null, near: FIT ? null : near, forWhom, weigh: stood ?? weigh, every: !!FIT, named, name: (i) => at[i]?.upos === "PROPN" });
      for (const k of second?.kept ?? []) (recs.find((x) => x.key === at[k.at].key).rec.unsettled ??= []).push({ ...k, forWhom }); // weighed and left as typed: kept for whoever settles what was meant
      if (second?.changes.length) {
        // the text with only the nominated forms changed, each found in order; a token not found where it should be is left as typed
        const changed = new Map(second.changes.map((c) => [c.at, c]));
        let cursor = 0, fixed = "";
        at.forEach((x, i) => { if (changed.has(i - 1) && at[i - 1].whole) return; const j = text.indexOf(x.form, cursor); if (j < 0) return; const c = changed.get(i); fixed += text.slice(cursor, j) + (c ? (/^[^\p{L}]*\p{Lu}/u.test(x.form) ? c.to[0].toUpperCase() + c.to.slice(1) : c.to) : x.form); cursor = j + (c && x.whole ? x.whole : x.form).length; });
        fixed += text.slice(cursor);
        const again = await readCore(fixed, core);
        for (const { key, rec } of recs) {
          const mine = second.changes.filter((c) => at[c.at].key === key); if (!mine.length) continue;
          const r2 = again.eot?.[key];
          rec.second = { guess: true, forWhom, by: "the reader's second reading", changes: mine, ...(r2 ? { text: r2.surface?.text ?? null, lines: r2.surface?.lines ?? [], ...(r2.meaning ? { meaning: r2.meaning } : {}) } : { gap: "the second read has no sentence here" }) };
        }
        w.secondReading = { guess: true, forWhom, by: "the reader's second reading", changes: second.changes.length, sentences: recs.filter(({ rec }) => rec.second).length };
      }
    } catch (e) { (w.gaps ??= []).push({ gap: "second_reading_failed", stem, detail: String(e?.message ?? e).slice(0, 160) }); }
  }
  // every read says who gives each sentence, at the highest rung known (organs/givers.js): nothing read is ownerless
  if (w.eot?.length) { try { const { givenBy } = await import("./organs/givers.js"); w.givers = givenBy(w.eot, stem); const { carryGivers } = await import("./organs/carry-givers.js"); w.givers = carryGivers(text, w, { rowsOf: eotCodec?.rowsOf && !eotCodec.gap ? eotCodec.rowsOf : parser?.rowsOf }); } catch (e) { (w.gaps ??= []).push({ gap: "givers_failed", stem, detail: String(e?.message ?? e).slice(0, 160) }); } }
  // whom every pointing word may point at (he, who, this, I, his), in any language that has a parse: every candidate with its belief, for a higher layer to weigh; a guess, beside the pronoun lists above and never in their place
  if (w.eot?.length) { try { const { wordLinksOf, wordLinksSmelled } = await import("./adapters/text/word-links.js"); let r = null; if (opts.wordSmell?.embed) { try { r = await wordLinksSmelled(w, text, opts.wordSmell); } catch (e) { (w.gaps ??= []).push({ gap: "word_smell_failed", stem, detail: String(e?.message ?? e).slice(0, 160) }); } } else if (opts.wordSmell?.gap) (w.gaps ??= []).push({ stem, ...opts.wordSmell }); r ??= wordLinksOf(w, text); if (r.gap) (w.gaps ??= []).push({ gap: r.gap, stem, detail: r.detail }); else { w.wordLinks = r.links; w.someones = r.someones; } } catch (e) { (w.gaps ??= []).push({ gap: "word_links_failed", stem, detail: String(e?.message ?? e).slice(0, 160) }); } }
  // whom each third-person word is on, and what each being has been pointed at with (whom.js): every possible one with its belief, nobody said below the line; beside the links above, never in their place
  if (w.wordLinks?.length) { try { const { whomOf } = await import("./adapters/text/whom.js"), r = whomOf(w, text, { language: iso1Of(stem) ?? null }); if (r.gap) (w.gaps ??= []).push({ stem, ...r }); else { w.whom = r; const at = new Map(r.words.map((x) => [x.at[0], x])); for (const l of w.wordLinks) { const x = at.get(l.at[0]); if (x) l.whom = { kind: x.kind, possible: x.possible, say: x.say, guess: true }; } } } catch (e) { (w.gaps ??= []).push({ gap: "whom_failed", stem, detail: String(e?.message ?? e).slice(0, 160) }); } }
  // who is speaking and one record per being, stacked on the links above and beside them; only when a reader is handed the lessons (voices.js)
  if (w.eot?.length && opts.wordVoices) { try { const { voicesOf } = await import("./adapters/text/voices.js"), r = opts.wordVoices.gap ? opts.wordVoices : await voicesOf(w, text, opts.wordVoices); if (r.gap) (w.gaps ??= []).push({ stem, ...r }); else w.wordVoices = r; } catch (e) { (w.gaps ??= []).push({ gap: "word_voices_failed", stem, detail: String(e?.message ?? e).slice(0, 160) }); } }
  // last, so every ask this read made of the hyperlexicon is counted, and before the read is written, so its pharos entry names the gap
  const leftOut = lexiconLeftOut({ lexicon, lex, stem, from: lexiconFrom, reported: [w.aliasReport?.gap] });
  // THE DICTIONARY STOPPED MID-READ (2026-12-25): the check before the read asks only the text's first words, so a door that fell silent after it left a whole read with one gap on it. As in readSentences:
  // an ask of THIS read that the door did not answer refuses the read, unless it is read degraded on purpose. Only the lexicon's own log decides here, never what the alias consult reported.
  const silent = lex && !mayDegrade(opts) ? lexiconLeftOut({ lexicon, lex, stem, from: lexiconFrom }) : null;
  if (silent) throw new Error(`read refused: the dictionary stopped answering for ${stem} during the read (${silent.gap}: ${silent.detail}). Nothing is read without it; allowDegraded: true reads degraded on purpose.`);
  if (leftOut) (w.gaps ??= []).push(leftOut);
  // the fruit of the poison tree (the-fold/mode.mjs): what non-commercial things this reading rests on, each once: every codec that read a part of it, and the table of whom a pointing word is on
  { const { isNonCommercial } = await import("./the-fold/mode.mjs"), seen = new Map(), unread = new Set(); for (const p of codecs.values()) { for (const x of p.grammar?.model?.noncommercial ?? []) seen.set(x.what, x); for (const x of p.grammar?.model?.licenceUnread ?? []) unread.add(x); }
    if (w.whom) { const { whomTable } = await import("./adapters/text/whom.js"), T = whomTable(); if (T && (String(T.noncommercial).toLowerCase() === "true" || isNonCommercial(T.licence))) seen.set("tables/whom.json", { what: "tables/whom.json", licence: T.licence ?? null }); }
    // COMMERCIAL MODE USES ONLY WHAT IS KNOWN TO BE ALLOWED: there a codec whose licence nobody here has read counts as non-commercial ("licence: unread"), so what is read with it is left out
    // downstream like the rest. In non-commercial mode it is only said (licenceUnread). My call (Claude, 2026-12-29), put to the owner and not yet answered: it errs to the careful side.
    if (unread.size && !(await import("./the-fold/mode.mjs")).nonCommercial()) for (const x of unread) seen.set(x, { what: x, licence: "unread" });
    w.noncommercial = [...seen.values()]; if (unread.size) w.licenceUnread = [...unread];
    // TERMS: everything this reading rests on, open or not, each once, with licence, credit and the hash of its source (pharos lib/terms.mjs). `noncommercial` above is the part of it that is not open.
    const terms = new Map(); for (const p of codecs.values()) for (const x of p.grammar?.model?.terms ?? []) terms.set(x.what, x);
    if (seen.has("tables/whom.json")) { const { whomTable } = await import("./adapters/text/whom.js"), T = whomTable(); terms.set("tables/whom.json", { what: "tables/whom.json", licence: T?.licence ?? "unread", readFrom: "the table's own header", credit: { by: "the makers of the marked texts it was learned from (its learnedFrom)", publisher: "CorefUD" } }); }
    w.terms = [...terms.values()]; }
  return recordRead(w, text, { door: "native/reading.js#readDocument", allowDegraded: opts.allowDegraded === true }); // written into pharos, or refused (pharos rules WRITES-TO-PHAROS, FULL-CAPACITY)
}

/** POST /v1/read's body, the hyperlexicon asked first. Throws the door's typed refusals (a malformed tag, a bad maxCharacters). */
export async function readForDoor(text, { language = null, lexicon = "hyperlexicon", ...opts } = {}) {
  await rowsOfWithPaniniRoles((language ? stemOf(language) : null) ?? languageContextFor(String(text ?? ""), {}).language ?? "eng");   // load the codec so this door's read is EOT
  if (!mayDegrade(opts)) { const stem = (language ? stemOf(language) : null) ?? languageContextFor(String(text ?? ""), {}).language ?? "eng"; await assertDictionary(text, { lexicon, lex: isDefault(lexicon) ? lexiconFor(stem) : lexicon || null, stem }); }
  const { aliases, report } = await aliasesFor(text, { language, lexicon });
  return readCanonical(text, { ...opts, language, aliases, aliasReport: report });
}

/** ARE TWO TEXTS THE SAME, FOR A PERSPECTIVE? Sameness as a defeasible commitment (kernel/commitments.js) read by organs/same-for.js: each text read
 *  by readDocument, its acts heard onto one notes ledger, every correspondence a same-as from its giver, every unplaced part put forward as noise,
 *  each tested against the perspective with a named null. Verdict "same" | "other" | "gap"; every residual difference is SIG (○) or NUL (∅).
 *  questions: the asking perspective (strings), or none for the reader's default (every role of every act). licence(l1, l2) → "same" | "converse"
 *  | null: a caller's giver for correspondences across two relations. Loaded lazily: the adapter itself reads through this file. */
export async function sameFor(first, second, opts = {}) {
  const { sameForText } = await import("./adapters/text/same-for-text.js");
  return sameForText(first, second, opts);
}
