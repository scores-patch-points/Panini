// letters.mjs: HOW LETTERS FOLLOW ONE ANOTHER IN EACH LANGUAGE (owner, 2026-12-29: text in cipher, and stray data). Evidence only: whoever asked weighs a string that is no language's words against it.
// One rule for every language, counted from that language's word prior (pos-<stem>.json) and nothing else: the chance of a letter after the three before it, each longer place trusted by how
// many kinds were met there (Witten and Bell). Across words as words drawn one after another by their counts (seeded, so the same prior gives the same table); with the spaces between them, and without.
// Letters stand without their marks (NFD, marks dropped), lower case. An alphabet is the letters the language's words use (more than 1 in 100,000) and those that a quarter of the languages written with mostly
// the same letters have: Indonesian has an x though its counts hardly show one.
// DECLARED, a bound on size and not a finding: STRAY, and the MOST languages with the most words counted, and only alphabets of at most KINDS letters (a table grows with the fourth power).
// COMMERCIAL OR NOT (../the-fold/mode.mjs): a word prior counted from a non-commercial treebank says so in its licence. In commercial mode such a language is left out altogether; otherwise what was counted
// from says so, each prior with its licence, for the entry that hands the tables over.
// ITS WORDS TOO, for whoever holds up a whole reading: each word counted, with its count; `once`, the share of all that was counted that came one time only, is how much to
// expect of words never met (Good and Turing).
//   wordsOf(languages) -> { [language]: { of, once, words: { word: count } } }
//   lettersOf({ most }) -> { tables: [{ language, spaces, letters: [..], bits: Buffer }], noncommercial: [{ what, licence }] }   bits: one byte each, eighths of a bit: the K letters alone, then K^4 by the three before (a·K³+b·K²+c·K+d)
import { priorJson, priorStamp } from "../the-fold/prior-source.mjs"; import { availableStems } from "../the-fold/langid.mjs"; import { mode, nonCommercial, isNonCommercial } from "../the-fold/mode.mjs"; import fs from "node:fs"; import path from "node:path"; import os from "node:os"; import { createHash } from "node:crypto"; import { bound } from "../kernel/cache-bound.mjs";
export const MOST = 48, KINDS = 36, DRAWN = 400000, STEP = 8; const VERSION = "letters-7", RARE = 1e-5, STRAY = 0.02;
const seeded = (s) => () => { s |= 0; s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/** the letters of a text, no marks, one space between words */
export const plain = (t) => [...String(t).normalize("NFD").toLowerCase()].filter((c) => /[\p{L} ]/u.test(c)).join("").replace(/ +/g, " ").trim(); // regex-ok: a letter of any script, and runs of spaces
/** letters by how often each is met: where there are more than a table can hold, the seldomest are left out as long as all that is left out is under STRAY of what was counted (Russian words hold every Latin letter, one in a thousand) */
const fits = (c, all) => { const l = [...c].sort((a, b) => b[1] - a[1]), rest = l.slice(KINDS - 1); return rest.length && rest.reduce((a, [, v]) => a + v, 0) < STRAY * all ? l.slice(0, KINDS - 1) : c; };
/** the letters that go together: from the commonest one on, a letter that stands at least half the time in words with those already taken. Whole words quoted from another writing bring none of theirs in (Russian counts hold Latin letters, French ones Cyrillic) */
function oneWriting(W, c) {
  const l = [...c].sort((a, b) => b[1] - a[1]).map(([x]) => x); if (!l.length) return c; const words = new Map(l.map((x) => [x, []])); for (const [w, k] of W) { const s = new Set(w); if (s.size > 1) for (const x of s) words.get(x)?.push([s, k]); }
  const main = new Set([l[0]]); for (let more = true; more;) { more = false; for (const x of l) { if (main.has(x)) continue; let all = 0, near = 0; for (const [s, k] of words.get(x)) { all += k; for (const y of s) if (main.has(y)) { near += k; break; } } if (near * 2 >= all) { main.add(x); more = true; } } } const out = c.filter(([x]) => main.has(x)), mass = (q) => q.reduce((a, [, v]) => a + v, 0); return mass(out) >= (1 - STRAY) * mass(c) ? out : c; // signs that stand for words go together by no such rule: they are left as they are
}
function counted(stem) {
  const J = priorJson(`pos-${stem}.json`), F = J?.forms, licence = J?.provenance?.license ?? null; if (!F || (isNonCommercial(licence) && !nonCommercial())) return null; const W = new Map(), c = new Map(); let n = 0, all = 0;
  for (const [f, tags] of Object.entries(F)) { const w = plain(f); if (!w || w.includes(" ")) continue; let k = 0; for (const v of Object.values(tags)) k += v; W.set(w, (W.get(w) ?? 0) + k); n += k; for (const x of w) { c.set(x, (c.get(x) ?? 0) + k); all += k; } }
  return { stem, licence, W, n, own: fits(oneWriting(W, [...c].filter(([, v]) => v / all > RARE)), all).map(([x]) => x) };
}
/** table(words, letters, spaces, rnd) -> { letters, bits } */
export function table(W, alphabet, spaces, rnd) {
  const ws = [...W.keys()], cum = []; let s = 0; for (const c of W.values()) cum.push((s += c)); const out = []; let n = 0;
  while (n < DRAWN) { const r = rnd() * s; let a = 0, b = cum.length - 1; while (a < b) { const m = (a + b) >> 1; if (cum[m] > r) b = m; else a = m + 1; } out.push(ws[a]); n += ws[a].length + 1; }
  const A = [...new Set([...(spaces ? [" "] : []), ...alphabet])].sort(), id = new Map(A.map((c, i) => [c, i])), K = A.length, x = [...out.join(spaces ? " " : "")].map((c) => id.get(c)).filter((v) => v !== undefined), C = [1, 2, 3, 4].map((k) => new Float64Array(K ** k));
  for (let i = 3; i < x.length; i++) { const [a, b, c, d] = [x[i - 3], x[i - 2], x[i - 1], x[i]]; C[0][d]++; C[1][c * K + d]++; C[2][(b * K + c) * K + d]++; C[3][((a * K + b) * K + c) * K + d]++; }
  let P = C[0].map((v) => (v + 1) / (x.length + K)); const first = P;
  for (let k = 1; k < 4; k++) { const n = K ** k, low = K ** (k - 1), p = new Float64Array(n * K); for (let h = 0; h < n; h++) { let tot = 0, T = 0; for (let d = 0; d < K; d++) { const v = C[k][h * K + d]; tot += v; if (v) T++; } const l = h % low; for (let d = 0; d < K; d++) p[h * K + d] = tot ? (C[k][h * K + d] + T * P[l * K + d]) / (tot + T) : P[l * K + d]; } P = p; }
  const bits = Buffer.alloc(K + K ** 4), put = (p) => Math.min(255, Math.round(-Math.log2(p) * STEP)); first.forEach((p, i) => { bits[i] = put(p); }); for (let i = 0; i < P.length; i++) bits[K + i] = put(P[i]); return { letters: A, bits };
}
export function lettersOf({ most = MOST, stems = availableStems() } = {}) {
  const stamp = createHash("sha256").update([VERSION, mode(), most, DRAWN, ...stems.map((s) => `${s}|${priorStamp(`pos-${s}.json`)}`)].join("\n")).digest("hex").slice(0, 24), dir = process.env.KHORA_COMPILED_DIR || path.join(os.homedir(), ".khora", "compiled"), f = path.join(dir, `letters.${stamp}.bin`);
  try { const b = fs.readFileSync(f), hl = b.readUInt32LE(0); let at = 4 + hl; const { tables, noncommercial } = JSON.parse(b.toString("utf8", 4, at)); return { noncommercial, tables: tables.map(({ size, ...m }) => ({ ...m, bits: b.subarray(at, (at += size)) })) }; } catch { /* not made yet */ }
  const all = stems.map(counted).filter(Boolean), seen = new Set(), L = all.filter((c) => c.own.length + 1 <= KINDS && c.own.length > 9).sort((a, b) => b.n - a.n || (a.stem < b.stem ? -1 : 1)).filter((c) => { const k = [...c.W].slice(0, 200).join(); return !seen.has(k) && seen.add(k); }).slice(0, most), sets = all.map((c) => new Set(c.own)), out = [];
  for (const c of L) { const near = sets.filter((s) => c.own.filter((x) => s.has(x)).length > c.own.length / 2), n = new Map(); for (const s of near) for (const x of s) n.set(x, (n.get(x) ?? 0) + 1); const alphabet = [...new Set([...c.own, ...[...n].filter(([, k]) => k * 4 >= near.length).map(([x]) => x)])]; if (alphabet.length + 1 > KINDS) { if (c.own.length + 1 > KINDS) continue; alphabet.splice(0, alphabet.length, ...c.own); }
    for (const spaces of [true, false]) out.push({ language: c.stem, spaces, ...table(c.W, alphabet, spaces, seeded([...c.stem].reduce((a, x) => (a * 31 + x.charCodeAt(0)) | 0, +spaces))) }); }
  const noncommercial = all.filter((c) => isNonCommercial(c.licence)).map((c) => ({ what: `pos-${c.stem}.json`, licence: c.licence })); // every one that was counted: a language with no table of its own still had a say in which letters its neighbours have
  try { fs.mkdirSync(dir, { recursive: true }); const h = Buffer.from(JSON.stringify({ noncommercial, tables: out.map(({ bits, ...m }) => ({ ...m, size: bits.length })) })), head = Buffer.alloc(4); head.writeUInt32LE(h.length); fs.writeFileSync(`${f}.${process.pid}`, Buffer.concat([head, h, ...out.map((m) => m.bits)])); fs.renameSync(`${f}.${process.pid}`, f); bound(fs, path, dir, /^letters\.[0-9a-f]{24}\.bin$/, 2); } /* regex-ok: file names */ catch { /* an unwritable cache costs the next start its counting */ }
  return { tables: out, noncommercial };
}
export function wordsOf(languages) {
  return Object.fromEntries([...new Set(languages)].map((l) => [l, counted(l)]).filter(([, c]) => c).map(([l, { W, n }]) => { let once = 0; const words = {}; for (const [w, c] of [...W].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))) { words[w] = c; if (c === 1) once++; } return [l, { of: n, once: once / n, words }]; }));
}
