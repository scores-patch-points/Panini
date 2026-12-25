// lib.mjs: what every part of the self-improvement harness shares (scripts/improve/). Nothing in this folder reads a clock, names a language, types a word, or decides
// anything about language by a pattern, a capital letter or a closing mark. Languages are the stems of the codec files in the priors folder that is handed in.
//   Handed in by environment, no defaults: UD_TREEBANKS (folders of UD_* treebanks, joined by ":"), KHORA_PRIORS_DIR (the priors), HL_DOOR (the dictionary door).
//   Handed in by flag or IMPROVE_STATE: the state folder (splits, vault, boards, tries, spent, ledger, candidates). It is the caller's; nothing is written elsewhere.
// Typed lines, declared as typed (the plan's): 95%, 0.01, 1,000 draws, a quarter, ten moves, at most 300 sentences a language, seed 20261225.
import fs from "node:fs"; import path from "node:path"; import crypto from "node:crypto"; import { fileURLToPath } from "node:url";
export const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, "../..");
export const TYPED = Object.freeze({ interval: 0.95, alpha: 0.01, draws: 1000, quarter: 0.25, movesBeforeAudit: 10, cap: 300, seed: 20261225, folds: 5 });
export const sha = (b) => crypto.createHash("sha256").update(b).digest("hex");
export function args(argv = process.argv.slice(2)) { const o = { _: [] }; for (const a of argv) { if (a.startsWith("--")) { const i = a.indexOf("="); if (i < 0) o[a.slice(2)] = true; else o[a.slice(2, i)] = a.slice(i + 1); } else o._.push(a); } return o; }
export function refuse(why, code = 2) { console.error(`refused: ${why}`); process.exit(code); }
export function need(name, how) { const v = process.env[name]; if (!v) refuse(`${name} is not handed in the environment (${how}). No default is taken.`); return v; }
export function stateDir(a) { const d = a.state ?? process.env.IMPROVE_STATE; if (!d) refuse("no state folder: pass --state=<dir> or IMPROVE_STATE (the splits, the vault, the boards and the ledger live there)."); return path.resolve(d); }
// the priors arms: --priors=<label>=<dir>,<label>=<dir>; with none, the one folder KHORA_PRIORS_DIR names (and the ledger says one arm was read)
export function priorsArms(a) { const s = typeof a.priors === "string" ? a.priors : null; if (!s) return [{ label: path.basename(need("KHORA_PRIORS_DIR", "the priors folder")), dir: path.resolve(process.env.KHORA_PRIORS_DIR) }];
  return s.split(",").filter(Boolean).map((x) => { const i = x.indexOf("="); return i < 0 ? { label: path.basename(x), dir: path.resolve(x) } : { label: x.slice(0, i), dir: path.resolve(x.slice(i + 1)) }; }); }

// the reader of ONE checkout under ONE set of priors: its own environment names, pointed there (the priors folder is the codecs' folder too; the tables are the checkout's)
export function readerEnv(home, priors, env = process.env) { const T = (f) => path.join(home, "tables", f), e = { ...env, KHORA_PRIORS_DIR: priors, FOLD_UD_CODECS: priors, FOLD_FEATCTX_DIR: path.join(home, "tables"), FOLD_SUPPORT_AUX: T("support-aux.json"), FOLD_MOOD_MARKING: T("mood-marking.json"), FOLD_HELPER_MOOD: T("helper-mood.json") };
  if (e.PANINI_HOME) e.PANINI_HOME = home; delete e.PHAROS; delete e.PHAROS_MEMBERS; return e; }

// ---- seeded chance: the same generator the baseline scout used, so its held-out draw can be replayed exactly ----
export function rng(seed) { let x = seed >>> 0; return () => (x = (Math.imul(x, 1664525) + 1013904223) >>> 0) / 4294967296; }
export function shuffle(a, rnd) { const o = a.slice(); for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } return o; }
export function seedOf(seed, text) { let h = seed >>> 0; for (const ch of String(text)) h = (Math.imul(h, 31) + ch.codePointAt(0)) >>> 0; return h; }

// ---- trees: CoNLL-U read by its own layout (blank line between sentences, tabs between columns), no pattern ----
const digit = (c) => c >= "0" && c <= "9";
export const squeeze = (s) => { let o = ""; for (const ch of s) if (ch.trim() !== "") o += ch; return o; };
export const baseRel = (r) => String(r ?? "").split(":")[0];
export const fset = (f) => (f && f !== "_" ? String(f).split("|").sort() : []);
export function sentencesOf(text) { const out = []; let i = 0;
  for (const b of text.split("\n\n")) { const lines = b.split("\n").filter(Boolean), words = []; let txt = null, sid = null, range = null; if (!lines.some((l) => digit(l[0]))) continue; const index = i++;
    for (const l of lines) { if (l.startsWith("# text =")) { txt = l.slice(8).trim(); continue; } if (l.startsWith("# sent_id =")) { sid = l.slice(11).trim(); continue; } if (!digit(l[0])) continue;
      const f = l.split("\t"), id = f[0]; if (id.includes(".")) continue; if (id.includes("-")) { const [x, y] = id.split("-").map(Number); range = { a: x, b: y, form: f[1] }; continue; }
      const n = +id, inR = range && n >= range.a && n <= range.b ? range : null; words.push({ id: n, form: f[1], upos: f[3], feats: fset(f[5]), head: +f[6], rel: baseRel(f[7]), range: inR }); }
    out.push({ index, sid, text: txt, words, block: lines.join("\n"), fh: sha(words.map((w) => w.form).join("\u0001")).slice(0, 24) }); }
  return out; }

// ---- small files ----
export const readTsv = (f) => (fs.existsSync(f) ? fs.readFileSync(f, "utf8").split("\n").filter(Boolean).map((l) => l.split("\t")) : []);
export function appendTsv(f, head, row) { fs.mkdirSync(path.dirname(f), { recursive: true }); if (!fs.existsSync(f)) fs.writeFileSync(f, head.join("\t") + "\n"); fs.appendFileSync(f, row.join("\t") + "\n"); }
export const readJson = (f) => JSON.parse(fs.readFileSync(f, "utf8"));
export const sorted = (v) => (Array.isArray(v) ? v.map(sorted) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sorted(v[k])])) : v);
export const writeJson = (f, v) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(sorted(v)) + "\n"); };
export function places(state) { const s = path.resolve(state), j = (...x) => path.join(s, ...x);
  return { state: s, splits: j("bank/SPLITS.tsv"), vault: j("bank/VAULT.tsv"), lists: j("bank/lists"), tries: j("scoreboard/TRIES.tsv"), spent: j("scoreboard/SPENT.tsv"), board: (label) => j(`scoreboard/BOARD-${label}.tsv`), runs: j("scoreboard/runs"),
    ledger: j("better/LEDGER.jsonl"), candidates: j("better/candidates"), patches: j("better/patches"), stop: j("better/STOP"), halt: j("better/HALT"), verdicts: j("better/VERDICTS.tsv"), exports: j("better/exports") }; }

// ---- the ledger: one JSON line an event, keys sorted, each line carrying the hash of the line before it. No clock, no absolute path. ----
export function ledgerLines(file) { return fs.existsSync(file) ? fs.readFileSync(file, "utf8").split("\n").filter(Boolean) : []; }
export function ledgerAppend(state, kind, body) { const P = places(state), lines = ledgerLines(P.ledger), prev = lines.length ? sha(lines.at(-1)) : "0".repeat(64), line = JSON.stringify(sorted({ n: lines.length, prev, kind, ...body }));
  fs.mkdirSync(path.dirname(P.ledger), { recursive: true }); fs.appendFileSync(P.ledger, line + "\n"); relay(kind, JSON.parse(line)); return line; }
export function ledgerCheck(file) { const lines = ledgerLines(file); let prev = "0".repeat(64); for (const [i, l] of lines.entries()) { const j = JSON.parse(l); if (j.n !== i || j.prev !== prev) return { ok: false, at: i, lines: lines.length }; prev = sha(l); } return { ok: true, lines: lines.length, head: prev }; }
export const ledgerRead = (state) => ledgerLines(places(state).ledger).map((l) => JSON.parse(l));
// When the instance's log is handed (PHAROS, with the log library in PHAROS_LIB), the line is also woven there as panini.<kind>. Panini calls no other repo: the library is handed, never looked for.
// NOT RUN in the build of 2026-12-25 (that run was told to keep PHAROS unset): written from pharos-member.mjs's own calls, untested against a live log.
const waiting = [], RELAYED = ["board", "fault", "candidate", "verdict", "confirm", "audit", "halt", "rollback"];   // the kinds the plan names; start, take, stop and end stay in the ledger file
function relay(kind, body) { if (!process.env.PHAROS || !process.env.PHAROS_LIB || !RELAYED.includes(kind)) return; waiting.push((async () => { try { const P = await import(process.env.PHAROS_LIB), h = P.open(process.env.PHAROS_LOG ?? "fold", { dir: process.env.PHAROS, writer: "panini" }), k = `panini.${kind}`;
  if (!P.hasKind(h, k)) P.weave(h, { cell: "DEF·Figure", kind: "kind", addr: `kind:${k}`, body: { name: k, cell: "INS·Figure" } }); P.weaveUnchained(h, { cell: "INS·Figure", kind: k, addr: `improve:${body.n}:${body.prev.slice(0, 12)}`, body }); } catch (e) { console.error(`the shared log did not take the line (${kind}): ${String(e.message).slice(0, 160)}`); } })()); }
export const relayed = () => Promise.all(waiting);

// ---- paired resampling by sentence: 1,000 seeded draws of the difference candidate minus base of one measure (a sum of numerators over a sum of denominators) ----
export function resample(pairs, seed, draws = TYPED.draws) { // pairs: [[numBase, denBase, numCand, denCand], ...], one a sentence
  const n = pairs.length, rnd = rng(seed), out = new Float64Array(draws), rate = (a, b) => (b ? a / b : 0); let nb = 0, db = 0, nc = 0, dc = 0; for (const p of pairs) { nb += p[0]; db += p[1]; nc += p[2]; dc += p[3]; }
  for (let d = 0; d < draws; d++) { let a = 0, b = 0, c = 0, e = 0; for (let i = 0; i < n; i++) { const p = pairs[Math.floor(rnd() * n)]; a += p[0]; b += p[1]; c += p[2]; e += p[3]; } out[d] = rate(c, e) - rate(a, b); }
  const s = Array.from(out).sort((x, y) => x - y), q = (p) => s[Math.min(draws - 1, Math.max(0, Math.floor(p * draws)))];
  return { gain: rate(nc, dc) - rate(nb, db), base: rate(nb, db), cand: rate(nc, dc), cases: db, draws: out, lowerAt: (alpha) => q(alpha), lo: q((1 - TYPED.interval) / 2), hi: q(1 - (1 - TYPED.interval) / 2 - 1 / draws) }; }

// ---- the dealt control: the same entry with its learned values dealt again by seed. Every number moves among the numbers beside it; a map or list moves among the maps or lists
// beside it that are made alike (same keys, same length), and is then dealt inside. Keys, lengths and words (the record of where the entry came from) stay, so the table still loads. ----
const make = (v) => (Array.isArray(v) ? `list of ${v.length}: ${[...new Set(v.map(make))].sort().join(" ")}` : v && typeof v === "object" ? `map: ${Object.keys(v).sort().join(" ")}` : v === null ? "null" : typeof v);
export function deal(entry, rnd) {
  const mix = (vals) => { const by = new Map(); vals.forEach((v, i) => { const m = make(v); if (m === "string" || m === "boolean" || m === "null") return; (by.get(m) ?? by.set(m, []).get(m)).push(i); });
    const out = vals.slice(); for (const ix of by.values()) { const sh = shuffle(ix.map((i) => vals[i]), rnd); ix.forEach((i, k) => (out[i] = sh[k])); } return out.map((v) => (v && typeof v === "object" ? deal(v, rnd) : v)); };
  if (Array.isArray(entry)) return mix(entry);
  if (entry && typeof entry === "object") { const keys = Object.keys(entry), vals = mix(keys.map((k) => entry[k])); return Object.fromEntries(keys.map((k, i) => [k, vals[i]])); }
  return entry; }

// ---- reading and writing one entry of a table by its declared place ("languages.{stem}") ----
export function entryAt(table, where, stem) { let v = table; for (const k of where.split(".")) { if (v == null) return undefined; v = v[k === "{stem}" ? stem : k]; } return v; }
export function setEntry(table, where, stem, value) { const ks = where.split(".").map((k) => (k === "{stem}" ? stem : k)); let v = table; for (const k of ks.slice(0, -1)) v = v[k] ??= {}; const last = ks.at(-1);
  if (value === undefined) delete v[last]; else { v[last] = value; const o = Object.fromEntries(Object.entries(v).sort(([x], [y]) => (x < y ? -1 : x > y ? 1 : 0))); for (const k of Object.keys(v)) delete v[k]; Object.assign(v, o); } return table; }
