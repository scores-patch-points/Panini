#!/usr/bin/env node
// signals.mjs: FIVE ACCUSATIONS A SENTENCE, WITHOUT TREES (2026-12-25). A signal is a test the reader can run on a sentence by itself. An accusation says "this sentence may be read wrongly".
// It never says how the sentence should be read, it writes no table and it changes no reading: it only points. Whether a signal tells the truth is measured by scripts/signal-honesty.mjs
// against trees; the loop may use a signal to point at sentences only where eval/signals/HONEST.tsv shows it honest.
//   node scripts/signals.mjs --split=select --priors=<dir> --out=<dir> [--splits=<path to the board's splits.mjs>] [--languages=aaa,bbb]
//   node scripts/signals.mjs --text=<file, one sentence a line> --language=<stem> --priors=<dir> --out=<dir>          (text that has no trees)
// Handed in by environment, with no default: HL_DOOR (the dictionary), UD_TREEBANKS (for --split), and the rest of a read's environment as the instance gives it.
// With --split it is handed the TEXT of each sentence only: never a tree. Every language goes through the same five tests; a test that cannot speak for a sentence is silent there, and says so.
//   dictionary  a word's class is less likely with what the dictionary holds for it than with no dictionary (the language's own entry of tables/word-sorts.json; nothing typed)
//   same        read again with the closing mark cut off and every letter lowered, the reading differs. The mark is the reader's own last word when the reader classes it as a mark.
//   trip        read, said back by the language's own way back (ud-grammar-<stem>), read again: the ties are not the same
//   rivals      the parser's three best parses (its beam, over the reading's own word classes) do not hold the same root and the same subject ties
//   person      a word read as subject and its verb (or the verb's helper) both carry a person, and the persons differ
// Writes <out>/<stem>.json: per sentence, numbers only (FIELDS below), never a word. The same run twice gives the same bytes. <out>/RUN.json holds what was run and the timing.
// One language a process: the beam parser of a language is large, so the languages are run one after another, each in its own process, never two at once.
import fs from "node:fs"; import path from "node:path"; import zlib from "node:zlib"; import crypto from "node:crypto"; import { spawnSync } from "node:child_process"; import { fileURLToPath, pathToFileURL } from "node:url";
const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, "..");
export const SIGNALS = ["dictionary", "same", "trip", "rivals", "person"];
// per sentence: the words the reader cut (marks left out), then for each signal whether it could speak (…Can) and whether it accuses
export const FIELDS = ["words", "unread", ...SIGNALS.flatMap((s) => [`${s}Can`, s])];
const base = (r) => String(r ?? "").split(":")[0], low = (w) => String(w ?? "").toLowerCase(), SUBJ = new Set(["nsubj", "csubj"]), HELPER = new Set(["aux", "cop"]), MARK = "PUNCT";
const personOf = (feats) => String(feats ?? "").split("|").find((f) => f.startsWith("Person=")) ?? null;

// ── the five tests, each on rows alone (no trees) ─────────────────────────────────────────────────────────────────────────────────────────────────────────
/** dictionary: sortsOf(word) -> the dictionary's sorts or null; T: the language's entry of word-sorts.json. -> { can, accused, against } */
export function dictionaryAgainst(rows, sortsOf, T) { let can = false, against = 0; if (!T || !sortsOf) return { can, accused: false, against };
  for (const r of rows) { if (r.upos === MARK) continue; const S = (sortsOf(r.form) ?? []).filter((s) => T.sorts?.[s]); if (!S.length) continue; can = true;
    const withDictionary = S.reduce((a, s) => a + (T.sorts[s][r.upos] ?? 0), 0) / S.length, without = T.prior?.[r.upos] ?? 0; if (withDictionary < without) against++; }
  return { can, accused: against > 0, against }; }
/** the shape two readings are compared by: class, head (as a place among the rows) and relation without its subtype */
export const shapeOf = (rows) => { const at = new Map(rows.map((r, i) => [r.id, i])); return rows.map((r) => `${r.upos}|${r.head === 0 ? -1 : at.get(r.head) ?? -2}|${base(r.deprel)}`); };
export const sameReading = (a, b) => { if (!a || !b) return false; const x = shapeOf(a), y = shapeOf(b); return x.length === y.length && x.every((v, i) => v === y[i]); };
/** the sentence without its closing mark and without capitals: the mark is the reader's own last row when the reader classes it as a mark. -> { text, dropped } */
export function bareOf(cleaned, rows) { const last = rows.at(-1); let text = cleaned, dropped = false;
  if (last && last.upos === MARK && last.start != null) { const cut = cleaned.slice(0, last.start).trimEnd(); if (cut !== "") { text = cut; dropped = true; } }
  return { text: text.toLowerCase(), dropped }; }
/** the ties of a reading, order not counted, marks left out: word as written (lowered), class, relation, head word (lowered) or ROOT */
export const tiesOf = (rows) => { const by = new Map(rows.map((r) => [r.id, r])); return rows.filter((r) => r.upos !== MARK).map((r) => `${low(r.form)}|${r.upos}|${base(r.deprel)}|${r.head === 0 ? "ROOT" : low(by.get(r.head)?.form ?? "?")}`).sort().join("\n"); };
/** rivals: parses -> whether they hold the same root(s) and the same subject ties */
export const rootAndSubjects = (rows) => rows.filter((r) => r.head === 0).map((r) => r.id).join(",") + "|" + rows.filter((r) => SUBJ.has(base(r.deprel))).map((r) => `${r.id}>${r.head}`).join(",");
export const rivalsDisagree = (parses) => ({ can: parses.length > 1, accused: parses.length > 1 && new Set(parses.map(rootAndSubjects)).size > 1 });
/** person: a subject and its verb (or the helper or linking word on that verb) both carry a person and they differ */
export function personDisagrees(rows) { const by = new Map(rows.map((r) => [r.id, r])); let can = false, accused = false;
  for (const r of rows) { if (!SUBJ.has(base(r.deprel))) continue; const ps = personOf(r.feats), h = by.get(r.head); if (!ps || !h) continue;
    const own = personOf(h.feats), heard = own ? [own] : rows.filter((x) => x.head === h.id && HELPER.has(base(x.deprel))).map((x) => personOf(x.feats)).filter(Boolean); if (!heard.length) continue;
    can = true; if (!heard.includes(ps)) accused = true; }
  return { can, accused }; }

// ── one language, in this process ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
const sha = (b) => crypto.createHash("sha256").update(b).digest("hex");
async function oneLanguage(stem, args) {
  const PRIORS = path.resolve(args.priors), OUT = path.resolve(args.out), outF = path.join(OUT, `${stem}.json`), t0 = Date.now();
  const rec = { stem, source: args.split ? `split ${args.split}` : "text", status: "logged", fields: FIELDS };
  const done = (why) => { if (why) rec.status = why; fs.writeFileSync(outF, JSON.stringify(rec) + "\n"); fs.writeFileSync(path.join(OUT, `${stem}.time`), `${Date.now() - t0}\n`); console.log(stem, rec.status, rec.per ? `${rec.per.length} sentences` : ""); };
  if (!process.env.HL_DOOR) { console.error("HL_DOOR is not handed in (the dictionary's door)"); process.exit(2); }
  // the environment of a read, pointed at this checkout and the priors asked for (as the board's scorer does)
  { const was = process.env.PANINI_HOME; if (was && was !== ROOT) for (const [k, v] of Object.entries(process.env)) if (typeof v === "string" && v.includes(was)) process.env[k] = v.split(was).join(ROOT); process.env.PANINI_HOME = ROOT;
    const pri = process.env.FOLD_UD_CODECS ?? process.env.KHORA_PRIORS_DIR; if (pri && pri !== PRIORS) for (const [k, v] of Object.entries(process.env)) if (typeof v === "string" && v.includes(pri)) process.env[k] = v.split(pri).join(PRIORS); process.env.FOLD_UD_CODECS = PRIORS; process.env.KHORA_PRIORS_DIR = PRIORS; }
  const imp = (f) => import(pathToFileURL(path.join(ROOT, f)).href);
  const R = await imp("reader/reading.js"), WS = await imp("reader/adapters/text/word-sorts.js"), SP = await imp("reader/adapters/text/spans.js"), RA = await imp("reader/organs/read-atoms.js"), UP = await imp("reader/adapters/text/ud-parser.js"), ER = await imp("reader/kernel/eot-realize.js"), EO = await imp("reader/kernel/eot-rich.js");
  let p; try { p = await R.rowsOfWithPaniniRoles(stem); } catch (e) { return done(`codec did not load: ${String(e.message).slice(0, 120)}`); }
  if (!p?.rowsOf || p.gap) return done(`codec gap: ${String(p?.gap).slice(0, 120)}`);
  // the sentences: their text only
  let texts;
  if (args.split) { const S = await import(pathToFileURL(path.resolve(args.splits ?? path.join(ROOT, "eval/scoreboard/splits.mjs"))).href), loc = S.locate(p.grammar?.model?.meta ?? {}); if (loc.gap) return done(loc.gap);
    let part; try { part = S.partOf(stem, args.split, loc); } catch (e) { return done(`refused: ${e.message}`); }
    texts = part.sentences.map((s) => s.text); rec.treebank = loc.tb; rec.file = part.file; rec.ids = sha(part.sentences.map((s) => `${s.index}`).join("\n")); }   // the board's own hash of the sentences, so the two can be joined
  else { texts = fs.readFileSync(args.text, "utf8").split("\n").map((l) => l.trim()).filter(Boolean); rec.ids = sha(texts.map((_, i) => `${i}`).join("\n")); }
  const model = p.grammar.model, lex = R.lexiconFor(stem), T = WS.sortTable().languages[stem] ?? null, sortsOf = lex && T ? WS.sortsFrom(lex) : null;
  const gFile = path.join(PRIORS, `ud-grammar-${stem}.json.gz`), G = fs.existsSync(gFile) ? JSON.parse(zlib.gunzipSync(fs.readFileSync(gFile))) : null, wayBack = G ? { forms: new Map(Object.entries(G.forms ?? {})), params: G.order ?? null, pairs: G.pairs ?? null, context: G.context ?? null, spaced: G.spaced !== false } : null;
  rec.speaks = { dictionary: !!sortsOf, trip: !!wayBack }; rec.silentWhy = { ...(sortsOf ? {} : { dictionary: !lex ? "no dictionary for the language" : "no entry in tables/word-sorts.json" }), ...(wayBack ? {} : { trip: "the priors hold no way back (ud-grammar) for the language" }) };
  const read = async (text) => { let sorts = null; if (lex) { const from = lex.log?.length ?? 0, cut = SP.splitSentences(text).map((x) => x.text); sorts = await WS.sortsReader(model, cut.map(p.formsOf), { stem, lexicon: lex }); const bad = (lex.log ?? []).slice(from).find((x) => x.gap); if (bad) throw Object.assign(new Error(`dictionary unanswered: ${bad.gap}`), { dictionary: true }); if (typeof sorts !== "function") sorts = null; }
    const rows = p.rowsOf(text, sorts ? { sorts } : {}); return Array.isArray(rows) ? rows : null; };
  const sayBack = (rows, text) => { try { const record = EO.toEot({ tokens: rows.map((r) => ({ id: r.id, form: r.form, lemma: r.lemma ?? r.form, upos: r.upos, xpos: "_", feats: r.feats || "_", head: r.head, deprel: r.deprel, deps: "_", misc: "_" })), lines: [], comments: [], multi: [], empty: [], sentId: "s", text }, {}); const back = ER.realizeRecord(record, wayBack); return typeof back === "string" && back.trim() !== "" ? back : null; } catch { return null; } };
  const per = (rec.per = []), tryRead = async (text) => { try { return await read(text); } catch (e) { if (e.dictionary) throw e; rec.firstErr ??= String(e.message).slice(0, 160); return null; } };
  try {
    for (const text of texts) { const row = Object.fromEntries(FIELDS.map((f) => [f, 0])), A = await tryRead(text);
      if (!A || !A.length) { row.unread = 1; per.push(FIELDS.map((f) => row[f])); continue; }
      row.words = A.filter((r) => r.upos !== MARK).length; const cleaned = RA.cleanText(text).text;
      // 1 dictionary
      { const d = dictionaryAgainst(A, sortsOf, T); row.dictionaryCan = +d.can; row.dictionary = +d.accused; }
      // 2 same without mark and capitals
      { const bare = bareOf(cleaned, A); if (bare.text !== cleaned) { row.sameCan = 1; const B = await tryRead(bare.text); row.same = +!sameReading(bare.dropped ? A.slice(0, -1) : A, B); } }
      // 3 read, say back, read again
      if (wayBack) { row.tripCan = 1; const back = sayBack(A, cleaned), C = back ? await tryRead(back) : null; row.trip = +!(C && tiesOf(A) === tiesOf(C)); }
      // 4 the three best parses, over the reading's own classes
      { let forms = p.grammar.cut(cleaned).map((t) => t.form); if (forms.length !== A.length) forms = p.grammar.cut(text).map((t) => t.form); let K = []; try { K = UP.analyseK(model, forms, 3, forms.length === A.length ? A.map((r) => r.upos) : null); } catch (e) { rec.firstErr ??= String(e.message).slice(0, 160); }
        const v = rivalsDisagree(K.map((x) => x.rows)); row.rivalsCan = +v.can; row.rivals = +v.accused; }
      // 5 subject and verb in person
      { const v = personDisagrees(A); row.personCan = +v.can; row.person = +v.accused; }
      per.push(FIELDS.map((f) => row[f])); }
  } catch (e) { if (!e.dictionary) throw e; rec.status = `stopped: ${e.message}`; }
  rec.counts = Object.fromEntries(FIELDS.map((f, i) => [f, per.reduce((a, r) => a + r[i], 0)])); rec.counts.sentences = per.length; done(); }

// ── the door ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = Object.fromEntries(process.argv.slice(2).map((a) => { const i = a.indexOf("="); return i < 0 ? [a.slice(2), true] : [a.slice(2, i), a.slice(i + 1)]; }));
  if (!args.priors || !args.out || (!args.split && !(args.text && args.language))) { console.error("node scripts/signals.mjs --split=select --priors=<dir> --out=<dir> [--splits=<splits.mjs>] [--languages=a,b]\nnode scripts/signals.mjs --text=<file> --language=<stem> --priors=<dir> --out=<dir>"); process.exit(2); }
  if (args.one) { await oneLanguage(args.one, args); process.exit(0); }
  fs.mkdirSync(path.resolve(args.out), { recursive: true });
  const only = String(args.languages ?? "").split(",").filter(Boolean), held = [...new Set(fs.readdirSync(path.resolve(args.priors)).filter((x) => x.startsWith("ud-parser-") && x.endsWith(".json.gz")).map((x) => x.split("-")[2]))].sort();
  const stems = args.text ? [args.language] : held.filter((s) => !only.length || only.includes(s)), run = { source: args.split ? `split ${args.split}` : `text ${args.text}`, priors: path.resolve(args.priors), checkout: ROOT, fields: FIELDS, languages: {} };
  for (const stem of stems) { const r = spawnSync(process.execPath, [fileURLToPath(import.meta.url), ...process.argv.slice(2), `--one=${stem}`], { stdio: "inherit", env: process.env });   // one after another: never two at once
    const f = path.join(path.resolve(args.out), `${stem}.json`), tf = path.join(path.resolve(args.out), `${stem}.time`), j = fs.existsSync(f) && r.status === 0 ? JSON.parse(fs.readFileSync(f, "utf8")) : null;
    run.languages[stem] = { status: j ? j.status : `the process ended with ${r.status ?? r.signal}`, sentences: j?.per?.length ?? 0, ms: fs.existsSync(tf) ? +fs.readFileSync(tf, "utf8") : null }; if (fs.existsSync(tf)) fs.unlinkSync(tf); }
  fs.writeFileSync(path.join(path.resolve(args.out), "RUN.json"), JSON.stringify(run, null, 1) + "\n"); process.exit(0);
}
