// run-r1b.mjs — PREREG-EMERGENCE-R1B.md, one pass on the DEV split. usage: UD_TREEBANKS=<dir> node hypercube/emerge/run-r1b.mjs [codes]
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { load, letters, units } from "./data.mjs";
import { train, orderOf, predictA, predictA2, predictB2, goldGaps, f1 } from "./rung1.mjs";
const B = new URL("../..", import.meta.url).pathname, TB = process.env.UD_TREEBANKS, only = process.argv[2]?.split(",");
let seed = 20261202; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const pct = (xs, q) => xs.slice().sort((a, b) => a - b)[Math.floor(q * (xs.length - 1))];
const manifest = JSON.parse(readFileSync(join(B, "MANIFEST.json"), "utf8")).filter((m) => m.table === "featctx" && m.status === "released");
const out = [], dropped = [];
for (const m of manifest) {
  if (only && !only.includes(m.code)) continue; const files = readdirSync(join(TB, m.treebank)); if (!files.some((f) => /-dev\./.test(f))) { dropped.push(m.code); continue; }
  const t0 = Date.now(); const d = load(m.treebank); const dev = (await import("./data.mjs")).loadSplit(m.treebank, "dev");
  const strs = d.train.map((s) => letters(s.text ?? "")).filter((s) => s.length > 1), K = orderOf(strs);
  const test = dev.map(units).filter((u) => u.length > 1).map((us) => ({ chars: Array.from(us.map((u) => u.letters).join("")), gold: new Set(goldGaps(us)) }));
  const flags = []; for (const s of test) for (let i = 0; i < s.chars.length - 1; i++) flags.push(s.gold.has(i) ? 1 : 0); const goldN = flags.reduce((a, b) => a + b, 0);
  const nullF = (n) => { const o = []; const idx = flags.map((_, i) => i); for (let r = 0; r < 1000; r++) { let tp = 0; for (let i = 0; i < n; i++) { const j = i + Math.floor(rnd() * (idx.length - i)); [idx[i], idx[j]] = [idx[j], idx[i]]; tp += flags[idx[i]]; } const p = n ? tp / n : 0, rc = goldN ? tp / goldN : 0; o.push(p + rc ? (2 * p * rc) / (p + rc) : 0); } return o; };
  const run = (fn) => { const ps = test.map((s) => { const b = fn(s.chars); const set = new Set(); b.forEach((v, i) => { if (v) set.add(i); }); return set; }); return { f1: f1(ps, test.map((s) => s.gold)), n: ps.reduce((a, s) => a + s.size, 0) }; };
  const real = train(strs, K), base = train(strs.map((s) => shuffle(Array.from(s)).join("")), K), ctl = train(strs.map((s) => shuffle(Array.from(s)).join("")), K);
  const cases = { A_old: (c) => predictA(real, K, c), A2: (c) => predictA2(real, base, K, c), A2control: (c) => predictA2(ctl, base, K, c), B2: (c) => predictB2(real, base, K, c), B2control: (c) => predictB2(ctl, base, K, c) };
  const rec = { code: m.code, treebank: m.treebank, K, devSentences: test.length, gold: goldN };
  for (const [name, fn] of Object.entries(cases)) { const r = run(fn), n95 = pct(nullF(r.n), 0.95); rec[name] = { f1: +r.f1.toFixed(4), predicted: r.n, null95: +n95.toFixed(4), beatsNull: r.f1 > n95 }; }
  rec.A2clean = rec.A2.beatsNull && !rec.A2control.beatsNull; rec.B2beatsA2 = rec.B2.f1 > rec.A2.f1; rec.seconds = Math.round((Date.now() - t0) / 1000); out.push(rec);
  console.error(m.code, `A2 ${rec.A2.f1}/${rec.A2.null95} ctl ${rec.A2control.f1}/${rec.A2control.null95} | B2 ${rec.B2.f1} | oldA ${rec.A_old.f1} (${rec.seconds}s)`);
}
const c = (f) => out.filter(f).length, n = out.length;
const summary = { languages: n, dropped, A2_beatsNull: c((r) => r.A2.beatsNull), A2_controlBeatsNull: c((r) => r.A2control.beatsNull), A2_clean: c((r) => r.A2clean), B2_beatsNull: c((r) => r.B2.beatsNull), B2_controlBeatsNull: c((r) => r.B2control.beatsNull), B2_beatsA2: c((r) => r.B2beatsA2), oldA_beatsNull: c((r) => r.A_old.beatsNull), bar: "24 of 32 (sign test p = 0.0035, corrected for six tests)" };
writeFileSync(process.env.OUT ?? join(B, "hypercube", "RESULT-EMERGENCE-R1B.json"), JSON.stringify({ prereg: "hypercube/PREREG-EMERGENCE-R1B.md", summary, languages: out }, null, 1)); console.log(JSON.stringify(summary, null, 1));
