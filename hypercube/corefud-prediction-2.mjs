// corefud-prediction.mjs — PREREG-COREFUD-PREDICTION-2.md, one run (dev split, all CorefUD corpora on disk). usage: COREFUD=<CorefUD-1.3-public dir> node hypercube/corefud-prediction.mjs
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
const B = new URL("..", import.meta.url).pathname, CU = process.env.COREFUD;
let seed = 20261207; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
function scan(val, onOpen, onClose) { let i = 0; const n = val.length; while (i < n) { if (val[i] === "(") { let j = i + 1; while (j < n && val[j] !== "(" && val[j] !== ")") j++; const a = val.slice(i + 1, j).split("-"); onOpen(a[0], parseInt(a[2], 10) || 1); if (val[j] === ")") { onClose(a[0]); j++; } i = j; } else { let j = i; while (j < n && val[j] !== ")") j++; onClose(val.slice(i, j)); i = j + 1; } } }
const events = {}, secondary = {}; // corpus -> [{layer, persist: bool}] (persist or revert only)
const all = {}; // corpus -> counts incl other
for (const dirName of readdirSync(join(CU, "data")).filter((d) => d.startsWith("CorefUD_")).sort()) {
  const dir = join(CU, "data", dirName), f = readdirSync(dir).find((x) => /-dev\.conllu$/.test(x)); if (!f) continue; const corpus = dirName.replace("CorefUD_", ""); const clusters = new Map(); let doc = "", sent = -1, tokens = []; const open = new Map();
  for (const line of readFileSync(join(dir, f), "utf8").split("\n")) {
    if (line.startsWith("# newdoc")) { doc = line; sent = -1; continue; } if (line.startsWith("# sent_id")) { sent++; tokens = []; continue; } if (line === "" || line[0] === "#") continue;
    const c = line.split("\t"); if (/^\d+-\d+$/.test(c[0])) continue; const zero = /^\d+\.\d+$/.test(c[0]); tokens.push({ lemma: c[2], upos: c[3] }); const idx = tokens.length - 1; const mm = /(?:^|\|)Entity=([^|]*)/.exec(c[9] ?? "");
    if (mm) scan(mm[1], (eid, headIdx) => { const m = { eid, sent, start: idx, headIdx, zero, headLemma: null, headUpos: null }; open.set(eid, [...(open.get(eid) ?? []), m]); (clusters.get(`${doc}|${eid}`) ?? clusters.set(`${doc}|${eid}`, []).get(`${doc}|${eid}`)).push(m); }, (eid) => { const m = open.get(eid)?.pop(); if (m) m.headLemma = zero && m.start === idx ? null : (tokens[Math.min(m.start + m.headIdx - 1, idx)]?.lemma ?? null); m.headUpos = zero && m.start === idx ? "ZERO" : (tokens[Math.min(m.start + m.headIdx - 1, idx)]?.upos ?? null); });
  }
  const pron = (m) => m.headUpos === "PRON" || m.headUpos === "ZERO" || m.zero, mk = () => ({ ev: [], cnt: { persist: 0, revert: 0, other: 0 } }), P = mk(), S = mk();
  const run = (list, out) => { for (let j = 1; j < list.length - 1; j++) { const p = list[j - 1], q = list[j], r = list[j + 1]; if (!p.headLemma || !q.headLemma || !r.headLemma) continue; const lp = p.headLemma.toLowerCase(), lq = q.headLemma.toLowerCase(), lr = r.headLemma.toLowerCase(); if (lp === lq) continue;
    const layer = p.sent === q.sent ? "sentence" : "discourse"; if (lr === lq) { out.ev.push({ layer, persist: true }); out.cnt.persist++; } else if (lr === lp) { out.ev.push({ layer, persist: false }); out.cnt.revert++; } else out.cnt.other++; } };
  for (const ms of clusters.values()) { if (ms.length < 3) continue; ms.sort((a, b) => a.sent - b.sent || a.start - b.start); run(ms.filter((m) => !pron(m)), P);
    for (let j = 1; j < ms.length - 1; j++) { const t = [ms[j - 1], ms[j], ms[j + 1]]; if (t.some(pron)) continue; run(t.map((m, i) => m).length === 3 ? [t[0], t[1], t[2]] : [], S); } }
  const ev = P.ev, cnt = P.cnt; secondary[corpus] = S.ev;
  events[corpus] = ev; all[corpus] = cnt; console.error(corpus, JSON.stringify(cnt));
}
const share = (ev, layer) => { const e = ev.filter((x) => x.layer === layer); const p = e.filter((x) => x.persist).length; return { n: e.length, persist: p, share: e.length ? p / e.length : null }; };
function analyse(events) {
  const eligible = Object.keys(events).filter((c) => share(events[c], "sentence").n > 0 && share(events[c], "discourse").n > 0), n = eligible.length;
  const bar = (() => { const C = (a, b) => { let r = 1; for (let i = 0; i < b; i++) r = (r * (a - i)) / (i + 1); return r; }; for (let k = 0; k <= n; k++) { let p = 0; for (let i = k; i <= n; i++) p += C(n, i); if (p / 2 ** n <= 0.025) return k; } return n + 1; })();
  const per = eligible.map((c) => ({ corpus: c, sentence: share(events[c], "sentence"), discourse: share(events[c], "discourse") }));
  const P1 = { sentence: per.filter((r) => r.sentence.share > 0.5).length, discourse: per.filter((r) => r.discourse.share > 0.5).length }, P2count = per.filter((r) => r.discourse.share > r.sentence.share).length;
  const pool = (evs, layer) => { const e = evs.flat().filter((x) => x.layer === layer); return e.length ? e.filter((x) => x.persist).length / e.length : 0; }; const evs = eligible.map((c) => events[c]); const pooled = { sentence: pool(evs, "sentence"), discourse: pool(evs, "discourse") }, obs = pooled.discourse - pooled.sentence;
  const nullD = []; for (let r = 0; r < 1000; r++) { const sh = evs.map((e) => { const labels = e.map((x) => x.layer); for (let i = labels.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [labels[i], labels[j]] = [labels[j], labels[i]]; } return e.map((x, i) => ({ layer: labels[i], persist: x.persist })); }); nullD.push(pool(sh, "discourse") - pool(sh, "sentence")); } nullD.sort((a, b) => a - b); const q = (x) => nullD[Math.floor(x * 999)];
  const verdict = { P1_sentence: P1.sentence >= bar ? "supported" : "not supported", P1_discourse: P1.discourse >= bar ? "supported" : "not supported", P2: (P2count >= bar && obs > q(0.975)) ? "supported" : (obs <= q(0.5) || P2count <= n / 2) ? "falsified" : "neither" };
  return { eligibleCorpora: n, signTestBar: `${bar} of ${n}`, P1, P2count, pooled, pooledDifference: +obs.toFixed(4), shuffleMedian: +q(0.5).toFixed(4), shuffle975: +q(0.975).toFixed(4), verdict, eventsTotal: Object.values(events).reduce((a, e) => a + e.length, 0), perCorpus: per };
}
const primary = analyse(events), secondaryOut = analyse(secondary);
writeFileSync(join(B, "hypercube", "RESULT-COREFUD-PREDICTION-2.json"), JSON.stringify({ prereg: "hypercube/PREREG-COREFUD-PREDICTION-2.md", primary, secondary: secondaryOut, all }, null, 1));
const brief = (o) => ({ eligibleCorpora: o.eligibleCorpora, bar: o.signTestBar, P1: o.P1, P2count: o.P2count, pooled: o.pooled, pooledDifference: o.pooledDifference, shuffleMedian: o.shuffleMedian, shuffle975: o.shuffle975, verdict: o.verdict, events: o.eventsTotal });
console.log(JSON.stringify({ primary_pronouns_removed_from_chain: brief(primary), secondary_events_with_pronouns_discarded: brief(secondaryOut) }, null, 1));
