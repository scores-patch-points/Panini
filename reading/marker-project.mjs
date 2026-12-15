// marker-project.mjs — A LANGUAGE'S MARKER ROLES, LEARNED FROM THE SAME SENTENCES IN ENGLISH (UD PUD). For every adposition the language attaches by `case` to
// an oblique, each oblique kāraka is tried for it alone on half the sentence pairs; the one that agrees most with the English reading is kept only if it
// clears the marker bar (better than no entry; above the 95th percentile of misaligned pairs), and the table is tested on the other half. No dictionary and
// no word list. English is giver and grader on different sentences: agreement is not correctness. A marker the reader already holds stays as it is.
//   env: ZENODOTUS, UD_TREEBANKS, PRIORS;  node marker-project.mjs <stem> <target PUD .conllu> <out.json> [another vibhakti.json to compare] ; SAMPLE=n prints n roles
import fs from "node:fs"; import path from "node:path"; import { pathToFileURL } from "node:url";
const need = (k) => { const v = process.env[k]; if (!v) throw new Error(`set ${k}`); return v; };
const at = (f) => import(pathToFileURL(path.join(need("ZENODOTUS"), f)).href);
const { karakaRows, KARAKAS } = await import("../reader/adapters/text/karaka-total.mjs"), { setPriorSource, priorJson } = await import("../reader/the-fold/prior-source.mjs");
const [stem, file, out, otherFile] = process.argv.slice(2), priors = need("PRIORS"), TABLE = `vibhakti-${stem}.json`;
const ALPHA = 0.05, NULLS = 200, SEEDS = 10;   // typed in: the repository's rule for every null; the draws
// what the reader holds of this language from any of its other homes is looked up first, as it stands, so that only the judged table differs
const standing = new Map([`marker-table-${stem}.json`, `noun-kinds-${stem}.json`].map((n) => [n, priorJson(n) ?? null]));
const disk = (name) => { if (standing.get(name)) return standing.get(name); try { return JSON.parse(fs.readFileSync(path.join(priors, name), "utf8")); } catch { return null; } };
const use = (table) => setPriorSource({ read: (name) => (name === TABLE ? table : disk(name)), list: () => fs.readdirSync(priors) });
const ROLES = KARAKAS.filter((k) => k !== "kartṛ" && k !== "karman"), base = (d) => String(d).split(":")[0];
const sentences = (f) => new Map(fs.readFileSync(f, "utf8").split("\n\n").flatMap((b) => { const id = b.match(/# sent_id = (\S+)/)?.[1]; if (!id) return []; const rows = b.split("\n").filter((l) => l && l[0] !== "#").map((l) => l.split("\t")).filter((x) => /^\d+$/.test(x[0])).map((x) => ({ id: +x[0], form: x[1], lemma: x[2], upos: x[3], xpos: x[4], feats: x[5], head: +x[6], deprel: base(x[7]) })); return [[id, rows]]; }));
const bag = (rows, s) => karakaRows(rows, { stem: s }).filter((r) => r.deprel === "obl").map((r) => r.karaka).filter((k) => ROLES.includes(k));
const T = need("UD_TREEBANKS");
const enRows = sentences(path.join(T, "UD_English-PUD", "en_pud-ud-test.conllu")), tgRows = sentences(file);
use(null); const EN = new Map([...enRows].map(([id, r]) => [id, bag(r, "eng")]));
const ids = [...tgRows.keys()].filter((i) => EN.has(i)), choose = ids.filter((_, i) => i % 2 === 1), test = ids.filter((_, i) => i % 2 === 0);
const common = (a, b) => { const left = [...b]; let h = 0; for (const x of a) { const j = left.indexOf(x); if (j >= 0) { left.splice(j, 1); h++; } } return h; };
const score = (bags, list, english) => { let hit = 0, t = 0, e = 0; list.forEach((id, i) => { const a = bags.get(id), b = EN.get((english ?? list)[i]); hit += common(a, b); t += a.length; e += b.length; }); const p = t ? hit / t : 0, r = e ? hit / e : 0; return { precision: p, recall: r, f1: p + r ? (2 * p * r) / (p + r) : 0, hit, roles: t }; };
const bagsFor = (table, list) => { use(table); return new Map(list.map((id) => [id, bag(tgRows.get(id), stem)])); };
const rng = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let x = a; x = Math.imul(x ^ (x >>> 15), x | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; };
const markerOf = (rows, id) => rows.find((r) => r.head === id && r.deprel === "case" && r.upos === "ADP");
const markers = new Map();
for (const id of choose) for (const r of tgRows.get(id)) if (r.deprel === "obl") { const m = markerOf(tgRows.get(id), r.id); if (m) { const k = String(m.lemma).toLowerCase(); (markers.get(k) ?? markers.set(k, new Set()).get(k)).add(id); } }
const table = (entries) => ({ schema: "Vibhakti@1", language: stem, case: entries, mark: {} });
const learned = {};
for (const [m, set] of markers) {
  const mine = [...set], none = score(bagsFor(table({}), mine), mine).hit;
  let best = null; for (const r of ROLES) { const b = bagsFor(table({ [m]: [r] }), mine), h = score(b, mine).hit; if (!best || h > best.h) best = { r, h, b }; }
  if (best.h <= none) continue;
  const rand = rng(1), nulls = [];
  for (let k = 0; k < NULLS; k++) nulls.push(score(best.b, mine, mine.map(() => choose[Math.floor(rand() * choose.length)])).hit);
  nulls.sort((a, b) => a - b); if (best.h > nulls[Math.min(NULLS - 1, Math.floor((1 - ALPHA) * NULLS))]) learned[m] = [best.r];
}
const onTest = (t) => score(bagsFor(t, test), test);
const other = otherFile ? JSON.parse(fs.readFileSync(otherFile, "utf8")) : null;
const result = { stem, pairs: ids.length, markersMet: markers.size, learned, test: { none: onTest(table({})), learned: onTest(table(learned)), ...(other ? { other: onTest(other) } : {}) } };
fs.writeFileSync(out, JSON.stringify({ ...table(learned), standing: "candidate: learned from translated sentences against the English reading; agreement, not gold", measured: result }, null, 1));
console.log(`${stem}: ${markers.size} markers met, ${Object.keys(learned).length} learned: ${Object.entries(learned).map(([m, [r]]) => `${m}=${r}`).join(" ")}`);
for (const [k, s] of Object.entries(result.test)) console.log(`  test ${k.padEnd(8)} F1 ${s.f1.toFixed(3)} precision ${s.precision.toFixed(3)} recall ${s.recall.toFixed(3)}`);
if (process.env.SAMPLE) {
  use(table(learned)); const found = [];
  for (const id of test) { const rows = tgRows.get(id); for (const r of karakaRows(rows, { stem })) if (r.deprel === "obl" && r.karaka) { const m = markerOf(rows, r.id); if (m && learned[String(m.lemma).toLowerCase()]) found.push(`${r.karaka} | ${m.form} ${r.form} <- ${rows.find((x) => x.id === r.head)?.form} | ${rows.map((x) => x.form).join(" ").slice(0, 110)}`); } }
  const n = +process.env.SAMPLE; for (let i = 0; i < n && found.length; i++) console.log(`  ${i + 1} ${found[Math.floor(((i + 0.5) * found.length) / n)]}`);
}
