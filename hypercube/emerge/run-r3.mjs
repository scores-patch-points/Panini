// run-r3.mjs — PREREG-EMERGENCE.md rung 3, one pass on the TEST split. usage: UD_TREEBANKS=<dir> node hypercube/emerge/run-r3.mjs [codes]
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import * as R from "./rung3.mjs";
const B = new URL("../..", import.meta.url).pathname, TB = process.env.UD_TREEBANKS, only = process.argv[2]?.split(",");
let seed = 20261206; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const manifest = JSON.parse(readFileSync(join(B, "MANIFEST.json"), "utf8")).filter((m) => m.table === "featctx" && m.status === "released"), out = [];
for (const m of manifest) {
  if (only && !only.includes(m.code)) continue; const t0 = Date.now(), dir = join(TB, m.treebank), files = readdirSync(dir).filter((f) => f.endsWith(".conllu"));
  const tr = R.readConllu(join(dir, files.find((x) => /-train\./.test(x)))), te = R.readConllu(join(dir, files.find((x) => /-test\./.test(x)) ?? files.find((x) => /-dev\./.test(x))));
  const trKeep = tr.filter((s) => !s.mwt), teKeep = te.filter((s) => !s.mwt).map(R.words).filter((w) => w.length > 1), trW = trKeep.map(R.words).filter((w) => w.length > 1).map((w) => w.map((x) => x.form));
  const w = R.windowOf(trW), M = R.train(trW, w), C = R.train(trW.map((s) => shuffle(s.slice())), w);
  const score = (fn) => { let ok = 0, n = 0; for (const ws of teKeep) { const l = fn(ws); ws.forEach((_, i) => { n++; if (R.rightLink(ws, i, l[i])) ok++; }); } return ok / Math.max(1, n); };
  const prev = score((ws) => ws.map((_, i) => i - 1)), next = score((ws) => ws.map((_, i) => (i + 1 < ws.length ? i + 1 : -1)));
  const method = score((ws) => R.links(M, ws.map((x) => x.form), w)), control = score((ws) => R.links(C, ws.map((x) => x.form), w)), base = Math.max(prev, next);
  const rec = { code: m.code, treebank: m.treebank, window: w, trainSentences: trW.length, testSentences: teKeep.length, leftOutTrain: tr.length - trKeep.length, leftOutTest: te.length - te.filter((s) => !s.mwt).length, previous: +prev.toFixed(4), next: +next.toFixed(4), baseline: +base.toFixed(4), method: +method.toFixed(4), control: +control.toFixed(4), beatsBaseline: method > base, controlBeatsBaseline: control > base };
  rec.clean = rec.beatsBaseline && !rec.controlBeatsBaseline; rec.seconds = Math.round((Date.now() - t0) / 1000); out.push(rec);
  console.error(m.code, `w=${w} method ${rec.method} base ${rec.baseline} (prev ${rec.previous} next ${rec.next}) control ${rec.control} (${rec.seconds}s)`);
}
const c = (f) => out.filter(f).length;
const summary = { languages: out.length, methodBeatsBaseline: c((r) => r.beatsBaseline), controlBeatsBaseline: c((r) => r.controlBeatsBaseline), clean: c((r) => r.clean), bar: "27 of 38 (sign test p = 0.0069)" };
writeFileSync(process.env.OUT ?? join(B, "hypercube", "RESULT-EMERGENCE-R3.json"), JSON.stringify({ prereg: "hypercube/PREREG-EMERGENCE.md amendments 3 and 3b", summary, languages: out }, null, 1)); console.log(JSON.stringify(summary, null, 1));
