// senses.mjs <dev|held|blind|rest> <neglex.json> <out.json> : the proposals of PREREG.md E1 E2 E3 E6. env: ZENODOTUS. neglex.json: [[code, { neg: ["form|UPOS"] }]] (neglex.mjs)
import fs from "node:fs"; import path from "node:path"; import { createHash } from "node:crypto"; import { pathToFileURL } from "node:url";
const [part, lexFile, outFile] = process.argv.slice(2), Z = process.env.ZENODOTUS, DIR = path.join(Z, "06-government-legal/un-udhr");
const S = await import(pathToFileURL(path.join(Z, "scripts/udhr-core/segment.mjs")).href);
const sha = (s) => createHash("sha256").update(s).digest("hex"), LET = /[\p{L}\p{M}\p{N}’'ʼ‘-]+/gu; // regex-ok: letters of any script
export const wordsOf = (t) => (t.normalize("NFC").toLowerCase().match(LET) ?? []);
const lex = new Map(JSON.parse(fs.readFileSync(lexFile, "utf8"))), marks = (l) => new Set((lex.get(l)?.neg ?? []).map((x) => x.split("|")[0].normalize("NFC").toLowerCase()));
// editions, one a language, whose paragraphs are the common ones
const editions = new Map(), skipped = [];
for (const f of fs.readdirSync(DIR).filter((x) => /^udhr-.+\.txt$/.test(x)).sort()) { // regex-ok: file names
  const stem = f.slice(5, -4), code = stem.split("_")[0], raw = fs.readFileSync(path.join(DIR, f), "utf8"), seg = S.segmentEdition(raw); if (editions.has(code)) continue;
  const buf = Buffer.from(raw, "utf8"), un = seg.units?.filter((u) => u.unit !== "preamble" && u.unit !== 0) ?? [];
  if (seg.gap || un.length !== 30) { skipped.push(stem); continue; }
  const P = new Map(); un.forEach((u, i) => { if (u.paragraphs.length === S.TEMPLATE[i]) u.paragraphs.forEach((p, k) => P.set(`${i + 1}.${k + 1}`, buf.subarray(p[0], p[1]).toString("utf8"))); });
  editions.set(code, { stem, wikt: (raw.split("\n")[1]?.match(/\(([^()]*)\)\s*$/) ?? [])[1] ?? code, P }); } // regex-ok: the file's own header
const keyed = [...editions.keys()].filter((l) => marks(l).size), isDev = (l) => parseInt(sha(l)[0], 16) < 8, dev = keyed.filter(isDev), held = keyed.filter((l) => !isDev(l));
const ids = S.TEMPLATE.flatMap((n, i) => Array.from({ length: n }, (_, k) => `${i + 1}.${k + 1}`));
const vote = new Map(ids.map((id) => { const v = dev.filter((l) => editions.get(l).P.has(id)).map((l) => wordsOf(editions.get(l).P.get(id)).some((w) => marks(l).has(w))); return [id, v.filter(Boolean).length / v.length]; }));
const denies = new Set(ids.filter((id) => vote.get(id) > 0.5));
const G2 = (a, b, D, N) => { const e = (a + b) * D / (D + N); if (a <= e) return 0; const t = (o, x) => (o ? o * Math.log(o / x) : 0), n = D + N, c = a + b; return 2 * (t(a, c * D / n) + t(b, c * N / n) + t(D - a, (n - c) * D / n) + t(N - b, (n - c) * N / n)); };
const pop = (x) => { x -= (x >>> 1) & 0x55555555; x = (x & 0x33333333) + ((x >>> 2) & 0x33333333); return (((x + (x >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24; };
export const rng = (seed) => { let s = parseInt(sha(seed).slice(0, 8), 16); return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const cands = { word: (t) => wordsOf(t), piece: (t) => wordsOf(t).flatMap((w) => { const c = [..."^" + w + "$"], o = []; for (let i = 0; i < c.length; i++) for (let n = 2; n <= 7 && i + n <= c.length; n++) o.push(c.slice(i, i + n).join("")); return o; }),
  run: (t) => { const c = [...wordsOf(t).join("").replace(/[’'ʼ‘-]/g, "")], o = []; for (let i = 0; i < c.length; i++) for (let n = 2; n <= 8 && i + n <= c.length; n++) o.push(c.slice(i, i + n).join("")); return o; } }; // regex-ok: marks that are not letters
export function propose(P, sense, lab, seed) {
  const here = ids.filter((id) => P.has(id)), at = new Map(), n = new Map();
  here.forEach((id, i) => { for (const x of cands[sense](P.get(id))) { const m = at.get(x) ?? [0, 0]; m[i >> 5] |= 1 << (i & 31); at.set(x, m); n.set(x, (n.get(x) ?? 0) + 1); } });
  const list = [...at].filter(([, m]) => pop(m[0]) + pop(m[1]) >= 3), uniq = [...new Map(list.map(([, m]) => [m.join(), m])).values()], y = here.map((id) => lab.has(id)), D = y.filter(Boolean).length, N = y.length - D;
  const mask = (v) => { const m = [0, 0]; v.forEach((b, i) => { if (b) m[i >> 5] |= 1 << (i & 31); }); return m; }, sc = (m, L) => { const a = pop(m[0] & L[0]) + pop(m[1] & L[1]); return G2(a, pop(m[0]) + pop(m[1]) - a, D, N); };
  const r = rng(seed), best = []; for (let k = 0; k < 200; k++) { const v = [...y]; for (let i = v.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [v[i], v[j]] = [v[j], v[i]]; } const L = mask(v); let b = 0; for (const m of uniq) { const s = sc(m, L); if (s > b) b = s; } best.push(b); }
  best.sort((a, b) => a - b); const bar = best[189], L = mask(y), top = list.map(([x, m]) => ({ x, s: sc(m, L), n: n.get(x), a: pop(m[0] & L[0]) + pop(m[1] & L[1]), of: pop(m[0]) + pop(m[1]) })).sort((p, q) => q.s - p.s || q.n - p.n || q.x.length - p.x.length || (p.x < q.x ? -1 : 1));
  return { bar: +bar.toFixed(1), D, N, top: top.slice(0, 5).map((t) => ({ ...t, s: +t.s.toFixed(1) })), got: top[0] && top[0].s > bar ? top[0] : null, over: top.filter((t) => t.s > bar) };
}
/** the words, in the denying paragraphs, that a proposal's places fall in */
export function carriers(P, sense, x, lab) {
  const out = []; for (const [id, t] of P) { if (!lab.has(id)) continue; const W = wordsOf(t);
    if (sense === "word") out.push(...W.filter((w) => w === x)); else if (sense === "piece") out.push(...W.filter((w) => `^${w}$`.includes(x)));
    else { let s = ""; const own = []; W.forEach((w) => { for (const c of [...w.replace(/[’'ʼ‘-]/g, "")]) { s += c; for (let k = 0; k < c.length; k++) own.push(w); } }); for (let i = s.indexOf(x); i >= 0; i = s.indexOf(x, i + 1)) { const over = new Map(); for (let k = i; k < i + x.length; k++) over.set(own[k], (over.get(own[k]) ?? 0) + 1); out.push([...over].map(([w]) => w)); } } } // regex-ok: as above
  return out; }
const right = (P, sense, x, M) => { const c = carriers(P, sense, x, denies), hit = c.filter((w) => (Array.isArray(w) ? w.some((y) => M.has(y)) : M.has(w))).length; return c.length ? hit / c.length : 0; };
export const setting = (part) => ({ which: { dev, held, blind: [...editions.keys()].filter((l) => lex.has(l) && !marks(l).size), rest: [...editions.keys()].filter((l) => !lex.has(l)) }[part], editions, denies, marks, lex });
if (process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(new URL(import.meta.url).pathname)) {
  const which = { dev, held, blind: [...editions.keys()].filter((l) => lex.has(l) && !marks(l).size), rest: [...editions.keys()].filter((l) => !lex.has(l)) }[part];
  console.log(`${editions.size} languages with an edition cut the common way (${skipped.length} editions left out); keyed ${keyed.length}: dev ${dev.length}, held ${held.length}; this run: ${part} ${which.length}`);
  console.log("denying paragraphs by the dev vote:", [...denies].join(" ")); if (part === "dev") console.log("near the line:", ids.filter((i) => vote.get(i) > 0.2 && vote.get(i) < 0.8).map((i) => `${i}=${vote.get(i).toFixed(2)}`).join(" "));
  const res = {}; let fake = 0; for (const l of which) { const { P, stem, wikt } = editions.get(l), M = marks(l), r = { stem, wikt };
    for (const s of ["word", "piece", "run"]) { const p = propose(P, s, denies, `${l}${s}`); r[s] = { ...p, share: p.got && M.size ? +right(P, s, p.got.x, M).toFixed(2) : null, in: p.got ? [...new Set(carriers(P, s, p.got.x, denies).flat())].slice(0, 6) : [] }; r[s].ok = !!p.got && r[s].share >= 0.6; }
    const rr = rng(`fake${l}`), sh = ids.map((id) => [rr(), id]).sort((a, b) => a[0] - b[0]).slice(0, denies.size).map((x) => x[1]); r.fake = ["word", "piece", "run"].filter((s) => propose(P, s, new Set(sh), `f${l}${s}`).got); fake += r.fake.length > 0; res[l] = r;
    if (part !== "rest") console.log(l.padEnd(4), ["word", "piece", "run"].map((s) => `${s} ${r[s].got ? `${r[s].got.x} ${r[s].got.a}/${r[s].got.of}${M.size ? (r[s].ok ? " RIGHT" : ` no(${r[s].share})`) : ""} [${r[s].in.slice(0, 3)}]` : "-"}`).join(" | ")); }
  const c = (f) => which.filter((l) => f(res[l])).length, n = which.length;
  console.log(`proposed: word ${c((r) => r.word.got)} piece ${c((r) => r.piece.got)} run ${c((r) => r.run.got)} of ${n}; shuffled paragraphs: any proposal in ${fake} of ${n}`);
  if (part === "dev" || part === "held") console.log(`right: word ${c((r) => r.word.ok)} piece ${c((r) => r.piece.ok)} SEE (better scoring of the two) ${c((r) => { const a = r.word, b = r.piece; return ((b.got?.s ?? 0) > (a.got?.s ?? 0) ? b : a).ok; })} (either ${c((r) => r.word.ok || r.piece.ok)}) RUN ${c((r) => r.run.ok)} of ${n}`);
  fs.writeFileSync(outFile, JSON.stringify({ part, denies: [...denies], res }, null, 1));
}
