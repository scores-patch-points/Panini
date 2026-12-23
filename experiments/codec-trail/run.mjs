// The `vote` arm calls composeCodec, which the trail has decided since 19dd364: run the comparison at 7211d78; later, read only the `trail` rows.
// node run.mjs dev|held : env KHORA_PRIORS_DIR, UD_DIR (folders English/ French/ ... with the test files)
import fs from "node:fs"; import path from "node:path"; const split = process.argv[2] === "held" ? 1 : 0, arms = (process.argv[3] ?? "vote,trail").split(","), show = process.argv[4] | 0, UD = process.env.UD_DIR;
const { composeCodec } = await import("../../reader/the-fold/composed-codec.mjs"), { codecTrail, sharesIn } = await import("../../reader/the-fold/codec-trail.mjs"), { tokensWithOffsets } = await import("../../reader/the-fold/codec-regions.mjs");
const DIRS = { eng: "English", fra: "French", deu: "German", fin: "Finnish", rus: "Russian" }, S = {}, NAMES = [];
for (const [c, d] of Object.entries(DIRS)) { const f = fs.readdirSync(path.join(UD, d)).find((x) => x.endsWith("-ud-test.conllu")), blocks = fs.readFileSync(path.join(UD, d, f), "utf8").split(/\n\n+/); S[c] = [];
  blocks.forEach((b, i) => { if (i % 2 !== split) return; const L = b.split("\n"), t = L.find((l) => l.startsWith("# text = "))?.slice(9).trim(); if (!t || tokensWithOffsets(t).length < 3) return; S[c].push(t);
    if (c !== "eng" && c !== "rus") { let run = []; for (const l of [...L, "\t\t\t"]) { const r = l.split("\t"); if (r[3] === "PROPN" && /^\d+$/.test(r[0])) run.push(r[1]); else if (r.length > 3) { if (run.length === 2 || run.length === 3) NAMES.push(run.join(" ")); run = []; } } } }); }
let seed = 20261223; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; }, at = Object.fromEntries(Object.keys(S).map((c) => [c, 0])), next = (c) => S[c][at[c]++ % S[c].length], pick = (a) => a[Math.floor(rnd() * a.length)], other = ["fra", "deu", "fin", "rus"];
const stream = []; for (let last = null; stream.length < 400;) { const c = pick(Object.keys(S).filter((x) => x !== last)); for (let k = 1 + Math.floor(rnd() * 5); k--;) stream.push([c, next(c)]); last = c; }
const novel = []; for (let i = 0; i < 600; i++) { novel.push(["eng", next("eng")]); if (i % 20 === 19) { const c = pick(other); novel.push([c, next(c)]); } }
const names = []; for (let i = 0; i < 200; i++) { const w = next("eng").split(" "), k = 1 + Math.floor(rnd() * (w.length - 1)); w.splice(k, 0, pick(NAMES)); names.push(["eng", w.join(" ")]); }
const logC = (n, k) => { let s = 0; for (let i = 1; i <= k; i++) s += Math.log(n - k + i) - Math.log(i); return s; }, sign = (a, b) => { const n = a + b, m = Math.max(a, b); let p = 0; for (let k = m; k <= n; k++) p += Math.exp(logC(n, k) - n * Math.LN2); return Math.min(1, 2 * p); };
const tot = { win: 0, loss: 0 };
for (const [name, L] of Object.entries({ stream, novel, names })) {
  const text = L.map((x) => x[1]).join("\n"), got = {}, note = [];
  for (const arm of arms) { const t0 = process.cpuUsage().user; let from = 0;
    if (arm === "vote") { const c = await composeCodec(text, { load: async () => ({ rowsOf: () => [] }) }); got.vote = L.map(([, s]) => c.rowsOf(s).language); note.push("roots " + c.roots.join()); }
    else { const tr = codecTrail(text); got.trail = L.map(([, s]) => { const a = text.indexOf(s, from); from = a + s.length; return sharesIn(tr, a, from)[0]?.code ?? null; }); note.push("priced per word " + (tr.priced / tr.words).toFixed(1) + " of " + tr.codes.length); }
    note.push(arm + " cpu " + ((process.cpuUsage().user - t0) / 1e6).toFixed(1)); }
  const ok = (arm, f = () => true) => { const X = L.map((x, i) => [x, i]).filter(([x]) => f(x)); return X.length ? `${X.filter(([x, i]) => got[arm][i] === x[0]).length}/${X.length}` : "-"; };
  for (const arm of arms) console.log(name.padEnd(7), arm.padEnd(6), "all", ok(arm), ...Object.keys(S).map((c) => c + " " + ok(arm, (x) => x[0] === c))); console.log("       ", note.join(" | "));
  if (arms.length === 2) { let w = 0, l = 0; L.forEach((x, i) => { const v = got.vote[i] === x[0], t = got.trail[i] === x[0]; if (t && !v) w++; if (v && !t) l++; }); tot.win += w; tot.loss += l; console.log("        trail right where vote wrong", w, "| the other way", l, "| p", sign(w, l).toPrecision(2)); }
  if (show) L.map((x, i) => [x, got.trail[i], got.vote?.[i]]).filter(([x, g]) => g !== x[0]).slice(0, show).forEach(([x, g, v]) => console.log("   ", x[0], "->", g, "(vote", v + ")", x[1].slice(0, 110)));
}
if (arms.length === 2) console.log("OVERALL", JSON.stringify(tot), "p", sign(tot.win, tot.loss).toPrecision(2), split ? "HELD-OUT" : "DEV");
