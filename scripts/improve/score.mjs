#!/usr/bin/env node
// score.mjs: THE SCOREBOARD. Reads one part of every language's trees with the reader of one checkout under one set of priors, and counts, sentence by sentence.
//   node scripts/improve/score.mjs --state=<dir> --split=select --priors=<dir> [--checkout=<dir>] [--strip=mark,case] [--find] [--only=<stem>,<stem>] --out=<dir>
// Env, no defaults: UD_TREEBANKS, KHORA_PRIORS_DIR, HL_DOOR (the dictionary must answer: a read without it is no read, and the run stops).
// The reading is the baseline scout's (parsing/scout/baseline/baseline.mjs): the reader's own parse with the dictionary weighing each word's class, the language given, each sentence whole and alone.
// Words are paired by where they stand in the sentence. A word cut unlike the trees is wrong in every measure. Punctuation is left out of the word measures.
// Per sentence it keeps counts only, never text: <out>/<stem>.json = { cols, rows: [[...] a sentence], reading: sha256 of every row the reader gave }.
// Measures (numerator over denominator, by stage):
//   cut        words found where the trees have them            class     word class right           features  every feature the same
//   tie        hangs on the right word                           tie+name  and the relation is right
//   said-of    the trees' subject read as subject of the same word         doing   the trees' main predicate is the reader's root
//   person-1/2, person-3   verbs and helpers the trees mark with that person carry it          denial   words the trees mark as denying carry it
//   same       (with --strip) the sentence reads the same once its closing mark (the last words the TREES class as punctuation) is taken off and its letters are lowered
//   lost-cut, lost-class, lost-tie, lost-features   each word of the trees counted once, at the FIRST stage where the reader departs from them
//   given-class   (with --find) THE TREES' ANSWER HANDED IN AT ONE STAGE, AND READ ON: tie+name when the reader is handed the trees' word class for every word it cut as the trees
//              do, through its own door (the `sorts` option of rowsOf: "this text's weighing of each word's class"). What the class stage is worth is what that recovers.
//              The trees' CUT cannot be handed in through the door, and a file that holds the parser bare must be named in reader/tests/one-reading.test.mjs, which this folder
//              does not touch. So the cut stage is counted (lost-cut), not read on. Said in RESULT.md.
// --split=vault is refused unless VAULT_OPEN is set: only audit.mjs, started by a person, reads the vault.
import fs from "node:fs"; import path from "node:path"; import { pathToFileURL, fileURLToPath } from "node:url";
import { ROOT, args, need, refuse, stateDir, sha, squeeze, baseRel, fset, writeJson, readerEnv } from "./lib.mjs"; import { listOf, sentencesOfPart, stemsCut } from "./splits.mjs";

export const COLS = ["words", "found", "class", "features", "tie", "tie+name", "subjects", "said-of", "roots", "doing", "p12", "p12ok", "p3", "p3ok", "denials", "denial", "lost-cut", "lost-class", "lost-tie", "lost-features", "same", "sentences", "errors", "given-class"];
export const MEASURES = { cut: ["found", "words"], class: ["class", "words"], features: ["features", "words"], tie: ["tie", "words"], "tie+name": ["tie+name", "words"], "said-of": ["said-of", "subjects"], doing: ["doing", "roots"], "person-1/2": ["p12ok", "p12"], "person-3": ["p3ok", "p3"], denial: ["denial", "denials"], same: ["same", "sentences"] };
export const STAGES = { cut: "cut", class: "class", tie: "tie+name", features: "features" };   // the stage a fault is found at, and the measure a move at that stage is judged on
const SUBJ = new Set(["nsubj", "csubj"]), VERBAL = new Set(["VERB", "AUX"]);

// where each word stands in the text without its spaces: [a, b). Words the trees cut out of one written word share its span; so do the reader's. (The scout's pairing, unchanged.)
function goldSpans(s) { const sq = squeeze(s.text), out = []; let at = 0, lastR = null, lastSpan = null;
  for (const w of s.words) { if (w.range) { if (w.range !== lastR) { const f = squeeze(w.range.form), i = sq.indexOf(f, at); lastR = w.range; lastSpan = i >= 0 ? [i, i + f.length] : null; if (i >= 0) at = i + f.length; } if (lastSpan) out.push({ id: w.id, a: lastSpan[0], b: lastSpan[1] }); continue; }
    const f = squeeze(w.form), i = sq.indexOf(f, at); if (i >= 0) { out.push({ id: w.id, a: i, b: i + f.length }); at = i + f.length; } }
  return out; }
function sysSpans(rows, cleaned) { const at16 = new Map(); let i16 = 0, n = 0; for (const ch of cleaned) { at16.set(i16, n); i16 += ch.length; if (ch.trim() !== "") n++; } at16.set(i16, n);
  const out = []; for (const r of rows) { if (r.start == null || r.end == null) continue; const a = at16.get(r.start), b = at16.get(r.end); if (a == null || b == null) continue; out.push({ id: r.id, a, b }); } return out; }
function keysOf(G, S) { const key = (list) => { const m = new Map(); let prev = null, k = 0; for (const x of list) { const sp = `${x.a}-${x.b}`; k = sp === prev ? k + 1 : 0; prev = sp; m.set(x.id, `${sp}#${k}`); } return m; }, gk = key(G), sk = key(S);
  const groups = (list) => { const g = []; for (const x of list) { const last = g.at(-1); if (last && last.a === x.a && last.b === x.b) last.ids.push(x.id); else g.push({ a: x.a, b: x.b, ids: [x.id] }); } return g.filter((x) => x.ids.length > 1); };
  const remap = (many, other, otherKeys) => { for (const g of many) { const inside = other.filter((x) => x.a >= g.a && x.b <= g.b); if (inside.length === g.ids.length && !inside.every((x) => x.a === g.a && x.b === g.b)) inside.forEach((x, i) => otherKeys.set(x.id, `${g.a}-${g.b}#${i}`)); } };
  remap(groups(S), G, gk); remap(groups(G), S, sk); return { gk, sk }; }

// one sentence of the trees against the reader's rows: the counts, in COLS order
export function count(s, rows, cleaned) { const c = Object.fromEntries(COLS.map((k) => [k, 0])); c.sentences = 1; c.roots = 1; const W = s.words.filter((w) => w.upos !== "PUNCT"); c.words = W.length; c.subjects = s.words.filter((w) => SUBJ.has(w.rel)).length;
  for (const w of W) { if (VERBAL.has(w.upos)) { const pf = w.feats.find((f) => f.startsWith("Person=")); if (pf === "Person=3") c.p3++; else if (pf === "Person=1" || pf === "Person=2") c.p12++; } if (w.feats.includes("Polarity=Neg")) c.denials++; }
  if (!rows) { c.errors = 1; c["lost-cut"] = W.length; return COLS.map((k) => c[k]); }
  const { gk, sk } = keysOf(goldSpans(s), sysSpans(rows, cleaned)), byKey = new Map(rows.filter((r) => sk.has(r.id)).map((r) => [sk.get(r.id), r])), hk = (id, keys) => (id ? keys.get(id) ?? `?${id}` : "root");
  for (const w of s.words) { const r = byKey.get(gk.get(w.id)), headOK = !!r && hk(w.head, gk) === hk(r.head, sk), rf = r ? fset(r.feats) : [], named = headOK && baseRel(r.deprel) === w.rel;
    if (SUBJ.has(w.rel) && headOK && SUBJ.has(baseRel(r.deprel))) c["said-of"]++;
    if (w.upos === "PUNCT") continue; if (!r) { c["lost-cut"]++; continue; } c.found++; const cls = r.upos === w.upos, fe = rf.join("|") === w.feats.join("|"); if (cls) c.class++; if (fe) c.features++; if (headOK) c.tie++; if (named) c["tie+name"]++;
    if (!cls) c["lost-class"]++; else if (!named) c["lost-tie"]++; else if (!fe) c["lost-features"]++;
    if (VERBAL.has(w.upos)) { const pf = w.feats.find((f) => f.startsWith("Person=")); if (pf && rf.includes(pf)) { if (pf === "Person=3") c.p3ok++; else if (pf === "Person=1" || pf === "Person=2") c.p12ok++; } }
    if (w.feats.includes("Polarity=Neg") && rf.includes("Polarity=Neg")) c.denial++; }
  const groot = s.words.find((w) => w.head === 0), rr = groot ? byKey.get(gk.get(groot.id)) : null; if (rr && rr.head === 0) c.doing = 1;
  return COLS.map((k) => c[k]); }

// the trees' word class for every word the reader cut as the trees do; the reader's own class for a word it cut otherwise (there the trees have no one word to speak for)
export function classesAsTrees(s, rows, cleaned) { const { gk, sk } = keysOf(goldSpans(s), sysSpans(rows, cleaned)), gold = new Map(s.words.filter((w) => gk.has(w.id)).map((w) => [gk.get(w.id), w])); return rows.map((r) => gold.get(sk.get(r.id))?.upos ?? r.upos); }
// the sentence without its closing mark and without capitals. The mark is whatever the trees class as punctuation at the sentence's end: no list of marks is typed here.
export function stripped(s, what) { let t = s.text.trimEnd(), dropped = 0; if (what.includes("mark")) for (let i = s.words.length - 1; i >= 0 && s.words[i].upos === "PUNCT" && t.endsWith(s.words[i].form); i--) { t = t.slice(0, t.length - s.words[i].form.length).trimEnd(); dropped++; }
  return { text: what.includes("case") ? t.toLowerCase() : t, dropped }; }
// a reading as class, tie and relation by place in the sentence (ids differ between two reads; places do not)
const partOrRefuse = (L, split) => { try { return sentencesOfPart(L, split); } catch (e) { return refuse(e.message); } };
const shape = (rows) => { const at = new Map(rows.map((r, i) => [r.id, i])); return rows.map((r) => `${r.upos}\u0001${r.head ? at.get(r.head) ?? "?" : "root"}\u0001${baseRel(r.deprel)}`); };
export function sameReading(rows, rowsStripped, dropped) { if (!rows || !rowsStripped) return 0; const a = shape(rows), keep = rows.length - dropped; if (dropped && a.slice(0, keep).some((x) => x.split("\u0001")[1] !== "root" && +x.split("\u0001")[1] >= keep)) return 0;
  const b = shape(rowsStripped); return b.length === keep && b.every((x, i) => x === a[i]) ? 1 : 0; }

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const a = args(), state = stateDir(a), split = a.split ?? refuse("say which part: --split=select (or confirm-A, fold-<k>; vault only through audit.mjs)"), out = path.resolve(a.out ?? refuse("say where the counts go: --out=<dir>")), strip = typeof a.strip === "string" ? a.strip.split(",") : [];
  if (split === "fit") refuse("the fit part is what tables are made from: a score on it says nothing"); if (split === "vault" && !process.env.VAULT_OPEN) refuse("the vault is sealed: only audit.mjs, started by a person with VAULT_OPEN=<claim>, reads it");
  need("UD_TREEBANKS", "folders of UD_* treebanks"); need("HL_DOOR", "the dictionary door"); const priors = path.resolve(typeof a.priors === "string" ? a.priors : need("KHORA_PRIORS_DIR", "the priors folder")), home = path.resolve(a.checkout ?? ROOT);
  // the reader of THAT checkout, under THOSE priors: its own environment names, pointed there before it is loaded
  { const e = readerEnv(home, priors); for (const k of ["PHAROS", "PHAROS_MEMBERS"]) delete process.env[k]; Object.assign(process.env, e); }
  const imp = (f) => import(pathToFileURL(path.join(home, f)).href), R = await imp("reader/reading.js"), WS = await imp("reader/adapters/text/word-sorts.js"), SP = await imp("reader/adapters/text/spans.js"), RA = await imp("reader/organs/read-atoms.js");
  const FIND = !!a.find, TN = COLS.indexOf("tie+name");
  const only = typeof a.only === "string" ? a.only.split(",") : null, board = [["stem", "measure", "right", "of", "per cent"]]; fs.mkdirSync(out, { recursive: true });
  for (const stem of stemsCut(state).filter((s) => !only || only.includes(s))) { const L = listOf(state, stem), S = partOrRefuse(L, split), rec = { stem, split, part: L.parts[split].sum, sentences: S.length, strip, cols: COLS, rows: [], status: "scored" };
    let p; try { p = await R.rowsOfWithPaniniRoles(stem); } catch (e) { rec.status = `codec did not load: ${String(e.message).slice(0, 120)}`; } if (p && (!p.rowsOf || p.gap)) rec.status = `codec gap: ${String(p.gap).slice(0, 120)}`;
    if (rec.status === "scored") { const lex = R.lexiconFor(stem); if (!lex) rec.dictionary = "the reader holds no dictionary for this language"; const all = [];
      const read = async (text) => { let sorts = null; if (lex) { const from = lex.log?.length ?? 0, cutS = SP.splitSentences(text).map((x) => x.text); sorts = await WS.sortsReader(p.grammar.model, cutS.map(p.formsOf), { stem, lexicon: lex }); const bad = (lex.log ?? []).slice(from).find((x) => x.gap); if (bad) refuse(`the dictionary did not answer (${bad.gap}) while reading ${stem}: no score is written. Start the door HL_DOOR names.`); if (typeof sorts !== "function") { rec.sortGap = sorts?.gap ?? "?"; sorts = null; } }
        const rows = p.rowsOf(text, sorts ? { sorts } : {}); return Array.isArray(rows) ? rows : null; };
      for (const s of S) { let rows = null; try { rows = await read(s.text); } catch (e) { rec.firstError ??= String(e.message).slice(0, 160); }
        const c = count(s, rows, rows ? RA.cleanText(s.text).text : ""); all.push(rows ? rows.map((r) => [r.form, r.upos, r.feats ?? "", r.head, r.deprel]) : null);
        if (FIND) { let handed = false, g = null; const cleaned = RA.cleanText(s.text).text;
          if (rows) { try { const tags = classesAsTrees(s, rows, cleaned), r2 = p.rowsOf(s.text, { sorts: (forms) => ((handed = forms.length === tags.length) ? tags : null) }); if (handed && Array.isArray(r2)) g = count(s, r2, cleaned)[TN]; } catch (e) { rec.findError ??= String(e.message).slice(0, 160); } }
          c[COLS.indexOf("given-class")] = g ?? c[TN]; }
        if (strip.length) { const t = stripped(s, strip); let r2 = null; try { r2 = t.text ? await read(t.text) : null; } catch { r2 = null; } c[COLS.indexOf("same")] = sameReading(rows, r2, t.dropped); }
        rec.rows.push(c); }
      rec.reading = sha(JSON.stringify(all)); }
    writeJson(path.join(out, `${stem}.json`), rec); const sum = (k) => rec.rows.reduce((t, r) => t + r[COLS.indexOf(k)], 0);
    for (const [m, [num, den]] of Object.entries(MEASURES)) { if (m === "same" && !strip.length) continue; const x = sum(num), y = sum(den); board.push([stem, m, x, y, y ? (100 * x / y).toFixed(1) : "-"]); }
    console.log(`${stem} ${rec.status}: ${rec.rows.length} sentences${rec.firstError ? `; first error: ${rec.firstError}` : ""}`); }
  fs.writeFileSync(path.join(out, "BOARD.tsv"), board.map((r) => r.join("\t")).join("\n") + "\n"); process.exit(0);
}
