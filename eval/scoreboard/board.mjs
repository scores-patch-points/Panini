#!/usr/bin/env node
// board.mjs: THE BOARD (2026-12-25). One table: every language, every measure, from a run of score.mjs; and, with a second run, the difference beside it.
//   node eval/scoreboard/board.mjs <run> [--base=<run>] [--out=<file.tsv>]
// Numbers are per cent. '*': fewer than 30 cases. '-': the trees mark none. With --base: each gated measure's difference (this run less the base), its 95% interval over 1,000 seeded draws of the
// sentences, and WORSE where the whole interval is below zero. A count of cases stands beside every share in the .tsv, so nothing here is a number without its size.
import fs from "node:fs"; import path from "node:path"; import { MEASURES, SHOWN, load, share, pooled, draws, interval, pct } from "./stats.mjs";
const pos = process.argv.slice(2).filter((a) => !a.startsWith("--")), args = Object.fromEntries(process.argv.slice(2).filter((a) => a.startsWith("--")).map((a) => { const i = a.indexOf("="); return i < 0 ? [a.slice(2), true] : [a.slice(2, i), a.slice(i + 1)]; }));
if (!pos[0]) { console.error("node eval/scoreboard/board.mjs <run> [--base=<run>] [--out=<file.tsv>]"); process.exit(2); }
const run = load(pos[0]), base = args.base ? load(args.base) : null, ALL = [...MEASURES, ...SHOWN], cell = (c, m) => { const s = share(c, m); return s == null ? "-" : pct(s) + (c[m[2]] < 30 ? "*" : ""); };
const rows = [["language", "status", "sentences", ...ALL.flatMap((m) => [m[0], `${m[0]} cases`]), ...(base ? MEASURES.flatMap((m) => [`${m[0]} diff`, `${m[0]} lo`, `${m[0]} hi`, `${m[0]} shown`]) : [])]], worse = [], perLang = [];
for (const [stem, r] of run) { const c = r.counts; if (!c) { rows.push([stem, r.status, 0]); continue; } const row = [stem, r.status, c.sentences, ...ALL.flatMap((m) => [cell(c, m), c[m[2]]])];
  if (base) { const b = base.get(stem); if (b?.counts && b.ids === r.ids) { const d = draws(b, r); perLang.push(d); MEASURES.forEach((m, i) => { const iv = interval([d], i), now = share(c, m), was = share(b.counts, m); if (!iv || now == null || was == null) { row.push("-", "-", "-", ""); return; } const w = iv.hi < 0 ? "WORSE" : iv.lo > 0 ? "better" : ""; if (w === "WORSE") worse.push(`${stem} ${m[0]} ${pct(was)} to ${pct(now)}`); row.push(pct(now - was), pct(iv.lo), pct(iv.hi), w); }); } else row.push(...MEASURES.flatMap(() => ["?", "?", "?", "not the same sentences"])); }
  rows.push(row); }
const T = pooled([...run.values()]), prow = ["POOLED", "", T.sentences, ...ALL.flatMap((m) => [cell(T, m), T[m[2]]])];
if (base) { const TB = pooled([...base.values()].filter((b) => run.get(b.stem)?.counts)); MEASURES.forEach((m, i) => { const iv = interval(perLang, i), now = share(T, m), was = share(TB, m); if (!iv || now == null || was == null) { prow.push("-", "-", "-", ""); return; } prow.push(pct(now - was), pct(iv.lo), pct(iv.hi), iv.hi < 0 ? "WORSE" : iv.lo > 0 ? "better" : ""); }); }
rows.push(prow);
if (args.out) fs.writeFileSync(path.resolve(args.out), rows.map((r) => r.join("\t")).join("\n") + "\n");
const show = MEASURES.map((m) => m[0]), head = ["language", "sentences", ...show], line = (r) => [r[0], r[2], ...show.map((n) => r[rows[0].indexOf(n)] ?? "")].join(" | ");
console.log(head.join(" | ")); console.log(head.map(() => "---").join(" | ")); for (const r of rows.slice(1)) console.log(line(r));
// where to look next: the largest cells, a language by the first stage that fails in a sentence, by sentences lost there
{ const ST = [["cut", "firstCut"], ["class", "firstClass"], ["tie", "firstTie"], ["features", "firstFeats"]], cells = []; for (const [stem, r] of run) if (r.counts) for (const [name, f] of ST) cells.push([stem, name, r.counts[f], r.counts.sentences]);
  cells.sort((a, b) => b[2] / b[3] - a[2] / a[3] || b[2] - a[2]); console.log(`\nfirst stage that fails, pooled (sentences): ${ST.map(([n, f]) => `${n} ${T[f]}`).join(", ")}, none ${T.clean}, of ${T.sentences}`);
  console.log(`largest cells (language, stage: share of its sentences that first fail there; 30 sentences or more): ${cells.filter((c) => c[3] >= 30).slice(0, 15).map((c) => `${c[0]} ${c[1]} ${pct(c[2] / c[3])}`).join("; ")}`); }
if (base) { console.log(`\npooled difference (this run less the base), per cent, with its 95% interval:`); MEASURES.forEach((m) => { const i = rows[0].indexOf(`${m[0]} diff`); console.log(`  ${m[0]}: ${prow[i]} [${prow[i + 1]}, ${prow[i + 2]}] ${prow[i + 3]}`); }); console.log(`shown worse (language, measure): ${worse.length ? worse.join("; ") : "none"}`); }
