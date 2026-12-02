// codec-mix-run.mjs — try the mix on a stream that changes language without saying so (sentences from UD PUD test files, never counted from). EXPLORATORY.
// env: ZENODOTUS, UD_TREEBANKS, WORDLISTS (apertium-<code>-pos.json.gz), PHAROS_REPO, CODEC_LOG (a log of its own)
import { readFileSync, readdirSync, existsSync } from "node:fs"; import { join } from "node:path"; import { gunzipSync } from "node:zlib"; import { pathToFileURL } from "node:url"; import { createHash } from "node:crypto";
import { source, read, readSticky, readStartle } from "./codec-mix.mjs";
const Z = process.env.ZENODOTUS, TB = process.env.UD_TREEBANKS, WL = process.env.WORDLISTS, at = (p) => import(pathToFileURL(join(Z, "native", p)).href);
const { trailWeight } = await at("kernel/stigmergy.js"), { tokensWithOffsets } = await at("the-fold/codec-regions.mjs"), weigh = (j, now) => trailWeight(j * 1000, now * 1000, { law: "power" });
const words = (t) => tokensWithOffsets(t).map((x) => x.form).filter((f) => /\p{L}/u.test(f)); // regex-ok: has a letter
const conllu = (f) => readFileSync(f, "utf8").split("\n");
const SRC = { spa: "UD_Spanish-AnCora", eng: "UD_English-EWT", por: "UD_Portuguese-CINTIL", cat: "UD_Catalan-AnCora", ita: "UD_Italian-ISDT", deu: "UD_German-GSD" };
const sources = Object.entries(SRC).map(([code, tb]) => { const counts = new Map(), f = readdirSync(join(TB, tb)).find((x) => x.endsWith("-train.conllu")); for (const l of conllu(join(TB, tb, f))) { if (!l.startsWith("# text = ")) continue; for (const w of words(l.slice(9))) { const k = w.toLowerCase(); counts.set(k, (counts.get(k) ?? 0) + 1); } }
  const dict = new Set(Object.keys(JSON.parse(gunzipSync(readFileSync(join(WL, `apertium-${code}-pos.json.gz`)))).forms)); console.error(code, "met", counts.size, "dictionary", dict.size); return source(code, { counts, dict }); });
let seed = 20261202; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
const TEST = { spa: "UD_Spanish-PUD", eng: "UD_English-PUD", por: "UD_Portuguese-PUD" };
const pool = Object.fromEntries(Object.entries(TEST).map(([c, tb]) => [c, conllu(join(TB, tb, readdirSync(join(TB, tb)).find((x) => x.endsWith("test.conllu")))).filter((l) => l.startsWith("# text = ")).map((l) => words(l.slice(9))).filter((s) => s.length)]));
const stream = []; let last = null; const next = { spa: 0, eng: 0, fra: 0, por: 0 };
for (let c = 0; c < 150; c++) { const langs = Object.keys(TEST).filter((x) => x !== last), L = langs[Math.floor(rnd() * langs.length)], k = 1 + Math.floor(rnd() * 3); for (let i = 0; i < k; i++) { const s = pool[L][next[L]++]; stream.push({ lang: L, words: s, switched: i === 0 && L !== last }); } last = L; }
const flat = stream.flatMap((s) => s.words.map((w, i) => ({ w, lang: s.lang, after: s.switched ? i : 99 })));
const score = (reads) => { const acc = (f) => { const idx = flat.map((x, i) => i).filter((i) => f(flat[i])); return +(100 * idx.filter((i) => reads[i].top === flat[i].lang).length / idx.length).toFixed(1); }; return { all: acc(() => true), firstWordAfterSwitch: acc((x) => x.after === 0), words2to5: acc((x) => x.after >= 1 && x.after <= 4), settled: acc((x) => x.after >= 5), shortWords: acc((x) => x.w.length <= 3) }; };
const alone = read(flat.map((x) => x.w), sources, { weigh, useHistory: false }), withH = read(flat.map((x) => x.w), sources, { weigh });
const declared = []; for (const s of stream) { const sc = sources.map((src) => s.words.reduce((a, w) => a + Math.log(src.p(w.toLowerCase())), 0)), top = sources[sc.indexOf(Math.max(...sc))].code; for (const _ of s.words) declared.push({ top }); }
const st = readStartle(flat.map((x) => x.w), sources), st1 = readStartle(flat.map((x) => x.w), sources, { largest: false }), sticky = readSticky(flat.map((x) => x.w), sources), gaps = withH.reads.filter((r) => r.gap).length;
const result = { words: flat.length, sentences: stream.length, languagesHeld: sources.map((s) => s.code), eachWordAlone: score(alone.reads), withRecentHistory: score(withH.reads), sticky: { ...score(sticky.reads), switchRateCounted: +sticky.switchRate.toFixed(3) }, startle_changedConclusionAndLargest: { ...score(st.reads), startles: st.startles }, startle_changedConclusionOnly: { ...score(st1.reads), startles: st1.startles }, trueSwitches: flat.filter((x) => x.after === 0).length, declaredPerSentence_looksAhead: score(declared), wordsNoSourceKnows: gaps };
console.log(JSON.stringify(result, null, 1));
const demo = "María compró una casa azul. Then she called her brother about the garden. Él dijo que no, we will paint it el viernes.";
const d = readStartle(words(demo), sources);
console.log(d.reads.map((r) => `${r.word}:${r.top}${r.share < 0.9 ? "(" + Math.round(100 * r.share) + "%)" : ""}${r.startle ? "!" : ""}${r.gap ? "?" : ""}`).join("  "));
if (process.env.CODEC_LOG && process.env.PHAROS_REPO) { const { record } = await import(pathToFileURL(join(process.env.PHAROS_REPO, "lib/gate.mjs")).href), sha = createHash("sha256").update(demo).digest("hex");
  record(process.env.PHAROS_REPO, { door: "panini:codec-mix", cell: "SIG·Figure", kind: "codec.weights", writer: "panini.reader", addr: `sha256:${sha}`, pharosDir: process.env.CODEC_LOG, chatterDir: join(process.env.CODEC_LOG, "chatter"), body: { sources: sources.map((s) => s.code), words: d.reads.length, shares: d.reads.map((r) => r.shares.map((x) => +x.toFixed(3))), gaps: d.reads.filter((r) => r.gap).length } });
  console.log("weights written to the mix's own log"); }
