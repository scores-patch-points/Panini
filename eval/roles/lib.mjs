// eval/roles/lib.mjs: what the role board is made of (MARKS.md says what is measured). Trees are read here as CoNLL-U; a word of a tree is found again in the reader's own rows by its place in the
// sentence's text, never by its form alone. Nothing here decides anything about a language: relations, features and role marks are read as the files give them.
import fs from "node:fs"; import path from "node:path"; import crypto from "node:crypto"; import { fileURLToPath, pathToFileURL } from "node:url";
export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
export const MAPS = JSON.parse(fs.readFileSync(path.join(ROOT, "eval/roles/maps.json"), "utf8"));
export const NINE = new Set(MAPS.nine), SEED = "20261225", RESAMPLES = 1000;   // RESAMPLES: a declared, typed count
export const baseOf = (d) => { const s = String(d ?? ""), i = s.indexOf(":"); return i < 0 ? s : s.slice(0, i); };
export const isPass = (d) => String(d ?? "").endsWith(":pass");
export const attr = (feats, key) => { if (!feats || feats === "_") return null; for (const p of String(feats).split("|")) { const i = p.indexOf("="); if (i > 0 && p.slice(0, i) === key) return p.slice(i + 1); } return null; };
export const sha = (x) => crypto.createHash("sha256").update(x).digest("hex");

/** a seeded stream of numbers in [0, 1): the same seed gives the same stream */
export function rng(seed) { let a = crypto.createHash("sha256").update(String(seed)).digest().readUInt32LE(0); return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const shuffle = (a, rnd) => { const x = [...a]; for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; } return x; };

/** CoNLL-U text -> sentences. Each word carries where it stands in the sentence's text (start, end; the span of its written token when it is part of one written as several words). */
export function readConllu(text) {
  const out = [];
  for (const block of String(text).split("\n\n")) {
    const lines = block.split("\n").filter(Boolean); if (!lines.length) continue;
    const meta = (k) => { const l = lines.find((x) => x.startsWith(`# ${k} = `)); return l ? l.slice(k.length + 5) : null; };
    const s = { id: meta("sent_id"), text: meta("text"), rows: [] }; let at = 0, range = null;
    for (const l of lines) {
      if (l[0] === "#") continue; const c = l.split("\t"); if (c[0].includes(".")) continue;
      const find = (form) => { const i = s.text ? s.text.indexOf(form, at) : -1; if (i < 0) return [-1, -1]; at = i + form.length; return [i, at]; };
      if (c[0].includes("-")) { const [a, b] = c[0].split("-").map(Number), [st, en] = find(c[1]); range = { a, b, st, en }; continue; }
      const id = +c[0], row = { id, form: c[1], lemma: c[2], upos: c[3], feats: c[5], head: +c[6], deprel: c[7], misc: c[9] ?? "_", extra: c.slice(10) };
      if (range && id >= range.a && id <= range.b) { row.start = range.st; row.end = range.en; row.inRange = true; row.rangeIndex = id - range.a; row.rangeSize = range.b - range.a + 1; }
      else { [row.start, row.end] = find(c[1]); }
      s.rows.push(row);
    }
    if (s.rows.length) out.push(s);
  }
  return out;
}
export const kidsOf = (rows) => { const m = new Map(); for (const r of rows) { if (!m.has(r.head)) m.set(r.head, []); m.get(r.head).push(r); } return (id) => m.get(id) ?? []; };
/** any child the trees mark with a passive subtype */
export const treePassive = (kids, id) => kids(id).some((c) => isPass(c.deprel));

/** the human role marks of one sentence: PropBank columns (one a predicate; an argument counts when it hangs on its predicate) or AnCora's ArgTem (the predicate is the word's own head) */
export function goldOf(s) {
  const out = [], cols = Math.max(...s.rows.map((r) => r.extra.length));
  if (cols > 1) { for (let j = 1; j < cols; j++) { const p = s.rows.find((r) => r.extra[j] === "V"); if (!p) continue; for (const r of s.rows) { const v = r.extra[j]; if (v && v !== "_" && v !== "V" && r.head === p.id) out.push({ id: r.id, raw: v, want: MAPS.propbank[v] ?? null }); } } return { kind: "propbank", marks: out }; }
  for (const r of s.rows) { const m = String(r.misc).split("|").find((x) => x.startsWith("ArgTem=")); if (!m) continue; const raw = m.slice(7), [a, t] = raw.split(":"); out.push({ id: r.id, raw, want: MAPS.argtem.argument[a] ?? MAPS.argtem.argumentTheme[`${a}:${t}`] ?? MAPS.argtem.theme[t] ?? null }); }
  return { kind: "argtem", marks: out };
}

/** the reader's row for each word of the tree, by its place in the text; null when the reader has no word there */
export function align(s, readerRows) {
  const byStart = new Map(); for (const r of readerRows) { if (!byStart.has(r.start)) byStart.set(r.start, []); byStart.get(r.start).push(r); }
  const out = new Map();
  for (const g of s.rows) {
    let hit = null;
    if (g.start >= 0 && !g.inRange) { const c = byStart.get(g.start) ?? []; hit = c.find((x) => x.form === g.form) ?? (c.length === 1 && c[0].end === g.end ? c[0] : null); }
    else if (g.start >= 0) { const inside = readerRows.filter((x) => x.start >= g.start && x.end <= g.end), f = String(g.form).toLowerCase(), same = inside.filter((x) => String(x.form).toLowerCase() === f); hit = same.length === 1 ? same[0] : inside.length === g.rangeSize ? inside[g.rangeIndex] : null; }
    out.set(g.id, hit);
  }
  return out;
}

/** a labeller: the karakaRows of a checkout (this one, or another handed by its folder), with a role table handed in or left to the checkout */
export async function labeller(dir = ROOT) {
  const { karakaRows } = await import(pathToFileURL(path.join(dir, "reader/adapters/text/karaka-total.mjs")).href);
  return (rows, stem, roles, voice) => karakaRows(rows, { stem, ...(roles === undefined ? {} : { roles }), ...(voice === undefined ? {} : { voice }) });
}
/** the reader's own rows for a sentence of a language (reading.js rowsOfFor: the codec, the settling of word sorts, the labels) */
export async function readerFor(stem) { const { rowsOfFor } = await import(pathToFileURL(path.join(ROOT, "reader/reading.js")).href); const p = await rowsOfFor(stem); if (!p || p.gap || !p.rowsOf) return null; return (text) => { try { const r = p.rowsOf(text); return Array.isArray(r) ? r : []; } catch { return []; } }; }

/** where a codec's treebank lies among the folders handed in UD_TREEBANKS, and one of its files by part (dev is a fitting file; a test file is asked for only by a frozen, once-only score) */
export function codecs() { const f = path.join(process.env.KHORA_PRIORS_DIR ?? "", "ud-codecs.json"); if (!fs.existsSync(f)) throw new Error("KHORA_PRIORS_DIR must name the priors (ud-codecs.json)"); return JSON.parse(fs.readFileSync(f, "utf8")).codecs; }
export function treebankFile(treebank, part) { for (const s of String(process.env.UD_TREEBANKS ?? "").split(":").filter(Boolean)) { const d = path.join(s, treebank); if (!fs.existsSync(d)) continue; const f = fs.readdirSync(d).find((x) => x.endsWith(`-ud-${part}.conllu`)); if (f) return path.join(d, f); } return null; }

/** share with its interval, sentences resampled: items are { sent, n, right } (n = 0 or 1) */
export function interval(items, value = (x) => x.right, weight = (x) => x.n ?? 1, seed = SEED) {
  const by = new Map(); for (const x of items) { const k = x.sent; if (!by.has(k)) by.set(k, [0, 0]); const b = by.get(k); b[0] += value(x); b[1] += weight(x); }
  const S = [...by.values()], tot = S.reduce((a, b) => [a[0] + b[0], a[1] + b[1]], [0, 0]), rnd = rng(seed + ":interval"), draws = [];
  for (let i = 0; i < RESAMPLES && S.length; i++) { let a = 0, n = 0; for (let j = 0; j < S.length; j++) { const b = S[Math.floor(rnd() * S.length)]; a += b[0]; n += b[1]; } draws.push(n ? a / n : 0); }
  draws.sort((p, q) => p - q);
  return { n: tot[1], sum: tot[0], share: tot[1] ? tot[0] / tot[1] : null, lo: draws[Math.floor(0.025 * draws.length)] ?? null, hi: draws[Math.ceil(0.975 * draws.length) - 1] ?? null };
}
export const pc = (x) => (x === null || x === undefined || Number.isNaN(x) ? "-" : (100 * x).toFixed(1));

// THE ROLE TABLE BY KEY SHAPE (karaka-total.mjs step 1b names the eight keys): the ladder keeps some shapes, the control deals counts among keys of one shape
export const shapeOf = (k) => { const n = k.split("|").length; return k.startsWith("ADV|") ? "adverb-word" : k.startsWith("V|") ? (n === 5 ? "verb-relation-marker-kind" : "verb-relation-marker") : n === 1 ? "relation" : n === 2 ? "relation-marker" : n === 3 ? "relation-marker-kind" : n === 4 ? "relation-marker-voice-head" : "all-grammar"; };
export const RUNGS = Object.freeze({ "relation only": ["relation"], "relation and marker": ["relation", "relation-marker"], "every grammar mark, no word": ["relation", "relation-marker", "relation-marker-kind", "relation-marker-voice-head", "all-grammar"] });
export const cutTable = (table, shapes) => Object.fromEntries(Object.entries(table).filter(([k]) => shapes.includes(shapeOf(k))));
/** the same deal for a passive table: counts dealt among keys with the same number of parts */
export function dealVoice(table, seed) { const by = {}; for (const k of Object.keys(table).sort()) (by[k.split("|").length] ??= []).push(k); const out = {}; for (const [n, keys] of Object.entries(by)) { const dealt = shuffle(keys, rng(`${seed}:${n}`)); keys.forEach((k, i) => { out[k] = table[dealt[i]]; }); } return out; }
export function dealTable(table, seed) { const by = {}; for (const k of Object.keys(table).sort()) (by[shapeOf(k)] ??= []).push(k); const out = {}; for (const [sh, keys] of Object.entries(by)) { const dealt = shuffle(keys, rng(`${seed}:${sh}`)); keys.forEach((k, i) => { out[k] = table[dealt[i]]; }); } return out; }

/** two labels of one filler under one verb in two constructions: "same" only when both are one of the nine and equal; an unsettled participant on either side is no claim */
export const alternationVerdict = (a, b) => (a === "kāraka" || b === "kāraka" || a === "(not found)" || b === "(not found)" ? "no claim" : NINE.has(a) && a === b ? "same" : "differs");
