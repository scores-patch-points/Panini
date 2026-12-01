// run.mjs — PREREG-EMERGENCE.md rungs 1 and 2, one pass. usage: UD_TREEBANKS=<dir> node hypercube/emerge/run.mjs [codes,comma]   (writes hypercube/RESULT-EMERGENCE-R1R2.json unless OUT is set)
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { load, letters, units } from "./data.mjs";
import { train, orderOf, predictA, predictB, goldGaps, f1 } from "./rung1.mjs";
import { topTypes, vectors, agglomerate, cut, vMeasure } from "./rung2.mjs";
const B = new URL("../..", import.meta.url).pathname, only = process.argv[2]?.split(",");
let seed = 20261201; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pct = (xs, q) => { const s = xs.slice().sort((a, b) => a - b); return s[Math.floor(q * (s.length - 1))]; };
const manifest = JSON.parse(readFileSync(join(B, "MANIFEST.json"), "utf8")).filter((m) => m.table === "featctx" && m.status === "released");
const PERM = 1000, out = [];
for (const m of manifest) {
  if (only && !only.includes(m.code)) continue; const t0 = Date.now(); const d = load(m.treebank); const rec = { code: m.code, treebank: m.treebank, trainFile: d.trainFile, testFile: d.testFile };
  // ---- rung 1
  const trainStrings = d.train.map((s) => letters(s.text ?? s.toks.map((x) => x.form).join(""))).filter((s) => s.length > 1); const K = orderOf(trainStrings); rec.K = K; rec.trainLetters = trainStrings.reduce((a, s) => a + Array.from(s).length, 0);
  const test = d.test.map(units).filter((us) => us.length > 1).map((us) => ({ chars: Array.from(us.map((u) => u.letters).join("")), gold: new Set(goldGaps(us)) }));
  const gaps = test.reduce((a, s) => a + Math.max(0, s.chars.length - 1), 0); rec.testSentences = test.length; rec.testGaps = gaps;
  const flags = []; for (const s of test) for (let i = 0; i < s.chars.length - 1; i++) flags.push(s.gold.has(i) ? 1 : 0); const goldN = flags.reduce((a, b) => a + b, 0);
  const evalSet = (tab, fn) => { const pr = test.map((s) => { const b = fn(tab, K, s.chars); const set = new Set(); b.forEach((v, i) => { if (v) set.add(i); }); return set; }); return { f1: f1(pr, test.map((s) => s.gold)), n: pr.reduce((a, s) => a + s.size, 0) }; };
  const nullF = (n) => { const out_ = []; const idx = Array.from({ length: flags.length }, (_, i) => i); for (let r = 0; r < PERM; r++) { let tp = 0; for (let i = 0; i < n; i++) { const j = i + Math.floor(rnd() * (idx.length - i)); [idx[i], idx[j]] = [idx[j], idx[i]]; tp += flags[idx[i]]; } const pr = n ? tp / n : 0, rc = goldN ? tp / goldN : 0; out_.push(pr + rc ? (2 * pr * rc) / (pr + rc) : 0); } return out_; };
  const tab = train(trainStrings, K), shuf = train(trainStrings.map((s) => shuffle(Array.from(s)).join("")), K);
  for (const [name, fn] of [["A", predictA], ["B", predictB]]) { const real = evalSet(tab, fn), ctl = evalSet(shuf, fn), nl = nullF(real.n), nlc = ctl.n === real.n ? nl : nullF(ctl.n); rec[name] = { f1: +real.f1.toFixed(4), predicted: real.n, null95: +pct(nl, 0.95).toFixed(4), nullMedian: +pct(nl, 0.5).toFixed(4), beatsNull: real.f1 > pct(nl, 0.95), shuffled: { f1: +ctl.f1.toFixed(4), null95: +pct(nlc, 0.95).toFixed(4), beatsNull: ctl.f1 > pct(nlc, 0.95) } }; }
  rec.BbeatsA = rec.B.f1 > rec.A.f1; rec.gold = goldN;
  // ---- rung 2
  const lower = (s) => units(s).map((u) => u.form.toLowerCase()); const trainWords = d.train.map(lower).filter((s) => s.length); const { top, M, T } = topTypes(trainWords); rec.M = M; rec.T = T;
  const cluster = (sents) => { const v = vectors(sents, top); return agglomerate(v); };
  const gold = new Map(); const pairsOf = (cls, k) => { const ids = cut(cls, M, k), of = new Map(top.map((w, i) => [w, ids[i]])); const pairs = []; for (const s of d.test) for (const u of units(s)) { const c = of.get(u.form.toLowerCase()); if (c !== undefined) pairs.push([u.upos, c, 1]); } return { pairs, of }; };
  const merges = cluster(trainWords); const upos = new Set(); let tokens = 0, covered = 0; const topSet = new Set(top); for (const s of d.test) for (const u of units(s)) { tokens++; if (topSet.has(u.form.toLowerCase())) { covered++; upos.add(u.upos); } }
  const k0 = Math.max(2, upos.size); rec.coverage = +(covered / Math.max(1, tokens)).toFixed(4); rec.oracleK = k0;
  const { pairs, of } = pairsOf(merges, k0); const v0 = vMeasure(pairs);
  const goldOf = pairs.map((p) => p[0]); const nullV = []; for (let r = 0; r < PERM; r++) { const lab = shuffle(top.map((w) => of.get(w))); const m2 = new Map(top.map((w, i) => [w, lab[i]])); const pp = []; let q = 0; for (const s of d.test) for (const u of units(s)) { const c = m2.get(u.form.toLowerCase()); if (c !== undefined) pp.push([goldOf[q++], c, 1]); } nullV.push(vMeasure(pp)); }
  const freq = top.map((_, i) => Math.floor((i * k0) / top.length)); const fm = new Map(top.map((w, i) => [w, freq[i]])); const fp = []; for (const s of d.test) for (const u of units(s)) { const c = fm.get(u.form.toLowerCase()); if (c !== undefined) fp.push([u.upos, c, 1]); }
  const shufMerges = cluster(trainWords.map((s) => shuffle(s.slice()))); const { pairs: sp } = pairsOf(shufMerges, k0);
  rec.R2 = { v: +v0.toFixed(4), null95: +pct(nullV, 0.95).toFixed(4), frequencyBaseline: +vMeasure(fp).toFixed(4), shuffledWordOrder: +vMeasure(sp).toFixed(4), beatsNull: v0 > pct(nullV, 0.95), beatsFrequency: v0 > vMeasure(fp), shuffledBeatsNull: vMeasure(sp) > pct(nullV, 0.95), curve: [2, 4, 8, 16, 32].filter((k) => k <= 4 * k0).map((k) => [k, +vMeasure(pairsOf(merges, k).pairs).toFixed(4)]) };
  rec.seconds = Math.round((Date.now() - t0) / 1000); out.push(rec);
  console.error(m.code, `K=${K} A ${rec.A.f1}/${rec.A.null95} B ${rec.B.f1}/${rec.B.null95} | R2 v ${rec.R2.v} null95 ${rec.R2.null95} freq ${rec.R2.frequencyBaseline} (${rec.seconds}s)`);
}
const n = out.length, c = (f) => out.filter(f).length;
const summary = { languages: n, R1_A_beatsNull: c((r) => r.A.beatsNull), R1_A_shuffledBeatsNull: c((r) => r.A.shuffled.beatsNull), R1_B_beatsNull: c((r) => r.B.beatsNull), R1_B_shuffledBeatsNull: c((r) => r.B.shuffled.beatsNull), R1_B_beatsA: c((r) => r.BbeatsA), R2_beatsNull: c((r) => r.R2.beatsNull), R2_beatsFrequency: c((r) => r.R2.beatsFrequency), R2_both: c((r) => r.R2.beatsNull && r.R2.beatsFrequency), R2_shuffledBeatsNull: c((r) => r.R2.shuffledBeatsNull), bar: "27 of 38 (sign test p = 0.0069, corrected for six tests)" };
writeFileSync(process.env.OUT ?? join(B, "hypercube", "RESULT-EMERGENCE-R1R2.json"), JSON.stringify({ prereg: "hypercube/PREREG-EMERGENCE.md (amended b191a2f)", summary, languages: out }, null, 1));
console.log(JSON.stringify(summary, null, 1));
