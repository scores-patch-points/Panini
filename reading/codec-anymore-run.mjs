// codec-anymore-run.mjs — a stream of Spanish and English sentences with Finnish ones (a language NOT held) dropped in. Does the reader notice? EXPLORATORY.
import { readFileSync, readdirSync } from "node:fs"; import { join } from "node:path"; import { gunzipSync } from "node:zlib"; import { pathToFileURL } from "node:url";
import { source, readNotAnymore } from "./codec-mix.mjs";
const Z = process.env.ZENODOTUS, TB = process.env.UD_TREEBANKS, { tokensWithOffsets } = await import(pathToFileURL(join(Z, "native/the-fold/codec-regions.mjs")).href);
const words = (t) => tokensWithOffsets(t).map((x) => x.form).filter((f) => /\p{L}/u.test(f)); // regex-ok: has a letter
const texts = (tb, split) => { const f = readdirSync(join(TB, tb)).find((x) => x.endsWith(`-${split}.conllu`)); return readFileSync(join(TB, tb, f), "utf8").split("\n").filter((l) => l.startsWith("# text = ")).map((l) => words(l.slice(9))).filter((s) => s.length); };
const sources = [["spa", "UD_Spanish-AnCora"], ["eng", "UD_English-EWT"]].map(([code, tb]) => { const counts = new Map(); for (const s of texts(tb, "train")) for (const w of s) { const k = w.toLowerCase(); counts.set(k, (counts.get(k) ?? 0) + 1); } return source(code, { counts, dict: new Set(Object.keys(JSON.parse(gunzipSync(readFileSync(join(process.env.WORDLISTS, `apertium-${code}-pos.json.gz`)))).forms)) }); });
let seed = 20261203; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
const pool = { spa: texts("UD_Spanish-PUD", "test"), eng: texts("UD_English-PUD", "test"), fin: texts("UD_Finnish-PUD", "test") }, next = { spa: 0, eng: 0, fin: 0 }, flat = [], blocks = [];
for (let c = 0; c < 150; c++) { const L = rnd() < 0.25 ? "fin" : rnd() < 0.5 ? "spa" : "eng"; const k = 1 + Math.floor(rnd() * 2), start = flat.length; for (let i = 0; i < k; i++) for (const w of pool[L][next[L]++]) flat.push({ w, lang: L }); blocks.push({ lang: L, start, end: flat.length }); }
const { reads } = readNotAnymore(flat.map((x) => x.w), sources), share = (L, f) => { const ix = flat.map((x, i) => i).filter((i) => flat[i].lang === L); return +(100 * ix.filter((i) => f(reads[i], i)).length / ix.length).toFixed(1); };
const fin = blocks.filter((b, i) => b.lang === "fin" && blocks[i - 1]?.lang !== "fin"), lag = fin.map((b) => { for (let i = b.start; i < b.end; i++) if (reads[i].gap) return i - b.start; return null; }), noticed = lag.filter((x) => x !== null).sort((a, b) => a - b);
console.log(JSON.stringify({ words: flat.length, finnishStretches: fin.length, noticed: noticed.length, medianWordsBeforeNoticing: noticed[Math.floor(noticed.length / 2)],
  finnishWordsFlaggedUnexplained_pct: share("fin", (r) => !!r.gap), spanishWordsFalselyFlagged_pct: share("spa", (r) => !!r.gap), englishWordsFalselyFlagged_pct: share("eng", (r) => !!r.gap),
  spanishRight_pct: share("spa", (r) => r.top === "spa"), englishRight_pct: share("eng", (r) => r.top === "eng") }, null, 1));
const d = readNotAnymore(words("María compró una casa azul en el centro. Hän sanoi ettei hän voi tulla huomenna. Then she called her brother."), sources);
console.log(d.reads.map((r) => `${r.word}:${r.gap ? "??" : r.top}${r.startle ? "!" : ""}`).join("  "));
