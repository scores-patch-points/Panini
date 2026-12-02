// corefud.mjs — PREREG-COREFUD.md, one run on the dev split of every CorefUD corpus on disk. usage: COREFUD=<CorefUD-1.3-public dir> node hypercube/corefud.mjs
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";
const B = new URL("..", import.meta.url).pathname, CU = process.env.COREFUD;
const bytes = readFileSync(join(B, "hypercube", "corefud-rows.json")), sha = createHash("sha256").update(bytes).digest("hex");
if (sha !== "1d8a0271177ffe073b2d79952f4c166bf6af7d2be8dcf9cde172a7cc8368fef9") throw new Error(`the frozen CorefUD rows changed (${sha})`);
const OPS = ["INS", "REC", "DEF", "NUL", "SYN"], LAY = ["sentence", "discourse"], W = {}, byCorpus = {};
const bump = (corpus, op, layer, n = 1) => { const k = `${op}|${layer}`; W[k] = (W[k] ?? 0) + n; ((byCorpus[corpus] ??= {})[k] = (byCorpus[corpus][k] ?? 0) + n); };
/** the mentions of an Entity value, in the order they open: [{eid, head, closed:false}] with their span closed when the matching eid) arrives */
function scan(val, onOpen, onClose) { let i = 0; const n = val.length; while (i < n) { if (val[i] === "(") { let j = i + 1; while (j < n && val[j] !== "(" && val[j] !== ")") j++; const a = val.slice(i + 1, j).split("-"); const m = onOpen(a[0], parseInt(a[2], 10) || 1); if (val[j] === ")") { onClose(a[0]); j++; } i = j; } else { let j = i; while (j < n && val[j] !== ")") j++; onClose(val.slice(i, j)); i = j + 1; } } }
for (const dirName of readdirSync(join(CU, "data")).filter((d) => d.startsWith("CorefUD_")).sort()) {
  const dir = join(CU, "data", dirName), f = readdirSync(dir).find((x) => /-dev\.conllu$/.test(x)); if (!f) continue; const corpus = dirName.replace("CorefUD_", "");
  const clusters = new Map(); let doc = "", sent = -1, tokens = [], open = new Map(), nMent = 0;
  const flushSentence = () => { tokens = []; };
  for (const line of readFileSync(join(dir, f), "utf8").split("\n")) {
    if (line.startsWith("# newdoc")) { doc = line; sent = -1; continue; } if (line.startsWith("# sent_id")) { sent++; tokens = []; continue; } if (line === "" || line[0] === "#") continue;
    const c = line.split("\t"); if (/^\d+-\d+$/.test(c[0])) continue; const zero = /^\d+\.\d+$/.test(c[0]); tokens.push({ form: c[1], lemma: c[2] });
    const mm = /(?:^|\|)Entity=([^|]*)/.exec(c[9] ?? ""); const idx = tokens.length - 1;
    if (mm) scan(mm[1], (eid, headIdx) => { const m = { eid, sent, start: idx, headIdx, zero, headLemma: null, tokens: tokens, open: true }; open.set(eid, [...(open.get(eid) ?? []), m]); (clusters.get(`${doc}|${eid}`) ?? clusters.set(`${doc}|${eid}`, []).get(`${doc}|${eid}`)).push(m); nMent++; return m; }, (eid) => { const st = open.get(eid); const m = st?.pop(); if (m) { m.end = idx; m.headLemma = zero && m.start === idx ? null : (tokens[Math.min(m.start + m.headIdx - 1, idx)]?.lemma ?? null); } });
  }
  let nClusters = 0;
  for (const ms of clusters.values()) { if (ms.length < 2) continue; nClusters++; ms.sort((a, b) => a.sent - b.sent || a.start - b.start);
    const sents = new Set(ms.map((m) => m.sent)); const first = ms[0], second = ms[1]; bump(corpus, "INS", second.sent === first.sent ? "sentence" : "discourse");
    for (let j = 1; j < ms.length; j++) { const p = ms[j - 1], q = ms[j], layer = p.sent === q.sent ? "sentence" : "discourse"; bump(corpus, "REC", layer); if (q.zero) bump(corpus, "NUL", layer); else if (!p.zero && p.headLemma && q.headLemma && p.headLemma.toLowerCase() !== q.headLemma.toLowerCase()) bump(corpus, "DEF", layer); }
    if (sents.size >= 2) bump(corpus, "SYN", "discourse"); const per = new Map(); for (const m of ms) per.set(m.sent, (per.get(m.sent) ?? 0) + 1); for (const n of per.values()) if (n >= 2) bump(corpus, "SYN", "sentence"); }
  (byCorpus[corpus] ??= {}).__clusters = nClusters; byCorpus[corpus].__mentions = nMent; console.error(corpus, `${nClusters} clusters, ${nMent} mentions`);
}
const positions = OPS.flatMap((o) => LAY.map((l) => ({ operator: o, layer: l, witnesses: W[`${o}|${l}`] ?? 0, corpora: Object.entries(byCorpus).filter(([, v]) => (v[`${o}|${l}`] ?? 0) > 0).length })));
const withClusters = Object.entries(byCorpus).filter(([, v]) => v.__clusters > 0).map(([k]) => k);
const both = Object.fromEntries(OPS.map((o) => [o, withClusters.filter((c) => (byCorpus[c][`${o}|sentence`] ?? 0) > 0 && (byCorpus[c][`${o}|discourse`] ?? 0) > 0).length]));
const share = Object.fromEntries(OPS.map((o) => [o, +(((W[`${o}|discourse`] ?? 0) / Math.max(1, (W[`${o}|discourse`] ?? 0) + (W[`${o}|sentence`] ?? 0)))).toFixed(3)]));
const out = { prereg: "hypercube/PREREG-COREFUD.md", rowsSha256: sha, corpora: withClusters.length, H1: positions.every((p) => p.witnesses > 0) ? "supported" : "killed", emptyPositions: positions.filter((p) => p.witnesses === 0), positions, H2_corporaWithBothLayers: both, discourseShareOfLinks: share, byCorpus };
writeFileSync(join(B, "hypercube", "RESULT-COREFUD.json"), JSON.stringify(out, null, 1));
console.log(JSON.stringify({ corpora: out.corpora, H1: out.H1, empty: out.emptyPositions, positions: positions.map((p) => `${p.operator}|${p.layer}: ${p.witnesses} in ${p.corpora} corpora`), bothLayers: both, discourseShare: share }, null, 1));
