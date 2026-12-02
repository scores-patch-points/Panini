// run-r1d.mjs — PREREG-EMERGENCE-R1D.md, one pass on the last 10% of each train file. usage: UD_TREEBANKS=<dir> node hypercube/emerge/run-r1d.mjs [codes]
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { load, letters, units } from "./data.mjs";
import * as R from "./rung1.mjs";
const B = new URL("../..", import.meta.url).pathname, only = process.argv[2]?.split(",");
let seed = 20261204; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const segOf = (chars, b) => { const w = []; let from = 0; b.forEach((v, i) => { if (v) { w.push(chars.slice(from, i + 1).join("")); from = i + 1; } }); w.push(chars.slice(from).join("")); return w; };
const stemGap = (u) => { const F = Array.from(u.letters.toLowerCase()), L = Array.from(String(u.lemma ?? "").toLowerCase().replace(/[^\p{L}\p{M}]/gu, "")); if (!L.length || F.length < 3) return null; let p = 0; while (p < F.length && p < L.length && F[p] === L[p]) p++; return p >= 2 && p < F.length && F.join("") !== L.join("") ? p - 1 : null; };
const fnv = (s, salt) => { let h = 2166136261 ^ salt; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h >>> 0; };
const manifest = JSON.parse(readFileSync(join(B, "MANIFEST.json"), "utf8")).filter((m) => m.table === "featctx" && m.status === "released"); const out = [];
const signBar = (n) => { const C = (a, b) => { let r = 1; for (let i = 0; i < b; i++) r = (r * (a - i)) / (i + 1); return r; }; for (let k = 0; k <= n; k++) { let p = 0; for (let i = k; i <= n; i++) p += C(n, i); if (p / 2 ** n <= 0.05 / 6) return k; } return n + 1; };
for (const m of manifest) {
  if (only && !only.includes(m.code)) continue; const t0 = Date.now(); const d = load(m.treebank); const cutAt = Math.floor(d.train.length * 0.9), tr = d.train.slice(0, cutAt), ho = d.train.slice(cutAt);
  const strs = tr.map((s) => letters(s.text ?? "")).filter((s) => s.length > 1), K = R.orderOf(strs), A = new Set(strs.join("")).size, trChars = strs.map((s) => Array.from(s));
  const test = ho.map(units).filter((u) => u.length > 1).map((us) => ({ us, chars: Array.from(us.map((u) => u.letters).join("")) }));
  const real = R.train(strs, K), base = R.train(strs.map((s) => shuffle(Array.from(s)).join("")), K), ctl = R.train(strs.map((s) => shuffle(Array.from(s)).join("")), K);
  const methods = { A2: (c) => R.predictA2(real, base, K, c), control: (c) => R.predictA2(ctl, base, K, c) }; const rec = { code: m.code, treebank: m.treebank, K, heldSentences: test.length };
  const trGaps = trChars.reduce((a, c) => a + Math.max(0, c.length - 1), 0), hoGaps = test.reduce((a, s) => a + Math.max(0, s.chars.length - 1), 0);
  const bitsOf = (bT, bH) => R.bitsPerLetter(trChars.map((c, i) => segOf(c, bT[i])), test.map((s, i) => segOf(s.chars, bH[i])), A);
  // nulls at a given density: hash of the K letters before the gap (5 salts), and equal chunks
  const nullsAt = (pT, pH) => {
    const res = []; const ctxHash = (ch, i, salt) => fnv(ch.slice(Math.max(0, i + 1 - K), i + 1).join(""), salt);
    for (let r = 0; r < 5; r++) { const salt = 1000003 * (r + 1); const hv = []; for (const c of trChars) for (let i = 0; i < c.length - 1; i++) hv.push(ctxHash(c, i, salt)); hv.sort((a, b) => a - b); const thr = hv[Math.min(hv.length - 1, Math.floor(pT * hv.length))] ?? 0;
      const rule = (ch) => ch.slice(0, -1).map((_, i) => ctxHash(ch, i, salt) < thr); res.push(bitsOf(trChars.map(rule), test.map((s) => rule(s.chars)))); }
    const cT = Math.max(1, Math.round(1 / Math.max(pT, 1e-9))), cH = Math.max(1, Math.round(1 / Math.max(pH, 1e-9))), chunk = (c) => (ch) => ch.slice(0, -1).map((_, i) => (i + 1) % c === 0); res.push(bitsOf(trChars.map(chunk(cT)), test.map((s) => chunk(cH)(s.chars)))); return res;
  };
  const pe = {}; // position-matched chance from the held-out used words
  { const have = new Map(), at = new Map(); for (const s of test) for (const u of s.us) { const g = stemGap(u); if (g === null) continue; const n = Array.from(u.letters).length; for (let j = 0; j < n - 1; j++) { const e = n - 2 - j; have.set(e, (have.get(e) ?? 0) + 1); } const eg = n - 2 - g; at.set(eg, (at.get(eg) ?? 0) + 1); } for (const [e, h] of have) pe[e] = (at.get(e) ?? 0) / h; }
  for (const [name, fn] of Object.entries(methods)) {
    const bT = trChars.map(fn), bH = test.map((s) => fn(s.chars)), nT = bT.reduce((a, b) => a + b.filter(Boolean).length, 0), nH = bH.reduce((a, b) => a + b.filter(Boolean).length, 0), bits = bitsOf(bT, bH);
    const nulls = nullsAt(nT / Math.max(1, trGaps), nH / Math.max(1, hoGaps)); const beatsAll = nulls.every((x) => bits < x);
    let hit = 0, exp = 0, vr = 0, inside = 0, used = 0; test.forEach((s, si) => { let pos = 0; for (const u of s.us) { const n = Array.from(u.letters).length, g = stemGap(u); if (g !== null) { used++; for (let j = 0; j < n - 1; j++) if (bH[si][pos + j]) { inside++; if (j === g) hit++; const p = pe[n - 2 - j] ?? 0; exp += p; vr += p * (1 - p); } } pos += n; } });
    const z = vr > 0 ? (hit - exp) / Math.sqrt(vr) : 0; rec[name] = { predicted: nH, bits: +bits.toFixed(3), nullHashBits: nulls.slice(0, 5).map((x) => +x.toFixed(3)), nullChunkBits: +nulls[5].toFixed(3), beatsAllNulls: beatsAll, T3: { wordsUsed: used, inside, hits: hit, expected: +exp.toFixed(1), z: +z.toFixed(2), significant: used > 0 && z > 1.645, ratio: exp ? +(hit / exp).toFixed(2) : null } };
  }
  rec.T1clean = rec.A2.beatsAllNulls && !rec.control.beatsAllNulls; rec.T3used = rec.A2.T3.wordsUsed > 0; rec.T3clean = rec.T3used && rec.A2.T3.significant && !rec.control.T3.significant; rec.seconds = Math.round((Date.now() - t0) / 1000); out.push(rec);
  console.error(m.code, `T1' A2 ${rec.A2.bits} vs hash ${Math.min(...rec.A2.nullHashBits)} chunk ${rec.A2.nullChunkBits} | ctl ${rec.control.bits} | T3' ratio ${rec.A2.T3.ratio} z ${rec.A2.T3.z} ctl z ${rec.control.T3.z} (${rec.seconds}s)`);
}
const c = (f) => out.filter(f).length, N3 = c((r) => r.T3used);
const summary = { languages: out.length, T1_A2_beatsAllNulls: c((r) => r.A2.beatsAllNulls), T1_control_beatsAllNulls: c((r) => r.control.beatsAllNulls), T1_clean: c((r) => r.T1clean), T1_bar: "27 of 38", T3_languagesWithUsedWords: N3, T3_A2_significant: c((r) => r.T3used && r.A2.T3.significant), T3_control_significant: c((r) => r.T3used && r.control.T3.significant), T3_clean: c((r) => r.T3clean), T3_bar: `${signBar(N3)} of ${N3}`, T3_A2_aboveControl: c((r) => r.T3used && (r.A2.T3.ratio ?? 0) > (r.control.T3.ratio ?? 0)) };
writeFileSync(process.env.OUT ?? join(B, "hypercube", "RESULT-EMERGENCE-R1D.json"), JSON.stringify({ prereg: "hypercube/PREREG-EMERGENCE-R1D.md", summary, languages: out }, null, 1)); console.log(JSON.stringify(summary, null, 1));
