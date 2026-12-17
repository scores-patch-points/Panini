// belief-paraphrase.mjs — the experiment registered in PREREG-BELIEF-PARAPHRASE.md.
//   node hypercube/belief-paraphrase.mjs --split practice|heldout --texts <folder with sahih.txt pickthall.txt yusufali.txt> --codec <ud-parser .json.gz> --ollama <url> --out <dir>
// No path has a default. --split heldout refuses unless this file is committed and unmodified.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import * as P from "../reader/adapters/text/ud-parser.js";
import { karakaRows } from "../reader/adapters/text/karaka-total.mjs";

const arg = (n) => { const i = process.argv.indexOf(`--${n}`); return i > -1 ? process.argv[i + 1] : null; };
const [split, texts, codec, ollama, outDir] = ["split", "texts", "codec", "ollama", "out"].map(arg);
if (!["practice", "heldout"].includes(split) || !texts || !codec || !ollama || !outDir) { console.error("refused: give --split practice|heldout --texts --codec --ollama --out"); process.exit(2); }
const HERE = path.dirname(fileURLToPath(import.meta.url));
const git = (...a) => execFileSync("git", ["-C", path.dirname(HERE), ...a], { encoding: "utf8" }).trim();
const dirty = git("status", "--porcelain", "--", fileURLToPath(import.meta.url));
if (split === "heldout" && dirty) { console.error("refused: held-out is read only by committed, unmodified code"); process.exit(2); }

const INDEX = 1500, Q = 300, CAL = 100;
let seed = 0x9e3779b9;
const rand = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const shuffle = (xs) => { const a = [...xs]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

const files = {}, T = {};
for (const t of ["sahih", "pickthall", "yusufali"]) {
  const raw = fs.readFileSync(path.join(texts, `${t}.txt`));
  files[t] = crypto.createHash("sha256").update(raw).digest("hex");
  T[t] = new Map();
  for (const line of raw.toString("utf8").split("\n")) {
    const a = line.indexOf("|"), b = line.indexOf("|", a + 1);
    if (a < 1 || b < 0 || !Number.isInteger(Number(line.slice(0, a)))) continue;
    T[t].set(`${line.slice(0, a)}:${line.slice(a + 1, b)}`, line.slice(b + 1).trim());
  }
}
const len = (s) => s.split(" ").length;
const seen = new Set();
const ids = [...T.sahih.keys()].filter((id) => {
  if (Number(id.split(":")[0]) % 2 !== (split === "practice" ? 0 : 1)) return false;
  if (!["sahih", "pickthall", "yusufali"].every((t) => T[t].has(id) && len(T[t].get(id)) >= 8 && len(T[t].get(id)) <= 40)) return false;
  const k = T.sahih.get(id).toLowerCase();
  if (seen.has(k)) return false;
  seen.add(k); return true;
});
const pool = shuffle(ids);
if (pool.length < INDEX + Q + CAL) { console.error(`refused: only ${pool.length} verses`); process.exit(2); }
const indexIds = pool.slice(0, INDEX), outside = pool.slice(INDEX), calIds = outside.slice(0, CAL), unseenIds = outside.slice(CAL, CAL + Q);
const index = indexIds.map((id) => T.sahih.get(id));
const queries = [];
for (const who of ["pickthall", "yusufali"]) for (const i of shuffle(indexIds.map((_, k) => k)).slice(0, Q)) queries.push({ kind: who, text: T[who].get(indexIds[i]), gold: i });
for (const id of unseenIds) queries.push({ kind: "unseen", text: T.pickthall.get(id), gold: -1 });
const calibration = calIds.map((id) => T.pickthall.get(id));

const MODALS = new Set(["can", "could", "will", "would", "may", "might", "should", "must"]);
const model = await P.loadModelFile(codec);
const read = (text) => {
  let rows = [];
  try { const forms = P.tokenize(text).map((t) => (typeof t === "string" ? t : (t.form ?? t.text))); rows = karakaRows(P.analyse(model, forms), { stem: "eng" }); } catch { rows = []; }
  const c = { lemmas: new Set(), roles: new Set(), neg: new Set(), num: new Set(), modal: new Set() };
  for (const r of rows) {
    if (r.upos === "PUNCT") continue;
    const l = String(r.lemma || r.form).toLowerCase();
    if (String(r.feats).includes("Polarity=Neg") || l === "not" || l === "n't") { c.neg.add("not"); continue; }
    if (r.upos === "AUX" && MODALS.has(l)) { c.modal.add(l); continue; }
    if (r.upos === "NUM") c.num.add(l);
    c.lemmas.add(l);
    if (r.karaka) c.roles.add(`${r.karaka}:${l}`);
  }
  return c;
};
const same = (a, b) => a.size === b.size && [...a].every((x) => b.has(x));
const differs = (q, d) => { const out = []; if (!same(q.neg, d.neg)) out.push("not"); if (!same(q.num, d.num)) out.push("number"); if (!same(q.modal, d.modal)) out.push("modal"); if (!same(q.roles, d.roles)) out.push("who"); return out; };
const top5 = (scores) => [...scores].sort((x, y) => y[1] - x[1]).slice(0, 5);

let t0 = Date.now();
const claims = index.map(read);
console.error(`read ${index.length} verses into the index in ${((Date.now() - t0) / 1000).toFixed(0)}s`);
const df = new Map();
for (const c of claims) for (const l of c.lemmas) df.set(l, (df.get(l) || 0) + 1);
const idf = (l) => Math.log((index.length + 1) / ((df.get(l) || 0) + 0.5));
const post = new Map();
claims.forEach((c, i) => { for (const l of c.lemmas) (post.get(l) ?? post.set(l, []).get(l)).push(i); });
const claimTop = (c) => {
  const hit = new Map();
  for (const l of c.lemmas) for (const i of post.get(l) ?? []) hit.set(i, (hit.get(i) || 0) + idf(l));
  const qw = [...c.lemmas].reduce((s, l) => s + idf(l), 0);
  return top5([...hit].map(([i, shared]) => { const dw = [...claims[i].lemmas].reduce((s, l) => s + idf(l), 0); return [i, shared / (qw + dw - shared)]; }));
};
const grams = (t) => { const m = new Map(), s = ` ${t.toLowerCase()} `; for (let i = 0; i + 3 <= s.length; i++) { const g = s.slice(i, i + 3); m.set(g, (m.get(g) || 0) + 1); } return m; };
const G = index.map(grams), gdf = new Map();
for (const g of G) for (const k of g.keys()) gdf.set(k, (gdf.get(k) || 0) + 1);
const weigh = (m) => { const v = new Map(); let n = 0; for (const [k, c] of m) { const w = c * Math.log((index.length + 1) / ((gdf.get(k) || 0) + 0.5)); v.set(k, w); n += w * w; } n = Math.sqrt(n) || 1; for (const [k, w] of v) v.set(k, w / n); return v; };
const gpost = new Map();
G.forEach((g, i) => { for (const [k, w] of weigh(g)) (gpost.get(k) ?? gpost.set(k, []).get(k)).push([i, w]); });
const spellTop = (t) => {
  const hit = new Map();
  for (const [k, w] of weigh(grams(t))) for (const [i, dw] of gpost.get(k) ?? []) hit.set(i, (hit.get(i) || 0) + w * dw);
  return top5(hit);
};
const embed = async (xs) => {
  const out = []; const s0 = Date.now();
  for (let i = 0; i < xs.length; i += 32) {
    const r = await fetch(`${ollama}/api/embed`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ model: "nomic-embed-text:latest", input: xs.slice(i, i + 32).map((t) => `classification: ${t}`), keep_alive: "30m" }) });
    if (!r.ok) throw new Error(`embed ${r.status}`);
    for (const v of (await r.json()).embeddings) { const n = Math.hypot(...v); out.push(Float32Array.from(v, (x) => x / n)); }
    if ((i / 32) % 10 === 0) console.error(`  embedded ${out.length}/${xs.length}  ${Math.round((Date.now() - s0) / 1000)}s`);
  }
  return out;
};
const E = await embed(index), QE = await embed([...calibration, ...queries.map((q) => q.text)]);
const embTop = (v) => top5(E.map((d, i) => { let s = 0; for (let k = 0; k < v.length; k++) s += v[k] * d[k]; return [i, s]; }));

const line = { claim: 0, spell: 0, emb: 0 }, best = (xs) => (xs.length ? xs[0][1] : 0);
calibration.forEach((t, k) => {
  line.claim = Math.max(line.claim, best(claimTop(read(t))));
  line.spell = Math.max(line.spell, best(spellTop(t)));
  line.emb = Math.max(line.emb, best(embTop(QE[k])));
});
const rows = queries.map((q, n) => {
  const c = read(q.text), L = { claim: claimTop(c), spelling: spellTop(q.text), embedder: embTop(QE[CAL + n]) };
  let tier = "nothing", hit = -1;
  if (best(L.claim) > line.claim) { tier = "claim"; hit = L.claim[0][0]; }
  else if (best(L.spelling) > line.spell) { tier = "spelling"; hit = L.spelling[0][0]; }
  else if (best(L.embedder) > line.emb) { tier = "embedder"; hit = L.embedder[0][0]; }
  const rank = Object.fromEntries(Object.entries(L).map(([k, xs]) => [k, xs.findIndex(([i]) => i === q.gold)]));
  return { kind: q.kind, tier, right: hit === q.gold && hit > -1, any: hit > -1, rank, diff: hit > -1 && tier === "claim" ? differs(c, claims[hit]) : null };
});
const pct = (k, n) => (n ? Math.round((100 * k) / n) : null);
const summary = {};
for (const kind of ["pickthall", "yusufali"]) {
  const R = rows.filter((r) => r.kind === kind), n = R.length, count = (f) => R.filter(f).length, claimRight = R.filter((r) => r.tier === "claim" && r.right);
  summary[kind] = { n,
    alone: Object.fromEntries(["claim", "spelling", "embedder"].map((k) => [k, { first: pct(count((r) => r.rank[k] === 0), n), topFive: pct(count((r) => r.rank[k] > -1), n) }])),
    cascade: { right: pct(count((r) => r.right), n), wrong: pct(count((r) => r.any && !r.right), n), nothing: pct(count((r) => !r.any), n), answeredBy: Object.fromEntries(["claim", "spelling", "embedder", "nothing"].map((t) => [t, count((r) => r.tier === t)])) },
    claimRightButSaidDiffers: { n: claimRight.length, pct: pct(claimRight.filter((r) => r.diff.length).length, claimRight.length) } };
}
const U = rows.filter((r) => r.kind === "unseen");
summary.unseen = { n: U.length, falselyFound: pct(U.filter((r) => r.any).length, U.length) };
const out = { split: split === "heldout" ? "held-out" : "practice", code_commit: git("rev-parse", "HEAD"), code_dirty: Boolean(dirty), files, indexSize: index.length, lines: line, summary };
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, `RESULT-BELIEF-PARAPHRASE${split === "heldout" ? "" : "-practice"}.json`), JSON.stringify(out, null, 1) + "\n");
console.log(JSON.stringify(out, null, 1));
