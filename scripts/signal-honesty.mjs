#!/usr/bin/env node
// signal-honesty.mjs: DOES A SIGNAL TELL THE TRUTH (2026-12-25). Joins the accusations scripts/signals.mjs logged with the board's scores of the same sentences against trees, and asks of each signal:
// are accused sentences wrong more often than unaccused sentences of the same language and the same length.
//   node scripts/signal-honesty.mjs --run=<name>:<signals folder>:<board scores folder> [--run=…] --out=<folder>
//   one --run per set of priors (published, local). Writes <out>/HONESTY-<name>.tsv for each, and <out>/HONEST.tsv (what the loop may use: honest under every run handed in).
// WRONG (from the board's per-sentence counts, the one judge): the reader's root is not the trees' root, or a subject of the trees is not read as subject of the same word.
// LENGTH: the words the reader cut, marks left out (the signals' own count: it exists for text without trees too).
// RATIO: the Mantel-Haenszel risk ratio over strata of one language and one exact length: sum(accused and wrong x unaccused / size) over sum(unaccused and wrong x accused / size).
//   A stratum with no accused or no unaccused sentence adds nothing. No ratio where the lower sum is zero.
// DEALT CONTROL: within each language the accusations are shuffled among that language's sentences, DEALS times by seed; the ratio is computed again. The line a real ratio must be above is
//   the 99th percentile of the dealt ratios (the 198th of 200 in rising order). A dealt ratio that cannot be computed counts as endless, against the signal.
// A signal PASSES when its ratio is BAR or more and above that line. BAR (2.0), DEALS (200) and the 99th are typed lines from the plan of 2026-12-25, declared so: they were fixed before any score.
// It reads numbers only and writes numbers only. It labels no sentence and writes no table the reader reads.
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
export const SEED = 20261225, DEALS = 200, BAR = 2.0, LINE = 0.99;
export function rng(seed) { let x = seed >>> 0; return () => (x = (Math.imul(x, 1664525) + 1013904223) >>> 0) / 4294967296; }
export function shuffle(a, rnd) { const o = a.slice(); for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } return o; }
export const seedOf = (stem, k = 0, d = 0) => { let h = SEED; for (const ch of `${stem}\t${k}\t${d}`) h = (Math.imul(h, 31) + ch.codePointAt(0)) >>> 0; return h; };
/** one language's two sums: accused, wrong, length are arrays over its sentences. -> { up, down } (the ratio is up / down, over one language or several added) */
export function sums(accused, wrong, length) { const strata = new Map(); for (let i = 0; i < accused.length; i++) { const s = strata.get(length[i]) ?? strata.set(length[i], [0, 0, 0, 0]).get(length[i]); s[0]++; if (accused[i]) { s[1]++; if (wrong[i]) s[2]++; } else if (wrong[i]) s[3]++; }
  let up = 0, down = 0; for (const [n, n1, a, c] of strata.values()) { const n0 = n - n1; if (!n1 || !n0) continue; up += (a * n0) / n; down += (c * n1) / n; } return { up, down }; }
export const ratioOf = ({ up, down }) => (down > 0 ? up / down : null);
/** the line: the value at LINE of the dealt ratios in rising order (null counts as endless) */
export const lineOf = (dealt) => { const d = dealt.map((x) => (x == null ? Infinity : x)).sort((a, b) => a - b); return d[Math.min(d.length - 1, Math.floor(LINE * d.length) - 1)]; };
export const passes = (ratio, line) => ratio != null && ratio >= BAR && ratio > line;
/** one signal over several languages: langs = [{ stem, accused, wrong, length }], k = the signal's number. -> pooled and per-language ratio, line, counts */
export function honesty(langs, k, { deals = DEALS } = {}) {
  const real = langs.map((L) => sums(L.accused, L.wrong, L.length)), dealt = langs.map((L) => Array.from({ length: deals }, (_, d) => sums(shuffle(L.accused, rng(seedOf(L.stem, k, d))), L.wrong, L.length)));
  const add = (list) => list.reduce((a, x) => ({ up: a.up + x.up, down: a.down + x.down }), { up: 0, down: 0 }), count = (L) => { let acc = 0, accW = 0, un = 0, unW = 0; for (let i = 0; i < L.accused.length; i++) { if (L.accused[i]) { acc++; if (L.wrong[i]) accW++; } else { un++; if (L.wrong[i]) unW++; } } return { acc, accW, un, unW }; };
  const row = (stem, r, ds, c) => { const ratio = ratioOf(r), list = ds.map(ratioOf), line = lineOf(list), fin = list.filter((x) => x != null).sort((a, b) => a - b); return { stem, ...c, ratio, line, dealtMiddle: fin.length ? fin[Math.floor(fin.length / 2)] : null, passes: passes(ratio, line) }; };
  const each = langs.map((L, i) => row(L.stem, real[i], dealt[i], count(L))), all = langs.map(count).reduce((a, c) => ({ acc: a.acc + c.acc, accW: a.accW + c.accW, un: a.un + c.un, unW: a.unW + c.unW }), { acc: 0, accW: 0, un: 0, unW: 0 });
  return { pooled: row("ALL", add(real), Array.from({ length: deals }, (_, d) => add(dealt.map((x) => x[d]))), all), each }; }

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const runs = process.argv.slice(2).filter((a) => a.startsWith("--run=")).map((a) => { const [name, signals, scores] = a.slice(6).split(":"); return { name, signals, scores }; }), out = process.argv.slice(2).find((a) => a.startsWith("--out="))?.slice(6);
  if (!runs.length || !out || runs.some((r) => !r.name || !r.signals || !r.scores)) { console.error("node scripts/signal-honesty.mjs --run=<name>:<signals folder>:<board scores folder> [--run=…] --out=<folder>"); process.exit(2); }
  fs.mkdirSync(out, { recursive: true }); const f2 = (x) => (x == null ? "-" : x === Infinity ? "endless" : x.toFixed(2)), pc = (a, b) => (b ? ((100 * a) / b).toFixed(1) : "-"), verdicts = new Map(), pooledBy = {}; let SIGNALS = null;
  for (const run of runs) { const langs = [], left = [];
    for (const f of fs.readdirSync(run.signals).filter((x) => x.endsWith(".json") && x !== "RUN.json").sort()) { const s = JSON.parse(fs.readFileSync(path.join(run.signals, f), "utf8")), bf = path.join(run.scores, f); if (!s.per) { left.push(`${s.stem}: ${s.status}`); continue; } if (!fs.existsSync(bf)) { left.push(`${s.stem}: no board score`); continue; }
      const b = JSON.parse(fs.readFileSync(bf, "utf8")); if (!b.per || b.ids !== s.ids || b.per.length !== s.per.length) { left.push(`${s.stem}: the board's sentences are not these (${b.per?.length ?? 0} there, ${s.per.length} here)`); continue; }
      const F = ["sentences", "err", "cleanedDiffers", "words", "found", "upos", "uposDealt", "feats", "uas", "uasDealt", "las", "subj", "subjOK", "sysSubj", "sysSubjOK", "sentWithSubj", "sentNoSysSubj", "root", "rootOK"], at = (n) => F.indexOf(n);   // the board's first counts, in its order (eval/scoreboard/stats.mjs FIELDS)
      SIGNALS ??= s.fields.filter((x, i) => i > 1 && !x.endsWith("Can")); const col = (n) => s.fields.indexOf(n);
      langs.push({ stem: s.stem, wrong: b.per.map((r) => +(r[at("rootOK")] < r[at("root")] || r[at("subjOK")] < r[at("subj")])), length: s.per.map((r) => r[col("words")]), per: s.per, col }); }
    const lines = [["stem", "signal", "sentences", "can speak", "accused", "accused wrong", "% wrong", "unaccused", "unaccused wrong", "% wrong", "ratio (same language, same length)", `dealt ${LINE * 100}th of ${DEALS}`, "dealt middle", `passes (ratio >= ${BAR.toFixed(1)} and above the dealt line)`]]; pooledBy[run.name] = {};
    SIGNALS.forEach((sig, k) => { const data = langs.map((L) => ({ stem: L.stem, accused: L.per.map((r) => r[L.col(sig)]), wrong: L.wrong, length: L.length })), H = honesty(data, k), can = (L) => L.per.reduce((a, r) => a + r[L.col(`${sig}Can`)], 0);
      const put = (r, n, c) => lines.push([r.stem, sig, n, c, r.acc, r.accW, pc(r.accW, r.acc), r.un, r.unW, pc(r.unW, r.un), f2(r.ratio), f2(r.line), f2(r.dealtMiddle), r.passes ? "yes" : "no"]);
      put(H.pooled, langs.reduce((a, L) => a + L.per.length, 0), langs.reduce((a, L) => a + can(L), 0)); H.each.forEach((r, i) => { put(r, langs[i].per.length, can(langs[i])); const key = `${r.stem}\t${sig}`; (verdicts.get(key) ?? verdicts.set(key, {}).get(key))[run.name] = r; }); pooledBy[run.name][sig] = H.pooled; });
    fs.writeFileSync(path.join(out, `HONESTY-${run.name}.tsv`), `# honesty of each signal against select trees, priors: ${run.name}; ${langs.length} languages, ${langs.reduce((a, L) => a + L.per.length, 0)} sentences; seed ${SEED}; made by scripts/signal-honesty.mjs${left.length ? `; left out: ${left.join("; ")}` : ""}\n` + lines.map((l) => l.join("\t")).join("\n") + "\n");
    console.log(`\n${run.name}: ${langs.length} languages, ${langs.reduce((a, L) => a + L.per.length, 0)} sentences${left.length ? `; left out: ${left.join("; ")}` : ""}`); for (const sig of SIGNALS) { const r = pooledBy[run.name][sig]; console.log(`  ${sig.padEnd(11)} accused ${String(r.acc).padStart(6)} (${pc(r.accW, r.acc)}% wrong)  unaccused ${String(r.un).padStart(6)} (${pc(r.unW, r.un)}% wrong)  ratio ${f2(r.ratio)}  dealt line ${f2(r.line)}  ${r.passes ? "PASSES" : "does not pass"}`); } }
  // what the loop may use: a signal for a language, honest under every run handed in
  const names = runs.map((r) => r.name), rows = [["stem", "signal", ...names.map((n) => `ratio ${n}`), ...names.map((n) => `dealt line ${n}`), "shown honest (every priors)"]]; let honest = 0;
  for (const [key, v] of [...verdicts].sort((a, b) => (a[0] < b[0] ? -1 : 1))) { const ok = names.every((n) => v[n]?.passes); if (ok) honest++; rows.push([...key.split("\t"), ...names.map((n) => f2(v[n]?.ratio)), ...names.map((n) => f2(v[n]?.line)), ok ? "yes" : "no"]); }
  fs.writeFileSync(path.join(out, "HONEST.tsv"), `# where the loop may let a signal point at sentences: the language's own ratio is ${BAR.toFixed(1)} or more and above its dealt line, under ${names.join(" and ")} priors. A signal never labels. Made by scripts/signal-honesty.mjs, seed ${SEED}\n` + rows.map((l) => l.join("\t")).join("\n") + "\n");
  const passing = SIGNALS.filter((sig) => names.every((n) => pooledBy[n][sig].passes));
  console.log(`\nsignals passing pooled under ${names.join(" and ")}: ${passing.length} of ${SIGNALS.length}${passing.length ? ` (${passing.join(", ")})` : ""}. The mark asks 3 of 5: ${passing.length >= 3 ? "MET" : "MISSED"}.\nlanguage-by-signal cells shown honest: ${honest} of ${rows.length - 1}`);
}
