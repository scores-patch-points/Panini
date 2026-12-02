// codec-shift-run.mjs — novel, legal text and a table, mixed unannounced, plus program code (a kind NOT held). Does the reader notice the change? EXPLORATORY.
// env: ZENODOTUS_CORPUS (a Zenodotus with texts), TABLE_TRAIN, TABLE_TEST (two different tab- or comma-separated files), CODE_FILE (program code)
import { readFileSync, readdirSync } from "node:fs"; import { join } from "node:path";
import { source, readShift } from "./codec-mix.mjs";
const C = process.env.ZENODOTUS_CORPUS;
const tok = (l) => (l.toLowerCase().replace(/\t/g, " ⇥ ").match(/\p{L}+|\p{N}+|[^\s\p{L}\p{N}]/gu) ?? []).map((t) => (/^\p{N}/u.test(t) ? "9" : t)); // regex-ok: the shape of material (letters, digits, marks), not a reading of any language
const lines = (f) => { let t = readFileSync(f, "utf8"); const a = t.indexOf("*** START"), b = t.indexOf("*** END"); if (a >= 0 && b > a) t = t.slice(t.indexOf("\n", a) + 1, b); return t.split("\n").map(tok).filter((x) => x.length); };
const book = (n) => lines(join(C, "01-literature-books/gitenberg", n)), charters = readdirSync(join(C, "06-government-legal/charters")).sort().map((d) => { try { return lines(join(C, "06-government-legal/charters", d, "en.txt")); } catch { return []; } }).filter((x) => x.length > 20);
const table = (f) => lines(f), tableTrain = table(process.env.TABLE_TRAIN), tableTest = table(process.env.TABLE_TEST);
const train = { novel: [...book("pg1400_Great-Expectations.txt"), ...book("pg829_Gulliver-s-Travels.txt")], legal: charters.filter((_, i) => i % 3 === 1).flat(), table: tableTrain.filter((_, i) => i % 2 === 0) };
const usualFrom = { novel: book("pg345_Dracula.txt").slice(500, 1500), legal: charters.filter((_, i) => i % 3 === 2).flat().slice(0, 1000), table: tableTrain.filter((_, i) => i % 2 === 1) };
const test = { novel: book("pg2554_Crime-and-Punishment.txt").slice(300), legal: charters.filter((_, i) => i % 3 === 0).flat(), table: tableTest, code: lines(process.env.CODE_FILE) };
const sources = Object.entries(train).map(([code, ls]) => { const counts = new Map(); for (const l of ls) for (const t of l) counts.set(t, (counts.get(t) ?? 0) + 1); return source(code, { counts, dict: new Set(counts.keys()) }); });
const per = (s, toks) => toks.reduce((a, t) => a - Math.log2(s.p(t) || Number.MIN_VALUE), 0) / toks.length;
const usual = sources.map((s) => Math.max(...usualFrom[s.code].map((l) => per(s, l))));
let seed = 20261204; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
const next = { novel: 0, legal: 0, table: 0, code: 0 }, flat = [], blocks = []; let last = null;
for (let c = 0; c < 80; c++) { const kinds = Object.keys(test).filter((k) => k !== last), K = kinds[Math.floor(rnd() * kinds.length)], n = 8 + Math.floor(rnd() * 25), got = []; for (let i = 0; i < n; i++) { const l = test[K][next[K]++ % test[K].length]; if (l) got.push(l); } blocks.push({ kind: K, start: flat.length, n: got.length }); for (const l of got) flat.push({ l, kind: K }); last = K; }
const out = readShift(flat.map((x) => x.l), sources, usual), result = { lines: flat.length, stretches: blocks.length, material: { train: Object.fromEntries(Object.entries(train).map(([k, v]) => [k, v.length])), test: Object.fromEntries(Object.entries(test).map(([k, v]) => [k, v.length])) } };
for (const K of Object.keys(test)) { const ix = flat.map((x, i) => i).filter((i) => flat[i].kind === K), bl = blocks.filter((b) => b.kind === K); const lag = bl.map((b) => { for (let i = b.start; i < b.start + b.n; i++) if (K === "code" ? out[i].gap : out[i].kind === K) return i - b.start; return null; }), hit = lag.filter((x) => x !== null).sort((a, b) => a - b);
  result[K] = { lines: ix.length, [K === "code" ? "flaggedUnexplained_pct" : "namedRight_pct"]: +(100 * ix.filter((i) => (K === "code" ? !!out[i].gap : out[i].kind === K)).length / ix.length).toFixed(1), calledUnexplained_pct: +(100 * ix.filter((i) => out[i].gap).length / ix.length).toFixed(1), stretchesNoticed: `${hit.length} of ${bl.length}`, medianLinesLate: hit[Math.floor(hit.length / 2)] ?? null }; }
console.log(JSON.stringify(result, null, 1));
