// belief-index.mjs — the experiment registered in PREREG-BELIEF-INDEX.md: look a sentence up by what it claims, then by spelling, then by embedder.
//   UD_TREEBANKS=<folder> node hypercube/belief-index.mjs --split dev|test --codec <ud-parser .json.gz> --ollama <url> --out <dir>
// No path has a default. --split test (held-out) refuses unless this file is committed and unmodified.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import * as P from "../reader/adapters/text/ud-parser.js";
import { karakaRows } from "../reader/adapters/text/karaka-total.mjs";

const arg = (n) => { const i = process.argv.indexOf(`--${n}`); return i > -1 ? process.argv[i + 1] : null; };
const [split, codec, ollama, outDir] = ["split", "codec", "ollama", "out"].map(arg), root = process.env.UD_TREEBANKS;
if (!["dev", "test"].includes(split) || !codec || !ollama || !outDir || !root) { console.error("refused: give --split dev|test --codec --ollama --out and set UD_TREEBANKS"); process.exit(2); }
const HERE = path.dirname(fileURLToPath(import.meta.url));
const git = (...a) => execFileSync("git", ["-C", path.dirname(HERE), ...a], { encoding: "utf8" }).trim();
const dirty = git("status", "--porcelain", "--", fileURLToPath(import.meta.url));
if (split === "test" && dirty) { console.error("refused: held-out is read only by committed, unmodified code"); process.exit(2); }

const N = 120, CAL = 100, INDEX_EXTRA = 500;
let seed = 0x9e3779b9;
const rand = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const shuffle = (xs) => { const a = [...xs]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// ── gold sentences: raw text, plus the gold rows only to choose where to plant
const file = path.join(root, "UD_English-EWT", `en_ewt-ud-${split}.conllu`);
const sents = [];
{ let text = null, rows = [];
  for (const line of fs.readFileSync(file, "utf8").split("\n").concat([""])) {
    if (line.startsWith("# text =")) text = line.slice(8).trim();
    else if (!line.trim()) {
      if (text) { const n = text.split(" ").length; if (n >= 6 && n <= 25) sents.push({ text, rows }); }
      text = null; rows = [];
    } else if (!line.startsWith("#")) { const c = line.split("\t"); if (c.length === 10 && !c[0].includes("-") && !c[0].includes(".")) rows.push({ form: c[1], upos: c[3], rel: c[7] }); }
  } }
const uniq = [...new Map(sents.map((s) => [s.text, s])).values()];

const MODALS = new Set(["can", "could", "will", "would", "may", "might", "should", "must"]);
const TO = { may: "will", might: "will", could: "will", will: "might" };
const words = (t) => t.split(" ");
const edits = {
  not: (s) => { const w = words(s.text), i = w.findIndex((x, k) => MODALS.has(x) && w[k + 1] !== "not" && k + 1 < w.length); return i < 0 ? null : [...w.slice(0, i + 1), "not", ...w.slice(i + 1)].join(" "); },
  who: (s) => { const nom = (r) => r.upos === "NOUN" || r.upos === "PROPN", a = s.rows.find((r) => r.rel === "nsubj" && nom(r)), b = s.rows.find((r) => r.rel === "obj" && nom(r)); if (!a || !b || a.form.toLowerCase() === b.form.toLowerCase()) return null; const w = words(s.text), i = w.indexOf(a.form), j = w.indexOf(b.form); if (i < 0 || j < 0) return null; [w[i], w[j]] = [w[j], w[i]]; return w.join(" "); },
  number: (s) => { const w = words(s.text), i = w.findIndex((x) => x.length > 0 && [...x].every((c) => c >= "0" && c <= "9")); if (i < 0) return null; w[i] = String(Number(w[i]) + 3); return w.join(" "); },
  modal: (s) => { const w = words(s.text), i = w.findIndex((x) => TO[x]); if (i < 0) return null; w[i] = TO[w[i]]; return w.join(" "); },
  typo: (s) => { const w = words(s.text); let done = 0; for (const i of shuffle(w.map((_, k) => k))) { const x = w[i]; if (x.length < 5 || done === 2) continue; const k = 1 + Math.floor(rand() * (x.length - 3)); if (x[k] === x[k + 1]) continue; w[i] = x.slice(0, k) + x[k + 1] + x[k] + x.slice(k + 2); done++; } return done === 2 ? w.join(" ") : null; },
  asis: (s) => s.text,
};
const pool = shuffle(uniq), queries = [], needed = new Set();
for (const kind of ["not", "who", "number", "modal", "typo", "asis"]) {
  let n = 0;
  for (const s of shuffle(pool)) { if (n === N) break; const q = edits[kind](s); if (!q) continue; queries.push({ kind, text: q, source: s.text }); needed.add(s.text); n++; }
}
const rest = pool.filter((s) => !needed.has(s.text));
const calibration = rest.slice(0, CAL).map((s) => s.text), unseen = rest.slice(CAL, CAL + N).map((s) => s.text);
const index = shuffle([...needed, ...rest.slice(CAL + N, CAL + N + INDEX_EXTRA).map((s) => s.text)]);
for (const t of unseen) queries.push({ kind: "unseen", text: t, source: null });

// ── tier 1: the claim
const model = await P.loadModelFile(codec);
const read = (text) => {
  let rows = [];
  try { const forms = P.tokenize(text).map((t) => (typeof t === "string" ? t : (t.form ?? t.text))); rows = karakaRows(P.analyse(model, forms), { stem: "eng" }); } catch { rows = []; }
  const lem = (r) => String(r.lemma || r.form).toLowerCase();
  const c = { lemmas: new Set(), roles: new Set(), neg: new Set(), num: new Set(), modal: new Set() };
  for (const r of rows) {
    if (r.upos === "PUNCT") continue;
    const l = lem(r);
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

let t0 = Date.now();
const claims = index.map(read);
console.error(`read ${index.length} sentences into the index in ${((Date.now() - t0) / 1000).toFixed(0)}s`);
const df = new Map();
for (const c of claims) for (const l of c.lemmas) df.set(l, (df.get(l) || 0) + 1);
const idf = (l) => Math.log((index.length + 1) / ((df.get(l) || 0) + 0.5));
const post = new Map();
claims.forEach((c, i) => { for (const l of c.lemmas) (post.get(l) ?? post.set(l, []).get(l)).push(i); });
const claimBest = (c) => {
  const hit = new Map();
  for (const l of c.lemmas) for (const i of post.get(l) ?? []) hit.set(i, (hit.get(i) || 0) + idf(l));
  let best = -1, score = 0;
  const qw = [...c.lemmas].reduce((s, l) => s + idf(l), 0);
  for (const [i, shared] of hit) { const dw = [...claims[i].lemmas].reduce((s, l) => s + idf(l), 0), j = shared / (qw + dw - shared); if (j > score) { score = j; best = i; } }
  return { best, score };
};

// ── tier 2: spelling
const grams = (t) => { const m = new Map(), s = ` ${t.toLowerCase()} `; for (let i = 0; i + 3 <= s.length; i++) { const g = s.slice(i, i + 3); m.set(g, (m.get(g) || 0) + 1); } return m; };
const G = index.map(grams), gdf = new Map();
for (const g of G) for (const k of g.keys()) gdf.set(k, (gdf.get(k) || 0) + 1);
const weigh = (m) => { const v = new Map(); let n = 0; for (const [k, c] of m) { const w = c * Math.log((index.length + 1) / ((gdf.get(k) || 0) + 0.5)); v.set(k, w); n += w * w; } n = Math.sqrt(n) || 1; for (const [k, w] of v) v.set(k, w / n); return v; };
const gpost = new Map();
G.forEach((g, i) => { for (const [k, w] of weigh(g)) (gpost.get(k) ?? gpost.set(k, []).get(k)).push([i, w]); });
const spellBest = (t) => {
  const hit = new Map();
  for (const [k, w] of weigh(grams(t))) for (const [i, dw] of gpost.get(k) ?? []) hit.set(i, (hit.get(i) || 0) + w * dw);
  let best = -1, score = 0;
  for (const [i, s] of hit) if (s > score) { score = s; best = i; }
  return { best, score };
};

// ── tier 3: the embedder
const embed = async (texts) => {
  const out = [];
  for (let i = 0; i < texts.length; i += 32) {
    const r = await fetch(`${ollama}/api/embed`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ model: "nomic-embed-text:latest", input: texts.slice(i, i + 32).map((t) => `classification: ${t}`), keep_alive: "30m" }) });
    if (!r.ok) throw new Error(`embed ${r.status}`);
    for (const v of (await r.json()).embeddings) { const n = Math.hypot(...v); out.push(Float32Array.from(v, (x) => x / n)); }
    if ((i / 32) % 10 === 0) console.error(`  embedded ${out.length}/${texts.length}`);
  }
  return out;
};
const E = await embed(index);
const QE = await embed([...calibration, ...queries.map((q) => q.text)]);
const embBest = (v) => { let best = -1, score = -1; E.forEach((d, i) => { let s = 0; for (let k = 0; k < v.length; k++) s += v[k] * d[k]; if (s > score) { score = s; best = i; } }); return { best, score }; };

// ── lines drawn from sentences that are not in the index
const line = { claim: 0, spell: 0, emb: 0 };
const heldClaims = new Set(claims.map((c) => [...c.lemmas].sort().join("\u0001")));
let calibrationAlreadyHeld = 0;
calibration.forEach((t, k) => {
  const c = read(t);
  if (!c.lemmas.size || heldClaims.has([...c.lemmas].sort().join("\u0001"))) { calibrationAlreadyHeld++; return; }   // its claim IS in the index, so it cannot say what an absent sentence scores
  line.claim = Math.max(line.claim, claimBest(c).score);
  line.spell = Math.max(line.spell, spellBest(t).score);
  line.emb = Math.max(line.emb, embBest(QE[k]).score);
});

const rows = [], ms = [];
queries.forEach((q, n) => {
  const s0 = performance.now();
  const c = read(q.text), a = claimBest(c);
  let tier = "nothing", hit = -1, says = "nothing", diff = [];
  if (a.best > -1 && a.score > line.claim) { tier = "claim"; hit = a.best; diff = differs(c, claims[hit]); says = diff.length ? "differs" : "same claim"; }
  else {
    const b = spellBest(q.text);
    if (b.score > line.spell) { tier = "spelling"; hit = b.best; says = "found, not read"; }
    else { const e = embBest(QE[CAL + n]); if (e.score > line.emb) { tier = "embedder"; hit = e.best; says = "smells like"; } }
  }
  ms.push(performance.now() - s0);
  const e = embBest(QE[CAL + n]);
  rows.push({ kind: q.kind, tier, says, diff, original: hit > -1 && index[hit] === q.source, any: hit > -1, embedderAlone: { original: e.score > line.emb && index[e.best] === q.source, any: e.score > line.emb } });
});

const pct = (k, n) => (n ? Math.round((100 * k) / n) : null);
const summary = {};
for (const kind of ["asis", "typo", "not", "who", "number", "modal", "unseen"]) {
  const R = rows.filter((r) => r.kind === kind), n = R.length, count = (f) => R.filter(f).length;
  summary[kind] = kind === "unseen"
    ? { n, falselyFound: pct(count((r) => r.any), n), embedderAloneFalselyFound: pct(count((r) => r.embedderAlone.any), n) }
    : { n, originalFound: pct(count((r) => r.original), n), embedderAloneFound: pct(count((r) => r.embedderAlone.original), n),
        calledSameClaim: pct(count((r) => r.original && r.says === "same claim"), n), caught: pct(count((r) => r.original && r.says === "differs"), n),
        caughtAndNamed: pct(count((r) => r.original && r.diff.includes(kind)), n),
        answeredBy: Object.fromEntries(["claim", "spelling", "embedder", "nothing"].map((t) => [t, count((r) => r.tier === t)])) };
}
ms.sort((x, y) => x - y);
const out = { split: split === "test" ? "held-out" : "practice", code_commit: git("rev-parse", "HEAD"), code_dirty: Boolean(dirty), indexSize: index.length, calibrationAlreadyHeld, lines: line, medianMsWithoutEmbedding: Math.round(ms[ms.length >> 1]), summary };
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, `RESULT-BELIEF-INDEX${split === "test" ? "" : "-practice"}.json`), JSON.stringify(out, null, 1) + "\n");
console.log(JSON.stringify(out, null, 1));
