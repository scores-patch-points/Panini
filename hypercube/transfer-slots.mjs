// transfer-slots.mjs — PREREG-TRANSFER-SLOTS.md, one run. usage: UD_TREEBANKS=<dir> node hypercube/transfer-slots.mjs
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { join } from "node:path";
const B = new URL("..", import.meta.url).pathname, TB = process.env.UD_TREEBANKS;
let seed = 20261209; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
const CUES = { place: ["Loc", "Ine", "Ade", "Sup", "Sub", "Ill", "All", "Lat", "Ter"], source: ["Abl", "Ela", "Del"], means: ["Ins"], time: ["Tem"] }, DIMS = Object.keys(CUES), SLOTS = ["place", "time", "reason", "source", "manner"];
const slotOf = (sort) => (sort === "degree" ? "manner" : sort);
const base = (d) => String(d).split(":")[0], feat = (f, n) => { if (!f || f === "_") return null; for (const p of f.split("|")) { const i = p.indexOf("="); if (p.slice(0, i) === n) return p.slice(i + 1); } return null; };
function cueOf(t) { const out = new Set(); const cs = (feat(t.feats, "Case") ?? "").split(","); for (const [c, vals] of Object.entries(CUES)) if (cs.some((v) => vals.includes(v))) out.add(c); if (/:tmod$/.test(t.deprel)) out.add("time"); return out; }
const manifest = JSON.parse(readFileSync(join(B, "MANIFEST.json"), "utf8")).filter((m) => m.table === "featctx" && m.status === "released");
const words = []; const info = {};
for (const m of manifest) {
  const wh = JSON.parse(gunzipSync(readFileSync(join(B, "tables", `ud-whslots-${m.code}.json.gz`)))).words; if (!Object.keys(wh).length) continue;
  const dir = join(TB, m.treebank), tr = readdirSync(dir).find((f) => /-train\./.test(f)); const lemma = new Set(Object.keys(wh).map((k) => k.split("|")[0]));
  const clauseN = Object.fromEntries([...lemma].map((l) => [l, 0])), hit = Object.fromEntries([...lemma].map((l) => [l, Object.fromEntries(DIMS.map((d) => [d, 0]))])); let baseN = 0; const baseHit = Object.fromEntries(DIMS.map((d) => [d, 0]));
  let sent = []; const flush = () => { const kids = new Map(); for (const t of sent) (kids.get(t.head) ?? kids.set(t.head, []).get(t.head)).push(t); for (const v of sent) { if (!["VERB", "AUX"].includes(v.upos)) continue; const ks = kids.get(v.id) ?? []; if (!ks.length) continue; const whs = ks.filter((k) => base(k.deprel) === "advmod" && lemma.has(k.lemma.toLowerCase())); const cues = new Set(); for (const k of ks) if (["obl", "nmod", "advmod"].includes(base(k.deprel))) for (const c of cueOf(k)) cues.add(c);
    if (!whs.length) { baseN++; for (const c of cues) baseHit[c]++; } else for (const w of new Set(whs.map((k) => k.lemma.toLowerCase()))) { clauseN[w]++; for (const c of cues) hit[w][c]++; } } sent = []; };
  for (const l of readFileSync(join(dir, tr), "utf8").split("\n")) { if (l === "") { flush(); continue; } if (l[0] === "#") continue; const c = l.split("\t"); if (/^\d+$/.test(c[0])) sent.push({ id: +c[0], lemma: c[2], upos: c[3], feats: c[5], head: +c[6], deprel: c[7] }); } flush();
  for (const [key, v] of Object.entries(wh)) { const lem = key.split("|")[0], n = clauseN[lem]; const vec = {}; for (const c of DIMS) { const pb = baseHit[c] / Math.max(1, baseN); if (n * pb >= 5 && pb > 0) vec[c] = 1 - (hit[lem][c] / n) / pb; } words.push({ lang: m.code, word: lem, slot: slotOf(v.sort), vec, clauses: n }); }
  info[m.code] = { baseClauses: baseN, caseCues: Object.fromEntries(DIMS.map((c) => [c, +(baseHit[c] / Math.max(1, baseN)).toFixed(3)])) };
}
const covered = (w) => Object.keys(w.vec).length > 0;
function predict(train, w) { const cent = {}; for (const s of SLOTS) { const ws = train.filter((x) => x.slot === s); cent[s] = {}; for (const d of DIMS) { const xs = ws.filter((x) => x.vec[d] !== undefined).map((x) => x.vec[d]); if (xs.length) cent[s][d] = xs.reduce((a, b) => a + b, 0) / xs.length; } } let best = null, bd = Infinity; for (const s of SLOTS) { let dist = 0, k = 0; for (const d of Object.keys(w.vec)) if (cent[s][d] !== undefined) { dist += (w.vec[d] - cent[s][d]) ** 2; k++; } if (k && dist / k < bd) { bd = dist / k; best = s; } } return best; }
const langs = [...new Set(words.map((w) => w.lang))], rows = [], within = [];
for (const L of langs) for (const w of words.filter((x) => x.lang === L && covered(x))) rows.push({ ...w, pred: predict(words.filter((x) => x.lang !== L), w) });
for (const w of words.filter(covered)) within.push({ lang: w.lang, word: w.word, slot: w.slot, pred: predict(words.filter((x) => x.lang === w.lang && x !== w), w) });
const acc = (rs) => { const r = rs.filter((x) => x.pred); return { n: r.length, correct: r.filter((x) => x.pred === x.slot).length, acc: r.length ? r.filter((x) => x.pred === x.slot).length / r.length : null }; };
const A = acc(rows), Aw = acc(within), cov = words.filter(covered), majority = (() => { const c = {}; for (const w of cov) c[w.slot] = (c[w.slot] ?? 0) + 1; const top = Object.entries(c).sort((a, b) => b[1] - a[1])[0]; return { slot: top?.[0], share: top ? top[1] / cov.length : null }; })();
const pred = rows.filter((x) => x.pred), nullAcc = []; for (let r = 0; r < 1000; r++) { const gold = pred.map((x) => x.slot); for (let i = gold.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [gold[i], gold[j]] = [gold[j], gold[i]]; } nullAcc.push(pred.filter((x, i) => x.pred === gold[i]).length / Math.max(1, pred.length)); } nullAcc.sort((a, b) => a - b);
const confusion = {}; for (const x of pred) { const k = `${x.slot} -> ${x.pred}`; confusion[k] = (confusion[k] ?? 0) + 1; }
const perLang = Object.fromEntries(langs.map((L) => [L, { words: words.filter((x) => x.lang === L).length, covered: words.filter((x) => x.lang === L && covered(x)).length, ...acc(rows.filter((x) => x.lang === L)) }]));
const out = { prereg: "hypercube/PREREG-TRANSFER-SLOTS.md", wordsTotal: words.length, languagesWithWords: langs.length, covered: cov.length, leaveOneLanguageOut: A, withinLanguageReference: Aw, majorityAmongCovered: majority, null95: +nullAcc[Math.floor(0.95 * 999)].toFixed(4), nullMedian: +nullAcc[499].toFixed(4), verdict: (A.acc > nullAcc[Math.floor(0.95 * 999)] && A.acc > majority.share) ? "supported" : "not supported", confusion, perLang, info, rows };
writeFileSync(join(B, "hypercube", "RESULT-TRANSFER-SLOTS.json"), JSON.stringify(out, null, 1)); console.log(JSON.stringify({ ...out, rows: undefined, info: undefined }, null, 1));
