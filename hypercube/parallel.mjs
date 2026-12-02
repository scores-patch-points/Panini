// parallel.mjs — PREREG-PARALLEL.md, one run. usage: ZENODOTUS=<tree with karaka-total.mjs> FOLD_FEATCTX_DIR=<Panini/tables> UD_TREEBANKS=<dir> node hypercube/parallel.mjs
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
const B = new URL("..", import.meta.url).pathname, ZEN = process.env.ZENODOTUS, TB = process.env.UD_TREEBANKS;
const { karakaRows, KARAKAS, markerTableFor } = await import(pathToFileURL(join(ZEN, "native/adapters/text/karaka-total.mjs")).href);
let seed = 20261210; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
const LANGS = { Arabic: "ara", Bengali: "ben", Chinese: "cmn", Czech: "ces", English: "eng", Finnish: "fin", French: "fra", Galician: "glg", German: "deu", Hindi: "hin", Icelandic: "isl", Indonesian: "ind", Italian: "ita", Japanese: "jpn", Korean: "kor", Magahi: "mag", Persian: "pes", Polish: "pol", Portuguese: "por", Russian: "rus", Spanish: "spa", Swedish: "swe", Thai: "tha", Turkish: "tur", Ukrainian: "ukr" };
const base = (d) => String(d).split(":")[0]; const data = {}; const relSet = new Set();
for (const [name, code] of Object.entries(LANGS)) {
  const dir = join(TB, `UD_${name}-PUD`), f = readdirSync(dir).find((x) => /test\.conllu$/.test(x)); if (!f) { console.error("no data for", name); continue; } const sents = new Map(); let cur = null, id = null;
  for (const l of readFileSync(join(dir, f), "utf8").split("\n")) { if (l.startsWith("# sent_id = ")) { id = l.slice(12).trim(); cur = []; continue; } if (l === "") { if (cur && id) { sents.set(id, cur); } cur = null; id = null; continue; } if (l[0] === "#" || !cur) continue; const c = l.split("\t"); if (/^\d+$/.test(c[0])) cur.push({ id: +c[0], form: c[1], lemma: c[2], upos: c[3], feats: c[5], head: +c[6], deprel: c[7] }); }
  const vec = new Map(); for (const [sid, T] of sents) { let rows; try { rows = karakaRows(T, { stem: code, whSlots: null }); } catch { continue; } const K = {}, U = {}; for (const r of rows) if (r.karaka) { K[r.karaka] = (K[r.karaka] ?? 0) + 1; const rel = base(r.deprel); U[rel] = (U[rel] ?? 0) + 1; relSet.add(rel); } vec.set(sid, { K, U, len: T.length }); }
  data[name] = { code, hasMarkerTable: !!markerTableFor(code), vec };
}
const rels = [...relSet].sort(), toVec = (o, keys) => keys.map((k) => o[k] ?? 0), cos = (a, b) => { let d = 0, x = 0, y = 0; for (let i = 0; i < a.length; i++) { d += a[i] * b[i]; x += a[i] * a[i]; y += b[i] * b[i]; } return x && y ? d / Math.sqrt(x * y) : null; };
const names = Object.keys(data), margins = {}; const K9 = KARAKAS;
function pairMargin(n1, n2, space) {
  const keys = space === "K" ? K9 : rels, ids = [...data[n1].vec.keys()].filter((i) => data[n2].vec.has(i)); const items = ids.map((i) => ({ a: toVec(data[n1].vec.get(i)[space], keys), b: toVec(data[n2].vec.get(i)[space], keys), len: data[n1].vec.get(i).len })).filter((x) => x.a.some(Boolean) && x.b.some(Boolean)); if (items.length < 50) return null;
  const mean = (xs) => xs.reduce((s, x) => s + x, 0) / Math.max(1, xs.length), real = mean(items.map((x) => cos(x.a, x.b))), order = items.map((_, i) => i).sort((p, q) => items[p].len - items[q].len), bins = Array.from({ length: 10 }, (_, k) => order.slice(Math.floor((k * order.length) / 10), Math.floor(((k + 1) * order.length) / 10))), nulls = [];
  for (let r = 0; r < 200; r++) { let tot = 0; for (const bin of bins) { const perm = bin.slice(); for (let i = perm.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [perm[i], perm[j]] = [perm[j], perm[i]]; } bin.forEach((p, i) => { tot += cos(items[p].a, items[perm[i]].b); }); } nulls.push(tot / items.length); } nulls.sort((a, b) => a - b);
  return { n: items.length, real, nullMean: mean(nulls), null95: nulls[Math.floor(0.95 * 199)], margin: real - mean(nulls), above95: real > nulls[Math.floor(0.95 * 199)] };
}
const per = {}; for (const L of names) { per[L] = { K: [], U: [] }; for (const M of names) { if (L === M) continue; for (const S of ["K", "U"]) { const r = pairMargin(L, M, S); if (r) per[L][S].push({ with: M, ...r }); } } }
const avg = (xs, f) => xs.reduce((s, x) => s + f(x), 0) / Math.max(1, xs.length);
const langs = names.map((L) => ({ language: L, hasMarkerTable: data[L].hasMarkerTable, marginK: avg(per[L].K, (x) => x.margin), marginU: avg(per[L].U, (x) => x.margin), shareAbove95K: avg(per[L].K, (x) => (x.above95 ? 1 : 0)), meanNull95K: avg(per[L].K, (x) => x.null95 - x.nullMean), pairs: per[L].K.length }));
for (const l of langs) { l.rolesAboveNull = l.marginK > l.meanNull95K; l.rolesBeatRelations = l.marginK > l.marginU; }
const n = langs.length, C = (a, b) => { let r = 1; for (let i = 0; i < b; i++) r = (r * (a - i)) / (i + 1); return r; }, bar = (m) => { for (let k = 0; k <= m; k++) { let p = 0; for (let i = k; i <= m; i++) p += C(m, i); if (p / 2 ** m <= 0.025) return k; } return m + 1; };
const sub = (f) => langs.filter(f), withT = sub((l) => l.hasMarkerTable), noT = sub((l) => !l.hasMarkerTable), cnt = (ls, k) => ls.filter((l) => l[k]).length;
const out = { prereg: "hypercube/PREREG-PARALLEL.md", languages: n, bar: `${bar(n)} of ${n}`, rolesAboveNull: cnt(langs, "rolesAboveNull"), rolesBeatRelations: cnt(langs, "rolesBeatRelations"), withMarkerTable: { n: withT.length, bar: `${bar(withT.length)} of ${withT.length}`, rolesAboveNull: cnt(withT, "rolesAboveNull"), rolesBeatRelations: cnt(withT, "rolesBeatRelations") }, withoutMarkerTable: { n: noT.length, rolesAboveNull: cnt(noT, "rolesAboveNull"), rolesBeatRelations: cnt(noT, "rolesBeatRelations") }, verdict: { "P-roles": cnt(langs, "rolesAboveNull") >= bar(n) ? "supported" : "not supported", "P-function": cnt(langs, "rolesBeatRelations") >= bar(n) ? "supported" : "not supported" }, meanMargin: { K: avg(langs, (l) => l.marginK), U: avg(langs, (l) => l.marginU) }, langs };
writeFileSync(join(B, "hypercube", "RESULT-PARALLEL.json"), JSON.stringify(out, null, 1)); console.log(JSON.stringify({ ...out, langs: undefined }, null, 1));
