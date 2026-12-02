// run-r1c.mjs — PREREG-EMERGENCE-R1C.md, one pass on the TEST split. usage: UD_TREEBANKS=<dir> node hypercube/emerge/run-r1c.mjs [codes]
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { load, letters, units } from "./data.mjs";
import * as R from "./rung1.mjs";
const B = new URL("../..", import.meta.url).pathname, only = process.argv[2]?.split(",");
let seed = 20261203; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const segOf = (chars, b) => { const w = []; let from = 0; b.forEach((v, i) => { if (v) { w.push(chars.slice(from, i + 1).join("")); from = i + 1; } }); w.push(chars.slice(from).join("")); return w; };
const stemGap = (u) => { const F = Array.from(u.letters.toLowerCase()), L = Array.from(String(u.lemma ?? "").toLowerCase().replace(/[^\p{L}\p{M}]/gu, "")); if (!L.length || F.length < 3) return null; let p = 0; while (p < F.length && p < L.length && F[p] === L[p]) p++; return p >= 2 && p < F.length && F.join("") !== L.join("") ? p - 1 : null; };
const manifest = JSON.parse(readFileSync(join(B, "MANIFEST.json"), "utf8")).filter((m) => m.table === "featctx" && m.status === "released"); const out = [];
for (const m of manifest) {
  if (only && !only.includes(m.code)) continue; const t0 = Date.now(); const d = load(m.treebank);
  const strs = d.train.map((s) => letters(s.text ?? "")).filter((s) => s.length > 1), K = R.orderOf(strs), A = new Set(strs.join("")).size, trChars = strs.map((s) => Array.from(s));
  const hoU = d.test.map(units).filter((u) => u.length > 1), test = hoU.map((us) => ({ us, chars: Array.from(us.map((u) => u.letters).join("")) }));
  const real = R.train(strs, K), base = R.train(strs.map((s) => shuffle(Array.from(s)).join("")), K), ctl = R.train(strs.map((s) => shuffle(Array.from(s)).join("")), K);
  const fns = { A2: (c) => R.predictA2(real, base, K, c), control: (c) => R.predictA2(ctl, base, K, c) }, rec = { code: m.code, treebank: m.treebank, K };
  const allGaps = test.reduce((a, s) => a + Math.max(0, s.chars.length - 1), 0), trGaps = trChars.reduce((a, c) => a + Math.max(0, c.length - 1), 0);
  const goldBits = R.bitsPerLetter(d.train.map(units).filter((u) => u.length).map((us) => us.map((u) => u.letters)), test.map((s) => s.us.map((u) => u.letters)), A); rec.goldBits = +goldBits.toFixed(3);
  for (const [name, fn] of Object.entries(fns)) {
    const bs = test.map((s) => fn(s.chars)), n = bs.reduce((a, b) => a + b.filter(Boolean).length, 0), trB = trChars.map((c) => fn(c)), nTr = trB.reduce((a, b) => a + b.filter(Boolean).length, 0);
    const bits = R.bitsPerLetter(trChars.map((c, i) => segOf(c, trB[i])), test.map((s, i) => segOf(s.chars, bs[i])), A);
    const pT = nTr / Math.max(1, trGaps), pH = n / Math.max(1, allGaps), nulls = []; for (let r = 0; r < 20; r++) nulls.push(R.bitsPerLetter(trChars.map((c) => segOf(c, c.slice(0, -1).map(() => rnd() < pT))), test.map((s) => segOf(s.chars, s.chars.slice(0, -1).map(() => rnd() < pH))), A));
    let hit = 0, exp = 0, vr = 0, inside = 0, used = 0; test.forEach((s, si) => { let pos = 0; for (const u of s.us) { const nn = Array.from(u.letters).length, g = stemGap(u); if (g !== null) { used++; for (let j = 0; j < nn - 1; j++) if (bs[si][pos + j]) { inside++; if (j === g) hit++; const p = 1 / (nn - 1); exp += p; vr += p * (1 - p); } } pos += nn; } });
    const z = vr > 0 ? (hit - exp) / Math.sqrt(vr) : 0;
    rec[name] = { predicted: n, bits: +bits.toFixed(3), nullMin: +Math.min(...nulls).toFixed(3), beatsAllNull: bits < Math.min(...nulls), ratioToGold: +(bits / goldBits).toFixed(2), T3: { wordsUsed: used, insideBoundaries: inside, hits: hit, expected: +exp.toFixed(1), enrichment: exp ? +(hit / exp).toFixed(2) : null, z: +z.toFixed(2), significant: z > 1.645 } };
  }
  rec.T1clean = rec.A2.beatsAllNull && !rec.control.beatsAllNull; rec.T3clean = rec.A2.T3.significant && !rec.control.T3.significant; rec.seconds = Math.round((Date.now() - t0) / 1000); out.push(rec);
  console.error(m.code, `T1 ${rec.A2.bits}/${rec.A2.nullMin} ctl ${rec.control.bits}/${rec.control.nullMin} gold ${rec.goldBits} | T3 enrich ${rec.A2.T3.enrichment} z ${rec.A2.T3.z} ctl z ${rec.control.T3.z} (${rec.seconds}s)`);
}
const c = (f) => out.filter(f).length;
const summary = { languages: out.length, T1_realBeatsNull: c((r) => r.A2.beatsAllNull), T1_controlBeatsNull: c((r) => r.control.beatsAllNull), T1_clean: c((r) => r.T1clean), T3_significant: c((r) => r.A2.T3.significant), T3_controlSignificant: c((r) => r.control.T3.significant), T3_clean: c((r) => r.T3clean), bar: "27 of 38 (sign test p = 0.0069)" };
writeFileSync(process.env.OUT ?? join(B, "hypercube", "RESULT-EMERGENCE-R1C.json"), JSON.stringify({ prereg: "hypercube/PREREG-EMERGENCE-R1C.md", summary, languages: out }, null, 1)); console.log(JSON.stringify(summary, null, 1));
