// build-language-vouch.mjs <stem> <seed> <english sources...> -- <other sources...>: counts the floor of dictionary coverage above which a passage is vouched as <stem>.
// A source is a .conllu file (its "# text" lines) or a folder of .txt files. From each side, seeded passages of k words (k = 10, 20, 30, 50) are drawn; the share of each passage's words the
// dictionary holds is counted. The passage size kept is the smallest at which no more than one passage in a hundred falls on the wrong side of the midpoint between the two sides' near ends
// (the 1st percentile of the language's own passages and the 99th of the others'). Needs the dictionary door. Writes tables/language-vouch.json.
import fs from "node:fs"; import path from "node:path";
import { lexiconFor } from "../reader/reading.js";
const a = process.argv.slice(2), [stem, seed] = a, cut = a.indexOf("--"), own = a.slice(2, cut), other = a.slice(cut + 1);
let x = Number(seed) >>> 0; const rnd = () => (x = (Math.imul(x, 1664525) + 1013904223) >>> 0) / 4294967296;
const walk = (d) => fs.statSync(d).isDirectory() ? fs.readdirSync(d).sort().flatMap((f) => walk(path.join(d, f))) : [d];
const wordsIn = (src) => { let files = walk(src); if (files.length > 40) { const p = []; while (p.length < 40) { const f = files[Math.floor(rnd() * files.length)]; if (!p.includes(f)) p.push(f); } files = p; }
  return files.map((f) => { const t = fs.readFileSync(f, "utf8"); return (f.endsWith(".conllu") ? t.split("\n").filter((l) => l.startsWith("# text = ")).map((l) => l.slice(9)).join("\n") : t.split("\n").slice(60).join("\n")).match(/[\p{L}][\p{L}\p{M}'’]*/gu) ?? []; }).filter((w) => w.length > 400); };
const lex = lexiconFor(stem), casings = (w) => { const l = w.toLowerCase(); return [...new Set([w, l, l.slice(0, 1).toUpperCase() + l.slice(1)])]; };
const draw = async (srcs, k, n) => { const out = []; for (const s of srcs) { const pools = wordsIn(s); for (let i = 0; i < n && pools.length; i++) { const p = pools[Math.floor(rnd() * pools.length)], at = Math.floor(rnd() * (p.length - k)), ws = p.slice(at, at + k); await lex.want([...new Set(ws.flatMap(casings))]); out.push(ws.filter((w) => casings(w).some((c) => (lex.get(c) ?? []).length)).length / k); } } return out.sort((p, q) => p - q); };
const sizes = {}; let kept = null;
for (const k of [10, 20, 30, 50]) { const A = await draw(own, k, 300), B = await draw(other, k, 300), lo = A[Math.floor(A.length * 0.01)], hi = B[Math.floor(B.length * 0.99)], floor = (lo + hi) / 2, wrong = (A.filter((v) => v < floor).length + B.filter((v) => v >= floor).length) / (A.length + B.length);
  sizes[k] = { own: A.length, others: B.length, ownFirstPercentile: +lo.toFixed(3), othersNinetyNinth: +hi.toFixed(3), floor: +floor.toFixed(3), wrong: +wrong.toFixed(4) }; if (!kept && wrong <= 0.01) kept = k; }
const file = new URL("../tables/language-vouch.json", import.meta.url), T = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : { schema: "LanguageVouch@1", note: "the share of a passage's words a language's dictionary must hold for the passage to be vouched as that language; counted with a seed by scripts/build-language-vouch.mjs, never typed", languages: {} };
T.languages[stem] = { floor: sizes[kept ?? 50].floor, minWords: kept ?? 50, seed: Number(seed), counted: sizes, from: { own: own.map((s) => path.basename(s)), others: other.map((s) => path.basename(s)) }, ...(kept ? {} : { gap: "no passage size separates the two sides to one in a hundred" }) };
fs.writeFileSync(file, JSON.stringify(T, null, 1) + "\n"); console.log(JSON.stringify(T.languages[stem], null, 1));
