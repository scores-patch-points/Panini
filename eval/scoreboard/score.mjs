#!/usr/bin/env node
// score.mjs: THE SCOREBOARD'S READER (2026-12-25). Every codec language, one after another, one process: its sentences of one split (splits.mjs) read by the reader's own door and counted against the trees.
//   node eval/scoreboard/score.mjs --split=select --priors=<dir> --out=<dir> [--checkout=<dir>] [--strip=mark,case] [--languages=aaa,bbb] [--same=off]
//   --priors     the folder of codecs to read with (the published priors, or the owner's local ones). Both are always scored: two runs.
//   --checkout   another Panini checkout to score (its reader, its tables); default: this one. The split lists are always this checkout's.
//   --strip      score the reading of the sentence with its closing mark taken off (mark) and every letter lowered (case), against the same trees
//   --same=off   leave out the second reading that 'same without mark and capitals' needs (twice as fast). --same=mark or --same=case: the second reading has only the closing mark taken
//                off, or only the letters lowered, so each half can be seen alone (the counts strip, sameCut, sameClass, same are then of that half; RUN.json says which)
// Handed in by environment, with no default: UD_TREEBANKS (folders of UD_* treebanks, ':' between), HL_DOOR (the dictionary), and the rest of a read's environment as the instance gives it.
// The reading is the reader's own parse with the dictionary weighing each word's sort, as readDocument does it (rowsOfWithPaniniRoles + sortsReader), the language given, the sentence handed whole and alone.
// Writes <out>/<stem>.json: counts and per-sentence counts, never a sentence; and <out>/RUN.json (what was run, and timing, which is not a count). The same run twice gives the same <stem>.json bytes.
// Words are paired by where they stand in the sentence with its spaces taken out. A word cut unlike the trees is wrong in every measure. Punctuation is left out of the word measures.
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath, pathToFileURL } from "node:url";
import { ROOT, SEED, sha, locate, partOf, listed, idsHash, rng, shuffle, seedOf, stemsIn } from "./splits.mjs"; import { FIELDS } from "./stats.mjs";
const args = Object.fromEntries(process.argv.slice(2).map((a) => { const i = a.indexOf("="); return i < 0 ? [a.slice(2), true] : [a.slice(2, i), a.slice(i + 1)]; }));
if (!args.split || !args.priors || !args.out) { console.error("node eval/scoreboard/score.mjs --split=<fit|select|confirm-A|fold-N> --priors=<dir> --out=<dir> [--checkout=<dir>] [--strip=mark,case] [--languages=a,b] [--same=off]"); process.exit(2); }
if (!process.env.HL_DOOR) { console.error("HL_DOOR is not handed in (the dictionary's door): a read without the dictionary is not scored"); process.exit(2); }
const HOME = path.resolve(args.checkout ?? ROOT), PRIORS = path.resolve(args.priors), OUT = path.resolve(args.out), STRIP = new Set(String(args.strip ?? "").split(",").filter(Boolean)), ONLY = String(args.languages ?? "").split(",").filter(Boolean), SAME = args.same !== "off", HALF = new Set(String(args.same === true || args.same == null || args.same === "off" ? "mark,case" : args.same).split(",").filter(Boolean));
if (SAME && ![...HALF].every((x) => x === "mark" || x === "case")) { console.error("--same takes off, mark, case, or mark,case"); process.exit(2); }
// the environment of a read, pointed at the checkout and the priors asked for
{ const was = process.env.PANINI_HOME; if (was && was !== HOME) for (const [k, v] of Object.entries(process.env)) if (typeof v === "string" && v.includes(was)) process.env[k] = v.split(was).join(HOME); process.env.PANINI_HOME = HOME;
  const pri = process.env.FOLD_UD_CODECS ?? process.env.KHORA_PRIORS_DIR; if (pri && pri !== PRIORS) for (const [k, v] of Object.entries(process.env)) if (typeof v === "string" && v.includes(pri)) process.env[k] = v.split(pri).join(PRIORS); process.env.FOLD_UD_CODECS = PRIORS; process.env.KHORA_PRIORS_DIR = PRIORS; }
fs.mkdirSync(OUT, { recursive: true });
const imp = (f) => import(pathToFileURL(path.join(HOME, f)).href);
const FT = await imp("scripts/fitting-trees.mjs"), R = await imp("reader/reading.js"), WS = await imp("reader/adapters/text/word-sorts.js"), SP = await imp("reader/adapters/text/spans.js"), RA = await imp("reader/organs/read-atoms.js");
const base = (r) => String(r ?? "").split(":")[0], fset = (f) => (f && f !== "_" ? String(f).split("|").sort() : []);
const squeeze = (s) => { let o = ""; for (const ch of s) if (ch.trim() !== "") o += ch; return o; };   // the text without its spaces
const SUBJ = new Set(["nsubj", "csubj"]), VERBAL = new Set(["VERB", "AUX"]);
// where each word stands in the text without its spaces: [a, b). Words the trees cut out of one written word share that word's span, and so do the reader's.
function goldSpans(s) { const sq = squeeze(s.text), out = []; let at = 0, lastR = null, lastSpan = null;
  for (const w of s.words) { if (w.range) { if (w.range !== lastR) { const f = squeeze(w.range.form), i = sq.indexOf(f, at); lastR = w.range; lastSpan = i >= 0 ? [i, i + f.length] : null; if (i >= 0) at = i + f.length; } if (lastSpan) out.push({ id: w.id, a: lastSpan[0], b: lastSpan[1] }); continue; }
    const f = squeeze(w.form), i = sq.indexOf(f, at); if (i >= 0) { out.push({ id: w.id, a: i, b: i + f.length }); at = i + f.length; } }
  return out; }
function sysSpans(rows, cleaned) { const at16 = new Map(); let i16 = 0, n = 0; for (const ch of cleaned) { at16.set(i16, n); i16 += ch.length; if (ch.trim() !== "") n++; } at16.set(i16, n);   // rows carry UTF-16 offsets into the cleaned text
  const out = []; for (const r of rows) { if (r.start == null || r.end == null) continue; const a = at16.get(r.start), b = at16.get(r.end); if (a == null || b == null) continue; out.push({ id: r.id, a, b }); } return out; }
// one key for a word on both sides: its span and its place among the words sharing that span. Where one side holds k words in one span and the other side cuts the same span into k words of their own
// (the trees write "do" and "n't" apart, the reader gives both the span of "don't"), they are paired in order.
function keysOf(G, S) { const key = (list) => { const m = new Map(); let prev = null, k = 0; for (const x of list) { const sp = `${x.a}-${x.b}`; k = sp === prev ? k + 1 : 0; prev = sp; m.set(x.id, `${sp}#${k}`); } return m; }, gk = key(G), sk = key(S);
  const groups = (list) => { const g = []; for (const x of list) { const last = g.at(-1); if (last && last.a === x.a && last.b === x.b) last.ids.push(x.id); else g.push({ a: x.a, b: x.b, ids: [x.id] }); } return g.filter((x) => x.ids.length > 1); };
  const remap = (many, other, otherKeys) => { for (const g of many) { const inside = other.filter((x) => x.a >= g.a && x.b <= g.b); if (inside.length === g.ids.length && !inside.every((x) => x.a === g.a && x.b === g.b)) inside.forEach((x, i) => otherKeys.set(x.id, `${g.a}-${g.b}#${i}`)); } };
  remap(groups(S), G, gk); remap(groups(G), S, sk); return { gk, sk }; }
// the sentence with its closing mark taken off and its letters lowered. The mark is the trees' last word when the trees class it as punctuation: no list of marks is kept here.
function stripped(s, { mark, lower }) { let text = s.text, words = s.words;
  if (mark) { const last = words.at(-1); if (last && last.upos === "PUNCT" && !last.range) { const i = text.lastIndexOf(last.form); if (i >= 0 && text.slice(0, i).trim() !== "") { text = text.slice(0, i).trimEnd(); words = words.slice(0, -1); } } }
  if (lower) { const l = text.toLowerCase(); if (l !== text) { text = l; words = words.map((w) => ({ ...w, form: w.form.toLowerCase(), range: w.range })); const rs = new Map(); for (const w of words) if (w.range) { if (!rs.has(w.range)) rs.set(w.range, { ...w.range, form: w.range.form.toLowerCase() }); w.range = rs.get(w.range); } } }
  return text === s.text ? s : { ...s, text, words, changed: true }; }
// the counts: the scout's twenty-seven, then the board's own (stats.mjs names them once)
const zero = () => Object.fromEntries(FIELDS.map((f) => [f, 0]));
const run = { split: args.split, seed: SEED, strip: [...STRIP].sort(), same: SAME ? [...HALF].sort().join(",") : "off", checkout: HOME, priors: PRIORS, languages: {} }, LIST = listed();
const stems = stemsIn(PRIORS).filter((s) => !ONLY.length || ONLY.includes(s));
for (const stem of stems) { const outF = path.join(OUT, `${stem}.json`), rec = { stem, split: args.split, strip: [...STRIP].sort(), seed: SEED, status: "scored" }, t00 = Date.now(), done = (why) => { if (why) rec.status = why; fs.writeFileSync(outF, JSON.stringify(rec) + "\n"); run.languages[stem] = { status: rec.status, sentences: rec.counts?.sentences ?? 0, ms: Date.now() - t00 }; console.log(stem, rec.status, rec.counts ? `${rec.counts.sentences} sentences` : ""); };
  let p; try { p = await R.rowsOfWithPaniniRoles(stem); } catch (e) { done(`codec did not load: ${String(e.message).slice(0, 120)}`); continue; }
  if (!p?.rowsOf || p.gap) { done(`codec gap: ${String(p?.gap).slice(0, 120)}`); continue; }
  const meta = p.grammar?.model?.meta ?? {}, loc = locate(meta); rec.treebank = loc.tb ?? null; if (loc.gap) { done(loc.gap); continue; }
  rec.licence = FT.licenceOf(loc.dir); rec.rule = loc.rule;
  let part; try { part = partOf(stem, args.split, loc, { complement: !!process.env.COMPLEMENT }); } catch (e) { done(`refused: ${e.message}`); continue; }
  const pick = part.sentences; rec.file = part.file; rec.partRule = part.rule; rec.ids = sha(pick.map((s) => `${s.index}`).join("\n")); const want = LIST.get(stem)?.[args.split]; rec.listSame = want ? (want.ids === idsHash(pick) && want.sentences === pick.length ? "yes" : `NO (${pick.length} here, ${want.sentences} listed)`) : "not listed";
  const lex = R.lexiconFor(stem); rec.dictionary = lex ? "asked" : "NONE: the reader refuses this language (parse scored without the dictionary)"; const c = (rec.counts = zero()), per = (rec.per = []), h = seedOf(stem), dealt = rng(h ^ 0x5bd1e995);
  const read = async (text) => { let sorts = null; if (lex) { const from = lex.log?.length ?? 0, cut = SP.splitSentences(text).map((x) => x.text); sorts = await WS.sortsReader(p.grammar.model, cut.map(p.formsOf), { stem, lexicon: lex }); const bad = (lex.log ?? []).slice(from).find((x) => x.gap); if (bad) throw Object.assign(new Error(`dictionary unanswered: ${bad.gap}`), { dictionary: true }); if (typeof sorts !== "function") { rec.sortGap = sorts?.gap ?? "?"; sorts = null; } }
    const rows = p.rowsOf(text, sorts ? { sorts } : {}); return Array.isArray(rows) ? rows : null; };
  let stop = false;
  for (const s0 of pick) { const before = { ...c }, s = STRIP.size ? stripped(s0, { mark: STRIP.has("mark"), lower: STRIP.has("case") }) : s0; c.sentences++; let rows = null;
    try { rows = await read(s.text); } catch (e) { if (e.dictionary) { rec.status = `stopped: ${e.message}`; c.sentences--; stop = true; break; } rec.firstErr ??= String(e.message).slice(0, 160); }
    const W = s.words.filter((w) => w.upos !== "PUNCT"); c.words += W.length; c.root++; const gsub = s.words.filter((w) => SUBJ.has(w.rel)); c.subj += gsub.length; if (gsub.length) c.sentWithSubj++;
    for (const w of W) { if (VERBAL.has(w.upos)) { const pf = w.feats.find((f) => f.startsWith("Person=")); if (pf) { if (pf === "Person=3") c.p3++; else if (pf === "Person=1" || pf === "Person=2") c.p12++; } } if (w.feats.includes("Polarity=Neg")) c.neg++; }
    // the dealt control: the same word classes dealt again among the sentence's words; a head drawn among the other words and the root
    const du = shuffle(W.map((w) => w.upos), dealt); W.forEach((w, i) => { if (du[i] === w.upos) c.uposDealt++; const others = [0, ...s.words.filter((x) => x.id !== w.id).map((x) => x.id)]; if (others[Math.floor(dealt() * others.length)] === w.head) c.uasDealt++; });
    if (!rows) { c.err++; if (gsub.length) c.sentNoSysSubj++; c.firstCut++; }
    else { const cleaned = RA.cleanText(s.text).text; if (squeeze(cleaned).length !== squeeze(s.text).length) c.cleanedDiffers++;
      const { gk, sk } = keysOf(goldSpans(s), sysSpans(rows, cleaned)), byKey = new Map(rows.filter((r) => sk.has(r.id)).map((r) => [sk.get(r.id), r])), hk = (id, keys) => (id ? keys.get(id) ?? `?${id}` : "root"), gByKey = new Map(s.words.filter((w) => gk.has(w.id)).map((w) => [gk.get(w.id), w]));
      let badCut = false, badClass = false, badTie = false, badFeats = false;
      for (const w of s.words) { const r = byKey.get(gk.get(w.id)), headOK = r && hk(w.head, gk) === hk(r.head, sk), rf = r ? fset(r.feats) : [];
        if (SUBJ.has(w.rel) && headOK && SUBJ.has(base(r.deprel))) c.subjOK++;
        if (w.upos === "PUNCT") continue; if (!r) { badCut = true; continue; } c.found++; if (r.upos === w.upos) c.upos++; else badClass = true; if (rf.join("|") === w.feats.join("|")) c.feats++; else badFeats = true; if (headOK) { c.uas++; if (base(r.deprel) === w.rel) c.las++; else badTie = true; } else badTie = true;
        if (VERBAL.has(w.upos)) { const pf = w.feats.find((f) => f.startsWith("Person=")); if (pf && rf.includes(pf)) { if (pf === "Person=3") c.p3OK++; else if (pf === "Person=1" || pf === "Person=2") c.p12OK++; } }
        if (w.feats.includes("Polarity=Neg") && rf.includes("Polarity=Neg")) c.negOK++; }
      let anySub = false; for (const r of rows) { const g = gByKey.get(sk.get(r.id)); if (SUBJ.has(base(r.deprel))) { anySub = true; c.sysSubj++; if (g && SUBJ.has(g.rel) && hk(g.head, gk) === hk(r.head, sk)) c.sysSubjOK++; }
        if (r.upos !== "PUNCT" && fset(r.feats).includes("Polarity=Neg")) { c.sysNeg++; if (g && g.feats.includes("Polarity=Neg")) c.sysNegOK++; } }
      if (gsub.length && !anySub) c.sentNoSysSubj++;
      const groot = s.words.find((w) => w.head === 0), rr = groot ? byKey.get(gk.get(groot.id)) : null; if (rr && rr.head === 0) c.rootOK++;
      // the first stage that fails, for this sentence: cut, class, tie, features (the earliest only)
      if (badCut) c.firstCut++; else if (badClass) c.firstClass++; else if (badTie) c.firstTie++; else if (badFeats) c.firstFeats++; else c.clean++; }
    // the same without mark and capitals: the sentence as written beside the sentence with its closing mark off and its letters lowered
    if (SAME) { const bare = stripped(s0, { mark: HALF.has("mark"), lower: HALF.has("case") }); if (bare !== s0) { c.strip++; let A = null, B = null; try { A = s === s0 ? rows : await read(s0.text); B = s.text === bare.text ? rows : await read(bare.text); } catch (e) { if (e.dictionary) { rec.status = `stopped: ${e.message}`; stop = true; break; } }
      if (A && B) { const gone = s0.words.length - bare.words.length; let keep = A; if (gone) { const sq = squeeze(RA.cleanText(stripped(s0, { mark: true, lower: false }).text).text).length, sp = sysSpans(A, RA.cleanText(s0.text).text), inside = new Set(sp.filter((x) => x.b <= sq).map((x) => x.id)); keep = A.filter((r) => inside.has(r.id)); }
        const shape = (rows2) => { const at = new Map(rows2.map((r, i) => [r.id, i])); return rows2.map((r) => ({ u: r.upos, h: r.head === 0 ? -1 : at.get(r.head) ?? -2, d: base(r.deprel) })); }, a = shape(keep), b = shape(B);
        if (a.length === b.length) { c.sameCut++; if (a.every((x, i) => x.u === b[i].u)) { c.sameClass++; if (a.every((x, i) => x.h === b[i].h && x.d === b[i].d)) c.same++; } } } } }
    per.push(FIELDS.map((f) => c[f] - before[f])); }
  if (stop) per.length = c.sentences;
  done(); }
fs.writeFileSync(path.join(OUT, "RUN.json"), JSON.stringify(run, null, 1) + "\n");
process.exit(0);
