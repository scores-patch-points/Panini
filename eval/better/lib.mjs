// eval/better/lib.mjs: what the proposer (scripts/better.mjs) and its judge (eval/better/judge.mjs) share. No language is named here and no word is typed: a language is a code a codec file carries,
// a table is a line of MOVES.tsv, and every draw is seeded.
import fs from "node:fs"; import path from "node:path"; import crypto from "node:crypto"; import zlib from "node:zlib"; import { spawnSync } from "node:child_process";
export const arg = (k, d = null) => { const a = process.argv.find((x) => x.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : d; };
export const flag = (k) => process.argv.includes(`--${k}`);
export const sha = (b) => crypto.createHash("sha256").update(b).digest("hex");
export function rng(seed) { let x = seed >>> 0; return () => (x = (Math.imul(x, 1664525) + 1013904223) >>> 0) / 4294967296; }
export function shuffle(a, rnd) { const o = a.slice(); for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } return o; }
/** a seed made of the run's seed and what the draw is for, so that no two draws share a stream */
export const seedOf = (seed, ...parts) => { let h = seed >>> 0; for (const ch of parts.join("\t")) h = (Math.imul(h, 31) + ch.codePointAt(0)) >>> 0; return h; };
/** "published=/a,local=/b" -> [{ label, dir }] */
export const priorsOf = (s) => String(s ?? "").split(",").filter(Boolean).map((x) => { const i = x.indexOf("="); return { label: x.slice(0, i), dir: path.resolve(x.slice(i + 1)) }; });
/** the languages a priors folder holds a codec for */
export const stemsOf = (dir) => [...new Set(fs.readdirSync(dir).filter((x) => x.startsWith("ud-parser-") && x.endsWith(".json.gz")).map((x) => x.split("-")[2]))].sort();
export const codecMeta = (dir, stem) => { const f = fs.readdirSync(dir).find((x) => x.startsWith(`ud-parser-${stem}-`) && x.endsWith(".json.gz")); return f ? JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(dir, f)))).meta ?? {} : null; };
/** the folder of the treebank a codec names: of the stores that hold it, the one whose fitting file is the very file the codec was fitted on, else the first (the scorer's own rule) */
export function treebankDir(meta, stores) { const tb = meta?.treebank ?? (String(meta?.seed ?? "").startsWith("UD_") ? String(meta.seed).split("#")[0] : null); if (!tb) return null;
  const cands = stores.map((u) => path.join(u, tb)).filter((d) => fs.existsSync(d)), same = (d) => !!(meta.file && meta.sha256 && fs.existsSync(path.join(d, meta.file)) && sha(fs.readFileSync(path.join(d, meta.file))) === meta.sha256);
  return cands.find(same) ?? cands[0] ?? null; }
/** every file under a folder, as paths from it; .git, node_modules, what running a test leaves behind (__pycache__) and the loop's own scratch are not walked */
export function walk(dir, skip = (rel) => false) { const out = []; const go = (rel) => { for (const e of fs.readdirSync(path.join(dir, rel), { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) { const r = rel ? `${rel}/${e.name}` : e.name; if (e.name === ".git" || e.name === "node_modules" || e.name === "__pycache__" || r === "eval/better/work" || skip(r)) continue; if (e.isDirectory()) go(r); else if (e.isFile()) out.push(r); } }; go(""); return out; }
/** the files that are not the same bytes in two folders */
export function differing(a, b, skip) { const fa = walk(a, skip), fb = new Set(walk(b, skip)), out = fa.filter((f) => !fb.has(f)), sa = new Set(fa); for (const f of fb) if (!sa.has(f)) out.push(f);
  for (const f of fa) if (fb.has(f)) { const x = path.join(a, f), y = path.join(b, f); if (fs.statSync(x).size !== fs.statSync(y).size || !fs.readFileSync(x).equals(fs.readFileSync(y))) out.push(f); } return out.sort(); }
/** which of a file name's parts are language codes held ("ud-parser-eng-ewt.json.gz" names eng) */
const partsOf = (f) => path.basename(f).split("-").flatMap((x) => x.split(".")).flatMap((x) => x.split("_"));
/** must `stem` be read again under a second priors folder? yes when a file that differs is that language's, or is no one language's */
export const readsApart = (diff, stem, stems) => diff.some((f) => { const named = partsOf(f).filter((p) => stems.has(p)); return !named.length || named.includes(stem); });

// THE MENU (eval/better/MOVES.tsv): one line per table
export function readMoves(file) { const lines = fs.readFileSync(file, "utf8").split("\n").filter((l) => l && !l.startsWith("#")).map((l) => l.split("\t")), head = lines.shift();
  return lines.map((c) => Object.fromEntries(head.map((h, i) => [h, c[i] ?? "-"]))).map((m) => ({ table: m.table, where: m.where, feeds: m.feeds.split(","), target: m.target, breaks: m.breaks === "-" ? null : m.breaks, fill: m.fill === "-" ? null : m.fill })); }
const FORMS = [(j) => JSON.stringify(j) + "\n", (j) => JSON.stringify(j, null, 1) + "\n", (j) => JSON.stringify(j, null, 2) + "\n", (j) => JSON.stringify(j)];
function openTable(checkout, t) { const f = path.join(checkout, t.table); if (!fs.existsSync(f)) return { f, j: null, form: null }; const raw = fs.readFileSync(f, "utf8"), j = JSON.parse(raw); return { f, j, form: FORMS.find((w) => w(j) === raw) ?? null }; }
/** the languages a table holds an entry for; a table that is one file for one language says which in its own header */
export function languagesOf(checkout, t) { const T = openTable(checkout, t); if (!T.j) return []; return t.where === "languages" ? Object.keys(T.j.languages ?? {}) : typeof T.j.language === "string" ? [T.j.language] : []; }
export function entryOf(checkout, t, stem) { const T = openTable(checkout, t); if (!T.j) return null; return t.where === "languages" ? T.j.languages?.[stem] ?? null : T.j.language === stem ? T.j : null; }
/** setEntry(checkout, table line, language, entry | null): null takes the entry away. Every other byte of the table stays: a table whose bytes are not reproduced by writing it again is refused */
export function setEntry(checkout, t, stem, entry) { const T = openTable(checkout, t);
  if (t.where !== "languages") { if (entry === null) fs.rmSync(T.f); else fs.writeFileSync(T.f, JSON.stringify(entry) + "\n"); return; }
  if (!T.j || !T.form) throw new Error(`${t.table}: its bytes are not reproduced by writing it again: no move`);
  if (entry === null) delete T.j.languages[stem]; else if (stem in T.j.languages) T.j.languages[stem] = entry; else { const keys = Object.keys(T.j.languages), sorted = keys.every((k, i) => !i || keys[i - 1] < k); T.j.languages[stem] = entry; if (sorted) T.j.languages = Object.fromEntries(Object.entries(T.j.languages).sort()); }
  fs.writeFileSync(T.f, T.form(T.j)); }
// DEALING AN ENTRY (the dealt control, and the plant): at every level the values are dealt again among sibling keys of the same shape (numbers among numbers; objects with the same keys among themselves;
// lists of the same length among themselves). Strings stay. The entry keeps its shape and its numbers and loses which number belongs where.
const shape = (v) => (v === null ? "null" : Array.isArray(v) ? `a${v.length}` : typeof v === "object" ? `o:${Object.keys(v).sort().join(",")}` : typeof v);
export function deal(node, rnd) { if (node === null || typeof node !== "object") return node; const keys = Object.keys(node), groups = new Map(), out = Array.isArray(node) ? [...node] : { ...node };
  for (const k of keys) { const s = shape(node[k]); if (s === "string" || s === "boolean" || s === "null") continue; (groups.get(s) ?? groups.set(s, []).get(s)).push(k); }
  for (const ks of groups.values()) if (ks.length > 1) { const vals = shuffle(ks.map((k) => node[k]), rnd); ks.forEach((k, i) => (out[k] = vals[i])); }
  for (const k of keys) out[k] = deal(out[k], rnd); return out; }

// RESAMPLING (sentences paired): the sum of the differences over a seeded draw of the sentences with return, `draws` times, sorted
export function resampled(d, draws, rnd) { const n = d.length, out = new Float64Array(draws); if (!d.some((v) => v)) return out; for (let k = 0; k < draws; k++) { let s = 0; for (let i = 0; i < n; i++) s += d[Math.floor(rnd() * n)]; out[k] = s; } return out.sort(); }
/** gain(d, level, seed) -> { point, lower, draws }: the lower bound of the summed difference at `level` (one side). Draws: 1,000, or as many as put ten draws below the level */
export function gain(d, level, seed) { const draws = Math.max(1000, Math.ceil(10 / level)), s = resampled(d, draws, rng(seed)); return { point: d.reduce((a, b) => a + b, 0), lower: s[Math.floor(level * draws)], draws }; }
/** shownWorse(d, seed): the whole 95% interval of the summed difference is below zero (1,000 draws) */
export function shownWorse(d, seed) { const s = resampled(d, 1000, rng(seed)); return s[Math.floor(0.975 * 1000)] < 0; }

/** the reader's environment pointed at a checkout and a priors folder; PHAROS is taken out (nothing here writes on a log) */
export function readerEnv(checkout, priors) { const e = { ...process.env, KHORA_PRIORS_DIR: priors, FOLD_UD_CODECS: priors, FOLD_FEATCTX_DIR: path.join(checkout, "tables"), FOLD_SUPPORT_AUX: path.join(checkout, "tables/support-aux.json"), FOLD_MOOD_MARKING: path.join(checkout, "tables/mood-marking.json"), FOLD_HELPER_MOOD: path.join(checkout, "tables/helper-mood.json") }; delete e.PHAROS; delete e.PHAROS_MEMBERS; return e; }
export function node(args, { cwd, env = process.env, quiet = true } = {}) { const r = spawnSync(process.execPath, args, { cwd, env, encoding: "utf8", maxBuffer: 1 << 28 }); if (!quiet && r.stderr) process.stderr.write(r.stderr); return r; }
export function git(cwd, args, env = process.env) { const r = spawnSync("git", args, { cwd, env, encoding: "utf8", maxBuffer: 1 << 28 }); if (r.status !== 0) throw new Error(`git ${args.join(" ")}: ${String(r.stderr).trim().slice(0, 300)}`); return r.stdout; }
