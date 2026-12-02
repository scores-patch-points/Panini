// transfer.mjs — PREREG-TRANSFER.md, one run. Conditions A none, E own place, C pooled place (the transfer), D permuted pooled place (control), B full own table.
// usage: ZENODOTUS=<tree with grammar-ud.js and g.setFeatPlace> FOLD_FEATCTX_DIR=<Panini/tables> KHORA_PRIORS_DIR=<priors> UD_TREEBANKS=<dir> node hypercube/transfer.mjs
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
const B = new URL("..", import.meta.url).pathname, ZEN = process.env.ZENODOTUS, TB = process.env.UD_TREEBANKS, NSENT = 300;
const { loadGrammar } = await import(pathToFileURL(join(ZEN, "native/adapters/text/grammar-ud.js")).href);
let seed = 20261208; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
const manifest = JSON.parse(readFileSync(join(B, "MANIFEST.json"), "utf8")).filter((m) => m.table === "featctx" && m.status === "released");
const tables = Object.fromEntries(manifest.map((m) => [m.code, JSON.parse(gunzipSync(readFileSync(join(B, "tables", m.file))))]));
const pooledFor = (skip) => { const sum = new Map(), cnt = new Map(); for (const [code, t] of Object.entries(tables)) { if (code === skip) continue; for (const [key, dist] of Object.entries(t.place ?? {})) { const tot = Object.values(dist).reduce((a, b) => a + b, 0); if (!tot) continue; const s = sum.get(key) ?? sum.set(key, {}).get(key); for (const [v, c] of Object.entries(dist)) s[v] = (s[v] ?? 0) + c / tot; cnt.set(key, (cnt.get(key) ?? 0) + 1); } } const out = {}; for (const [key, s] of sum) { const n = cnt.get(key); out[key] = Object.fromEntries(Object.entries(s).map(([v, x]) => [v, x / n])); } return out; };
const permute = (place) => { const keys = Object.keys(place), vals = keys.map((k) => place[k]); for (let i = vals.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [vals[i], vals[j]] = [vals[j], vals[i]]; } return Object.fromEntries(keys.map((k, i) => [k, vals[i]])); };
const F = (r) => { const o = {}; if (r.feats && r.feats !== "_") for (const p of String(r.feats).split("|")) { const [n, v] = p.split("="); o[n] = v; } return o; };
const finite = (r) => F(r).VerbForm === "Fin" || F(r).Mood === "Ind";
const spineFin = (rows) => { const root = rows.find((r) => r.head === 0 || r.deprel === "root"); if (!root) return false; return [root, ...rows.filter((r) => r.head === root.id && /^(aux|cop)(:|$)/.test(r.deprel))].some(finite); };
function sentences(file) { const out = []; let cur = { text: null, toks: [] }; for (const l of readFileSync(file, "utf8").split("\n")) { if (l === "") { if (cur.text && cur.toks.length) out.push(cur); cur = { text: null, toks: [] }; continue; } if (l.startsWith("# text = ")) { cur.text = l.slice(9); continue; } if (l[0] === "#") continue; const c = l.split("\t"); if (/^\d+$/.test(c[0])) cur.toks.push({ id: +c[0], feats: c[5], head: +c[6], deprel: c[7] }); } return out; }
const results = [];
for (const m of manifest) {
  const t0 = Date.now(); let g; try { g = await loadGrammar(m.code); } catch { g = null; } if (!g?.setFeatPlace) { results.push({ code: m.code, error: "no grammar" }); continue; }
  const own = tables[m.code], dir = join(TB, m.treebank), files = readdirSync(dir).filter((f) => f.endsWith(".conllu")), f = files.find((x) => /-test\./.test(x)) ?? files.find((x) => /-dev\./.test(x));
  const S = sentences(join(dir, f)), step = Math.max(1, Math.floor(S.length / NSENT)), pick = S.filter((_, i) => i % step === 0).slice(0, NSENT);
  const base = { verbal: own.verbal, word: own.word, seen: own.seen, end3: own.end3, end2: own.end2, form: {}, uposAt: {} }, pooled = pooledFor(m.code);
  const conds = { A: null, E: { ...base, place: own.place }, C: { ...base, place: pooled }, D: { ...base, place: permute(pooled) }, B: own };
  const acc = {}; const gold = pick.map((s) => spineFin(s.toks.map((t) => ({ id: t.id, feats: t.feats, head: t.head, deprel: t.deprel }))));
  for (const [name, table] of Object.entries(conds)) { g.setFeatPlace(table); let ok = 0, n = 0; for (let i = 0; i < pick.length; i++) { let rows; try { rows = await g.rowsOf(pick[i].text); } catch { continue; } if (!rows?.length) continue; n++; if (spineFin(rows) === gold[i]) ok++; } acc[name] = n ? ok / n : null; }
  const rec = { code: m.code, sentences: pick.length, goldFinite: gold.filter(Boolean).length, acc: Object.fromEntries(Object.entries(acc).map(([k, v]) => [k, v == null ? null : +v.toFixed(4)])), recovery: acc.E > acc.A ? +(((acc.C - acc.A) / (acc.E - acc.A))).toFixed(3) : null, seconds: Math.round((Date.now() - t0) / 1000) }; results.push(rec);
  console.error(m.code, JSON.stringify(rec.acc), "recovery", rec.recovery, `(${rec.seconds}s)`);
}
const ok = results.filter((r) => !r.error), cnt = (a, b) => ok.filter((r) => r.acc[a] > r.acc[b]).length, n = ok.length;
const rec = ok.map((r) => r.recovery).filter((x) => x != null).sort((a, b) => a - b), med = rec.length ? rec[Math.floor(rec.length / 2)] : null;
const out = { prereg: "hypercube/PREREG-TRANSFER.md", languages: n, bar: "26 of 38", C_beats_A: cnt("C", "A"), C_beats_D: cnt("C", "D"), E_beats_A: cnt("E", "A"), B_beats_A: cnt("B", "A"), C_beats_E: cnt("C", "E"), recoveryMedian: med, recoveryDefinedIn: rec.length, verdict: { "T-transfer": cnt("C", "A") >= 26 ? "supported" : "not supported", "T-roles": cnt("C", "D") >= 26 ? "supported" : "not supported" }, meanAcc: Object.fromEntries(["A", "E", "C", "D", "B"].map((k) => [k, +(ok.reduce((a, r) => a + (r.acc[k] ?? 0), 0) / n).toFixed(4)])), results };
writeFileSync(join(B, "hypercube", "RESULT-TRANSFER.json"), JSON.stringify(out, null, 1)); console.log(JSON.stringify({ ...out, results: undefined }, null, 1));
