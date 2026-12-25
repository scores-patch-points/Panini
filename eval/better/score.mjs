#!/usr/bin/env node
// eval/better/score.mjs: THE READING OF SELECT, counts only (the scout's baseline harness of 2026-12-25, pointed at select and keeping each sentence's counts so a judge can pair them).
// It stands in for eval/scoreboard/score.mjs (the scoreboard) where a checkout has none; scripts/better.mjs and eval/better/judge.mjs use the scoreboard's when it is there.
//   node eval/better/score.mjs --checkout=<Panini checkout to read with> --priors=<folder> --out=<folder> --stems=aaa,bbb [--seed=20261225] [--cap=300]
// Handed in, no defaults: UD_TREEBANKS (folders of UD treebanks, joined by ":"), HL_DOOR (the dictionary). The rest of the reader's environment is the caller's. PHAROS is not read.
// SELECT, per language: the treebank its codec names. A dev file: its sentences. No dev file: the sentences with index mod 10 = 8 of the train file, or of the one file there is.
//   A shuffle seeded by --seed and the language's code; the first --cap. NEVER OPENED: the test file of a treebank that has a train file; sentences with index mod 10 = 9 of a one-file treebank.
// The reading is the reader's own parse with the dictionary weighing each word's sort, as readDocument does it (rowsOfWithPaniniRoles + sortsReader), the language given, each sentence handed whole.
// Writes <out>/<stem>.json: per sentence [right, possible] for each of nine measures. No text, no clock, no machine path: the same bytes twice.
import fs from "node:fs"; import path from "node:path"; import crypto from "node:crypto"; import { pathToFileURL } from "node:url";
const arg = (k, d = null) => { const a = process.argv.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
const HOME = path.resolve(arg("checkout") ?? "."), PRIORS = arg("priors"), OUT = arg("out"), SEED = +arg("seed", "20261225"), CAP = +arg("cap", "300"), only = (arg("stems") ?? "").split(",").filter(Boolean);
if (!PRIORS || !OUT || !process.env.UD_TREEBANKS || !process.env.HL_DOOR) { console.error("refused: needs --priors=<folder> --out=<folder>, UD_TREEBANKS and HL_DOOR (handed in; no defaults)"); process.exit(2); }
delete process.env.PHAROS; delete process.env.PHAROS_MEMBERS;
Object.assign(process.env, { KHORA_PRIORS_DIR: PRIORS, FOLD_UD_CODECS: PRIORS, FOLD_FEATCTX_DIR: path.join(HOME, "tables"), FOLD_SUPPORT_AUX: path.join(HOME, "tables/support-aux.json"), FOLD_MOOD_MARKING: path.join(HOME, "tables/mood-marking.json"), FOLD_HELPER_MOOD: path.join(HOME, "tables/helper-mood.json") });
const UDS = process.env.UD_TREEBANKS.split(":").filter(Boolean); fs.mkdirSync(OUT, { recursive: true });
const imp = (f) => import(pathToFileURL(path.join(HOME, f)).href);
const FT = await imp("scripts/fitting-trees.mjs"), R = await imp("reader/reading.js"), WS = await imp("reader/adapters/text/word-sorts.js"), SP = await imp("reader/adapters/text/spans.js"), RA = await imp("reader/organs/read-atoms.js");
export const MEASURES = ["class", "feats", "attach", "attach+name", "said-of", "doing", "person-1/2", "person-3", "denial"];
const stems = [...new Set(fs.readdirSync(PRIORS).filter((x) => x.startsWith("ud-parser-") && x.endsWith(".json.gz")).map((x) => x.split("-")[2]))].sort().filter((s) => !only.length || only.includes(s));
const sha = (b) => crypto.createHash("sha256").update(b).digest("hex"), base = (r) => String(r ?? "").split(":")[0], fset = (f) => (f && f !== "_" ? String(f).split("|").sort() : []);
const squeeze = (s) => { let o = ""; for (const ch of s) if (ch.trim() !== "") o += ch; return o; };   // the text without its spaces
function sentencesOf(text) { const out = []; let i = 0;
  for (const b of text.split("\n\n")) { const lines = b.split("\n").filter(Boolean), words = []; let txt = null, range = null; if (!lines.some((l) => l[0] !== "#")) continue; const index = i++;
    for (const l of lines) { if (l.startsWith("# text =")) { txt = l.slice(8).trim(); continue; } if (l[0] === "#") continue;
      const f = l.split("\t"), id = f[0]; if (id.includes(".")) continue; if (id.includes("-")) { const [a, b2] = id.split("-").map(Number); range = { a, b: b2, form: f[1] }; continue; }
      const n = +id, inR = range && n >= range.a && n <= range.b ? range : null; words.push({ id: n, form: f[1], upos: f[3], feats: fset(f[5]), head: +f[6], rel: base(f[7]), range: inR }); }
    out.push({ index, text: txt, words }); }
  return out; }
function rng(seed) { let x = seed >>> 0; return () => (x = (Math.imul(x, 1664525) + 1013904223) >>> 0) / 4294967296; }
function shuffle(a, rnd) { const o = a.slice(); for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } return o; }
const SUBJ = new Set(["nsubj", "csubj"]), VERBAL = new Set(["VERB", "AUX"]);
// where each word stands in the text without its spaces: [a, b). Words the trees cut out of one written word share that word's span, and so do the reader's.
function goldSpans(s) { const sq = squeeze(s.text), out = []; let at = 0, lastR = null, lastSpan = null;
  for (const w of s.words) { if (w.range) { if (w.range !== lastR) { const f = squeeze(w.range.form), i = sq.indexOf(f, at); lastR = w.range; lastSpan = i >= 0 ? [i, i + f.length] : null; if (i >= 0) at = i + f.length; } if (lastSpan) out.push({ id: w.id, a: lastSpan[0], b: lastSpan[1] }); continue; }
    const f = squeeze(w.form), i = sq.indexOf(f, at); if (i >= 0) { out.push({ id: w.id, a: i, b: i + f.length }); at = i + f.length; } }
  return out; }
function sysSpans(rows, cleaned) { const at16 = new Map(); let i16 = 0, n = 0; for (const ch of cleaned) { at16.set(i16, n); i16 += ch.length; if (ch.trim() !== "") n++; } at16.set(i16, n);   // rows carry UTF-16 offsets into the cleaned text
  const out = []; for (const r of rows) { if (r.start == null || r.end == null) continue; const a = at16.get(r.start), b = at16.get(r.end); if (a == null || b == null) continue; out.push({ id: r.id, a, b }); } return out; }
// one key for a word on both sides: its span and its place among the words sharing that span (the trees write "do" and "n't" apart, the reader gives both the span of "don't": paired in order)
function keysOf(G, S) { const key = (list) => { const m = new Map(); let prev = null, k = 0; for (const x of list) { const sp = `${x.a}-${x.b}`; k = sp === prev ? k + 1 : 0; prev = sp; m.set(x.id, `${sp}#${k}`); } return m; }, gk = key(G), sk = key(S);
  const groups = (list) => { const g = []; for (const x of list) { const last = g.at(-1); if (last && last.a === x.a && last.b === x.b) last.ids.push(x.id); else g.push({ a: x.a, b: x.b, ids: [x.id] }); } return g.filter((x) => x.ids.length > 1); };
  const remap = (many, other, otherKeys) => { for (const g of many) { const inside = other.filter((x) => x.a >= g.a && x.b <= g.b); if (inside.length === g.ids.length && !inside.every((x) => x.a === g.a && x.b === g.b)) inside.forEach((x, i) => otherKeys.set(x.id, `${g.a}-${g.b}#${i}`)); } };
  remap(groups(S), G, gk); remap(groups(G), S, sk); return { gk, sk }; }
/** the select sentences of a treebank folder: { file, rule, sentences } */
function selectOf(dir) { const files = fs.readdirSync(dir).filter((x) => x.endsWith(".conllu")), pick = (s) => files.find((x) => x.endsWith(`-ud-${s}.conllu`)) ?? null, dev = pick("dev"), train = pick("train"), sole = train ? null : pick("test");
  const file = dev ?? train ?? sole; if (!file) return null; const all = sentencesOf(fs.readFileSync(path.join(dir, file), "utf8"));
  return dev ? { file, rule: "the dev file", sentences: all } : { file, rule: "index mod 10 = 8", sentences: all.filter((s) => s.index % 10 === 8) }; }
for (const stem of stems) { const outF = path.join(OUT, `${stem}.json`), rec = { stem, split: "select", seed: SEED, cap: CAP, status: "scored", measures: MEASURES }, done = (why) => { if (why) rec.status = why; fs.writeFileSync(outF, JSON.stringify(rec) + "\n"); console.log(stem, rec.status, rec.rows ? `${rec.rows.length} sentences` : ""); };
  let p; try { p = await R.rowsOfWithPaniniRoles(stem); } catch (e) { done(`codec did not load: ${String(e.message).slice(0, 120)}`); continue; }
  if (!p?.rowsOf || p.gap) { done(`codec gap: ${String(p?.gap).slice(0, 120)}`); continue; }
  const meta = p.grammar?.model?.meta ?? {}, tb = meta.treebank ?? (String(meta.seed ?? "").startsWith("UD_") ? String(meta.seed).split("#")[0] : null); rec.treebank = tb;
  if (!tb) { done("the codec names no treebank"); continue; }
  // the treebank's folder: of the stores that hold it, the one whose fitting file is the very file the codec was fitted on (by sha256), else the first
  const same = (d) => !!(meta.file && meta.sha256 && fs.existsSync(path.join(d, meta.file)) && sha(fs.readFileSync(path.join(d, meta.file))) === meta.sha256);
  const cands = UDS.map((u) => path.join(u, tb)).filter((d) => fs.existsSync(d)); if (!cands.length) { done("treebank not handed in (UD_TREEBANKS)"); continue; }
  const dir = cands.find(same) ?? cands[0], sel = selectOf(dir); if (!sel) { done("no CoNLL-U file"); continue; }
  rec.file = sel.file; rec.rule = sel.rule; rec.licence = FT.licenceOf(dir); rec.fittedFileSame = meta.file && meta.sha256 ? (same(dir) ? "yes" : "no") : "not recorded";
  const eligible = sel.sentences.filter((s) => s.text && s.words.length); let h = SEED; for (const ch of stem) h = (Math.imul(h, 31) + ch.codePointAt(0)) >>> 0;
  const pick = shuffle(eligible, rng(h)).slice(0, CAP); rec.eligible = eligible.length; rec.ids = sha(pick.map((s) => `${s.index}`).join("\n"));
  const lex = R.lexiconFor(stem); rec.dictionary = lex ? "asked" : "none: the reader refuses this language (parse read without the dictionary)"; rec.rows = []; rec.unread = 0;
  for (const s of pick) { const c = new Array(MEASURES.length * 2).fill(0), add = (m, right, possible) => { c[2 * m] += right; c[2 * m + 1] += possible; }; let rows = null;
    try { let sorts = null; if (lex) { const from = lex.log?.length ?? 0, cut = SP.splitSentences(s.text).map((x) => x.text); sorts = await WS.sortsReader(p.grammar.model, cut.map(p.formsOf), { stem, lexicon: lex }); const bad = (lex.log ?? []).slice(from).find((x) => x.gap); if (bad) throw Object.assign(new Error(`dictionary unanswered: ${bad.gap}`), { dictionary: true }); if (typeof sorts !== "function") { rec.sortGap = String(sorts?.gap ?? "?").slice(0, 160); sorts = null; } }
      rows = p.rowsOf(s.text, sorts ? { sorts } : {}); if (!Array.isArray(rows)) rows = null; } catch (e) { if (e.dictionary) { rec.status = `stopped: ${e.message}`; break; } rec.firstErr ??= String(e.message).slice(0, 160); }
    const W = s.words.filter((w) => w.upos !== "PUNCT"), gsub = s.words.filter((w) => SUBJ.has(w.rel)); for (const m of [0, 1, 2, 3]) add(m, 0, W.length); add(4, 0, gsub.length); add(5, 0, 1);
    for (const w of W) { if (VERBAL.has(w.upos)) { const pf = w.feats.find((f) => f.startsWith("Person=")); if (pf === "Person=3") add(7, 0, 1); else if (pf === "Person=1" || pf === "Person=2") add(6, 0, 1); } if (w.feats.includes("Polarity=Neg")) add(8, 0, 1); }
    if (!rows) { rec.unread++; rec.rows.push(c); continue; }
    const cleaned = RA.cleanText(s.text).text, { gk, sk } = keysOf(goldSpans(s), sysSpans(rows, cleaned)), byKey = new Map(rows.filter((r) => sk.has(r.id)).map((r) => [sk.get(r.id), r])), hk = (id, keys) => (id ? keys.get(id) ?? `?${id}` : "root");
    for (const w of s.words) { const r = byKey.get(gk.get(w.id)), headOK = r && hk(w.head, gk) === hk(r.head, sk), rf = r ? fset(r.feats) : [];
      if (SUBJ.has(w.rel) && headOK && SUBJ.has(base(r.deprel))) add(4, 1, 0);
      if (w.upos === "PUNCT" || !r) continue; if (r.upos === w.upos) add(0, 1, 0); if (rf.join("|") === w.feats.join("|")) add(1, 1, 0); if (headOK) { add(2, 1, 0); if (base(r.deprel) === w.rel) add(3, 1, 0); }
      if (VERBAL.has(w.upos)) { const pf = w.feats.find((f) => f.startsWith("Person=")); if (pf && rf.includes(pf)) { if (pf === "Person=3") add(7, 1, 0); else if (pf === "Person=1" || pf === "Person=2") add(6, 1, 0); } }
      if (w.feats.includes("Polarity=Neg") && rf.includes("Polarity=Neg")) add(8, 1, 0); }
    const groot = s.words.find((w) => w.head === 0), rr = groot ? byKey.get(gk.get(groot.id)) : null; if (rr && rr.head === 0) add(5, 1, 0);
    rec.rows.push(c); }
  rec.totals = MEASURES.map((_, m) => [rec.rows.reduce((a, c) => a + c[2 * m], 0), rec.rows.reduce((a, c) => a + c[2 * m + 1], 0)]);
  done(); }
process.exit(0);
