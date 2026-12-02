// prediction-grains.mjs — PREREG-PREDICTION-GRAINS.md, one run. usage: UD_TREEBANKS=<dir> node hypercube/prediction-grains.mjs
import { readFileSync, readdirSync, existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";
const B = new URL("..", import.meta.url).pathname, TB = process.env.UD_TREEBANKS, D = 0.75, DRAWS = 1000;
let seed = 20261216; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
const manifest = JSON.parse(readFileSync(join(B, "MANIFEST.json"), "utf8")).filter((m) => m.table === "featctx" && m.status === "released");
const CLAUSE = new Set(["ccomp", "xcomp", "advcl", "acl", "csubj", "parataxis"]);
function readConllu(file) { const S = []; let cur = { text: null, toks: [], mwt: [] }; for (const l of readFileSync(file, "utf8").split("\n")) { if (l.startsWith("# text = ")) cur.text = l.slice(9); else if (l === "") { if (cur.text && cur.toks.length) S.push(cur); cur = { text: null, toks: [], mwt: [] }; } else if (l[0] !== "#") { const c = l.split("\t"); if (/^\d+-\d+$/.test(c[0])) cur.mwt.push({ a: +c[0].split("-")[0], b: +c[0].split("-")[1], form: c[1] }); else if (/^\d+$/.test(c[0])) cur.toks.push({ id: +c[0], form: c[1], upos: c[3], head: +c[6], deprel: c[7] }); } } return S; }
// ---- the predictor: char n-gram, interpolated absolute discounting, sparse distributions
const PAD = "\u0002";
function train(texts, maxCtx) { const tabs = Array.from({ length: maxCtx + 1 }, () => new Map()), alpha = new Set(); for (const t of texts) { const s = PAD.repeat(maxCtx) + t; for (let i = maxCtx; i < s.length; i++) { alpha.add(s[i]); for (let k = 0; k <= maxCtx; k++) { const h = s.slice(i - k, i), m = tabs[k].get(h) ?? tabs[k].set(h, { c: 0, n: new Map() }).get(h); m.c++; m.n.set(s[i], (m.n.get(s[i]) ?? 0) + 1); } } } return { tabs, V: alpha.size + 1, alpha }; }
function dist(M, ctx, K) { // ctx: string (>= K chars, last K used). returns {p: Map, u, nrem}
  let p = new Map(), u = 1 / M.V;
  for (let k = 0; k <= K; k++) { const h = k === 0 ? "" : ctx.slice(ctx.length - k), e = M.tabs[k].get(h); if (!e) continue; const lam = (D * e.n.size) / e.c, np = new Map(); for (const [x, c] of e.n) np.set(x, Math.max(c - D, 0) / e.c + lam * (p.get(x) ?? u)); for (const [x, v] of p) if (!np.has(x)) np.set(x, lam * v); p = np; u = lam * u; }
  return { p, u, nrem: M.V - p.size }; }
const ent = (d) => { let h = 0; for (const v of d.p.values()) h -= v * Math.log2(v); if (d.nrem > 0 && d.u > 0) h -= d.nrem * d.u * Math.log2(d.u); return h; };
function js(d1, d2) { const xs = new Set([...d1.p.keys(), ...d2.p.keys()]); let hm = 0; for (const x of xs) { const m = ((d1.p.get(x) ?? d1.u) + (d2.p.get(x) ?? d2.u)) / 2; hm -= m * Math.log2(m); } const nr = d1.nrem + 0 - (xs.size - d1.p.size) ; const rem = (d1.nrem + d1.p.size) - xs.size; if (rem > 0) { const m = (d1.u + d2.u) / 2; if (m > 0) hm -= rem * m * Math.log2(m); } return hm - (ent(d1) + ent(d2)) / 2; }
function spearman(a, b) { const rk = (v) => { const o = v.map((x, i) => [x, i]).sort((p, q) => p[0] - q[0]), r = new Array(v.length); let i = 0; while (i < o.length) { let j = i; while (j + 1 < o.length && o[j + 1][0] === o[i][0]) j++; for (let k = i; k <= j; k++) r[o[k][1]] = (i + j) / 2; i = j + 1; } return r; }, ra = rk(a), rb = rk(b), n = a.length, ma = ra.reduce((s, x) => s + x, 0) / n, mb = rb.reduce((s, x) => s + x, 0) / n; let sab = 0, sa = 0, sb = 0; for (let i = 0; i < n; i++) { sab += (ra[i] - ma) * (rb[i] - mb); sa += (ra[i] - ma) ** 2; sb += (rb[i] - mb) ** 2; } return sab / Math.sqrt(sa * sb); }
// ---- gold boundaries (character positions)
function boundaries(s) { // returns {align, wordStart:Set, wordEnd:Set, wordInternal:Set, wordNonFinal:Set, phrase:{start,end}, clause:{start,end}}
  const text = s.text, span = new Map(); let p = 0, nTok = 0, nOk = 0; const surf = [];
  const mwtOf = (id) => s.mwt.find((m) => id >= m.a && id <= m.b);
  for (const t of s.toks) { const m = mwtOf(t.id); if (m) { if (t.id === m.a) { const i = text.indexOf(m.form, p); if (i >= 0) { p = i + m.form.length; surf.push({ start: i, end: i + m.form.length - 1, upos: t.upos }); for (let k = m.a; k <= m.b; k++) span.set(k, { start: i, end: i + m.form.length - 1 }); } } continue; } const i = text.indexOf(t.form, p); if (i >= 0) { p = i + t.form.length; span.set(t.id, { start: i, end: i + t.form.length - 1 }); surf.push({ start: i, end: i + t.form.length - 1, upos: t.upos }); } }
  const isL = (c) => c !== undefined && /[\p{L}\p{N}\p{M}]/u.test(c), wordStart = new Set(), wordEnd = new Set(), internal = new Set(), nonFinal = new Set();
  for (const w of surf) { if (w.upos === "PUNCT") continue; nTok++; if (w.start === 0 || !isL(text[w.start - 1])) nOk++; if (w.start > 0 && /\s/.test(text[w.start - 1])) wordStart.add(w.start); wordEnd.add(w.end); for (let i = w.start + 1; i <= w.end; i++) { internal.add(i); if (i < w.end) nonFinal.add(i); } }
  const kids = new Map(); for (const t of s.toks) { if (!kids.has(t.head)) kids.set(t.head, []); kids.get(t.head).push(t); } const byId = new Map(s.toks.map((t) => [t.id, t]));
  const sub = (id) => { const o = [id]; for (const k of kids.get(id) ?? []) o.push(...sub(k.id)); return o; };
  const phrase = { start: new Set(), end: new Set() }, clause = { start: new Set(), end: new Set() };
  for (const t of s.toks) { if (t.head === 0 || t.deprel === "root") continue; const rel = t.deprel.split(":")[0]; if (rel === "punct") continue; const ids = sub(t.id).filter((i) => span.has(i) && byId.get(i).upos !== "PUNCT"); if (!ids.length) continue; const st = Math.min(...ids.map((i) => span.get(i).start)), en = Math.max(...ids.map((i) => span.get(i).end)), hu = byId.get(t.head)?.upos;
    const isClause = CLAUSE.has(rel) || (rel === "conj" && (hu === "VERB" || hu === "AUX")); if (isClause) { clause.start.add(st); clause.end.add(en); } else if (rel !== "conj" && ids.length >= 2) { phrase.start.add(st); phrase.end.add(en); } }
  return { nTok, nOk, wordStart, wordEnd, internal, nonFinal, phrase, clause }; }
function binomTail(k, n) { let lg = (m) => { let r = 0; for (let i = 2; i <= m; i++) r += Math.log(i); return r; }, p = 0; for (let i = k; i <= n; i++) p += Math.exp(lg(n) - lg(i) - lg(n - i) - n * Math.LN2); return p; }
// ---- per language
function runLanguage(m, orders) {
  const dir = join(TB, m.treebank), trainF = join(dir, m.train); if (!existsSync(trainF)) return { code: m.code, status: "no train file" };
  const files = readdirSync(dir).filter((f) => f.endsWith(".conllu")), tf = files.find((x) => /-test\./.test(x)) ?? files.find((x) => /-dev\./.test(x)); if (!tf) return { code: m.code, status: "no test/dev file" };
  const test = readConllu(join(dir, tf)), B0 = test.map(boundaries), nTok = B0.reduce((a, b) => a + b.nTok, 0), nOk = B0.reduce((a, b) => a + b.nOk, 0); if (nTok === 0 || nOk / nTok < 0.95) return { code: m.code, status: "words not space-delimited", alignShare: nTok ? +(nOk / nTok).toFixed(3) : 0 };
  const nClause = B0.reduce((a, b) => a + [...b.clause.start].filter((x) => x > 0 && b.wordStart.has(x)).length, 0); if (nClause < 200) return { code: m.code, status: "fewer than 200 clause starts", nClause };
  const Kmax = Math.max(...orders) - 1, M = train(readConllu(trainF).map((s) => s.text), Kmax), out = { code: m.code, treebank: m.treebank, testFile: tf, status: "ok", nClause, orders: {} };
  for (const order of orders) { const K = order - 1, F = [], G = [], S = []; const pos = { wordStart: [], inside: [], phraseStart: [], clauseStart: [], wordEndAll: [], nonFinal: [], phraseEnd: [], clauseEnd: [] };
    test.forEach((s, si) => { const b = B0[si], text = s.text, ctxAt = (t) => (PAD.repeat(K) + text.slice(0, t)).slice(-K || undefined); const Sx = new Array(text.length).fill(null), Fx = new Array(text.length).fill(null);
      for (let t = 1; t < text.length; t++) { const d = dist(M, K ? (PAD.repeat(K) + text.slice(0, t)).slice(-K) : "", K), x = text[t], px = d.p.get(x) ?? (M.alpha.has(x) ? d.u : d.u); Fx[t] = -Math.log2(px); const g = ent(d); G.push(g); F.push(Fx[t]);
        const dn = dist(M, K ? (PAD.repeat(K) + text.slice(0, t + 1)).slice(-K) : "", K), dm = dist(M, K ? (PAD.repeat(K) + text.slice(0, t)).slice(-K) : "", K); Sx[t] = Math.max(0, js(dn, dm)); S.push(Sx[t]); }
      const take = (set, arr, a) => { for (const t of set) if (t > 0 && t < text.length && a[t] !== null) arr.push(a[t]); };
      take(b.wordStart, pos.wordStart, Fx); take(b.internal, pos.inside, Fx); take([...b.phrase.start].filter((t) => b.wordStart.has(t)), pos.phraseStart, Fx); take([...b.clause.start].filter((t) => b.wordStart.has(t)), pos.clauseStart, Fx);
      take(b.wordEnd, pos.wordEndAll, Sx); take(b.nonFinal, pos.nonFinal, Sx); take([...b.phrase.end].filter((t) => b.wordEnd.has(t)), pos.phraseEnd, Sx); take([...b.clause.end].filter((t) => b.wordEnd.has(t)), pos.clauseEnd, Sx); });
    const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length, draw = (pool, n) => { let s = 0; for (let i = 0; i < n; i++) s += pool[Math.floor(rnd() * pool.length)]; return s / n; };
    const test1 = (vals, pool) => { if (vals.length < 5 || pool.length < 5) return null; const obs = mean(vals), nd = vals.length; let ge = 0; for (let d = 0; d < DRAWS; d++) if (draw(pool, nd) >= obs) ge++; return { n: nd, diff: +(obs - mean(pool)).toFixed(4), p: ge / DRAWS }; };
    out.orders[order] = { H1w: test1(pos.wordStart, pos.inside), H1p: test1(pos.phraseStart, pos.wordStart), H1c: test1(pos.clauseStart, pos.wordStart), H3w: test1(pos.wordEndAll, pos.nonFinal), H3p: test1(pos.phraseEnd, pos.wordEndAll), H3c: test1(pos.clauseEnd, pos.wordEndAll),
      meanF: { word: +mean(pos.wordStart).toFixed(3), phrase: pos.phraseStart.length ? +mean(pos.phraseStart).toFixed(3) : null, clause: +mean(pos.clauseStart).toFixed(3) }, n: { word: pos.wordStart.length, phrase: pos.phraseStart.length, clause: pos.clauseStart.length }, ground: { atWordStart: null }, rhoFS: +spearman(F, S).toFixed(3), rhoGF: +spearman(G, F).toFixed(3) };
    const ws = []; /* Ground reported (exploratory): mean G over all positions only */ out.orders[order].ground = { meanG: +mean(G).toFixed(3) }; }
  return out; }
const ONLY = process.env.ONLY ? process.env.ONLY.split(",") : null, orders = [6, 4], rows = []; for (const m of manifest) { if (ONLY && !ONLY.includes(m.code)) continue; const r = runLanguage(m, orders); console.error(m.code, r.status, r.status === "ok" ? JSON.stringify(r.orders[6].meanF) : ""); rows.push(r); }
const ok = rows.filter((r) => r.status === "ok"), n = ok.length, bar = 0.05 / 7, ver = { qualifying: n, bar };
const sep = (key, ord = 6) => ok.filter((r) => r.orders[ord][key] && r.orders[ord][key].p <= 0.025 && r.orders[ord][key].diff > 0).length;
const h4Fail = ok.filter((r) => Math.abs(r.orders[6].rhoFS) >= 0.9 || Math.abs(r.orders[6].rhoGF) >= 0.9).map((r) => r.code);
if (n >= 15) { for (const k of ["H1w", "H1p", "H1c", "H3w", "H3p", "H3c"]) { const c = sep(k), nn = ok.filter((r) => r.orders[6][k]).length; ver[k] = { languages: nn, separating: c, binomP: binomTail(c, nn), supported: nn > 0 && c > nn / 2 && binomTail(c, nn) <= bar }; }
  const ord = ok.filter((r) => { const f = r.orders[6].meanF; return f.phrase !== null && f.clause > f.phrase && f.phrase > f.word; }).length; ver.H2 = { languages: ok.length, ordered: ord, binomP: binomTail(ord, n), supported: ord > n / 2 && binomTail(ord, n) <= bar };
  ver.H4 = { failing: h4Fail, holds: h4Fail.length === 0 }; if (!ver.H4.holds) for (const k of ["H3w", "H3p", "H3c"]) ver[k].supported = false, ver[k].voidedByH4 = true;
  ver.wordGate = ver.H1w.supported ? "passed" : "FAILED: other results not read";
  ver.robustness = Object.fromEntries(["H1w", "H1p", "H1c"].map((k) => { const flips = ok.filter((r) => r.orders[6][k] && r.orders[4][k] && Math.sign(r.orders[6][k].diff) !== Math.sign(r.orders[4][k].diff)).length; return [k, { flips, share: +(flips / n).toFixed(3), fragile: flips / n > 0.25 }]; })); } else ver.verdict = "not testable (fewer than 15 qualifying languages)";
const res = { prereg: "hypercube/PREREG-PREDICTION-GRAINS.md", verdicts: ver, languages: rows };
writeFileSync(join(B, "hypercube", "RESULT-PREDICTION-GRAINS.json"), JSON.stringify(res, null, 1)); console.log(JSON.stringify(ver, null, 1)); console.log("skipped:", JSON.stringify(rows.filter((r) => r.status !== "ok").map((r) => [r.code, r.status])));
