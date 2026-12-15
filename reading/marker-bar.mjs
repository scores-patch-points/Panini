// marker-bar.mjs — A STRICTER BAR FOR A MARKER TABLE, judged marker by marker against the same sentences in English The bar: an entry is kept only if, on one half
// of the pairs, it agrees more than with the marker removed, no other single role agrees more, and it beats the 95th percentile of misaligned pairs.
//   env: ZENODOTUS (a checkout), UD_TREEBANKS (the treebank folder), PRIORS (the priors folder the English reading uses)
//   node marker-bar.mjs <stem> <target PUD .conllu> <vibhakti.json> <out.json>
import fs from "node:fs"; import path from "node:path"; import { pathToFileURL } from "node:url";
const need = (k) => { const v = process.env[k]; if (!v) throw new Error(`set ${k}`); return v; };
const at = (f) => import(pathToFileURL(path.join(need("ZENODOTUS"), f)).href);
const { karakaRows, KARAKAS } = await import("../reader/adapters/text/karaka-total.mjs"), { setPriorSource, priorJson } = await import("../reader/the-fold/prior-source.mjs");
const [stem, file, tableFile, out] = process.argv.slice(2), priors = need("PRIORS"), TABLE = `vibhakti-${stem}.json`;
const ALPHA = 0.05, NULLS = 200, SEEDS = 10;   // typed in: the repository's rule for every null; the draws; the planted-error seeds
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
const V = JSON.parse(fs.readFileSync(tableFile, "utf8"));
const rng = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let x = a; x = Math.imul(x ^ (x >>> 15), x | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; };
const holds = (m, rows) => rows.some((r) => r.deprel === "case" && String(r.lemma).toLowerCase() === m);
/** judge(table) -> the markers whose own entry clears the bar on the choosing half */
function judge(table) {
  const kept = [], seen = [];
  for (const [m, list] of Object.entries(table.case)) {
    const mine = choose.filter((id) => holds(m, tgRows.get(id))); if (!mine.length) continue; seen.push(m);
    const hits = (entry) => { const c = { ...table.case }; if (entry) c[m] = entry; else delete c[m]; return score(bagsFor({ ...table, case: c }, mine), mine).hit; };
    const own = bagsFor(table, mine), h = score(own, mine).hit;
    if (h <= hits(null)) continue;
    if (ROLES.some((r) => !(list.length === 1 && list[0] === r) && hits([r]) > h)) continue;
    const rand = rng(1), nulls = [];
    for (let k = 0; k < NULLS; k++) { const other = mine.map(() => choose[Math.floor(rand() * choose.length)]); nulls.push(score(own, mine, other).hit); }
    nulls.sort((a, b) => a - b); if (h > nulls[Math.min(NULLS - 1, Math.floor((1 - ALPHA) * NULLS))]) kept.push(m);
  }
  return { kept, seen };
}
const only = (table, kept) => ({ ...table, case: Object.fromEntries(Object.entries(table.case).filter(([m]) => kept.includes(m))) });
const real = judge(V);
const onTest = (t) => score(bagsFor(t, test), test);
const planted = { plantedSeen: 0, plantedRejected: 0, otherSeen: 0, otherRejected: 0 };
for (let seed = 1; seed <= SEEDS; seed++) {
  const rand = rng(1000 + seed), keys = Object.keys(V.case).map((k) => [rand(), k]).sort((a, b) => a[0] - b[0]).map((x) => x[1]), bad = keys.slice(0, Math.floor(keys.length / 2));
  const c = { ...V.case }; for (const m of bad) { const wrong = ROLES.filter((r) => !V.case[m].includes(r)); c[m] = [wrong[Math.floor(rand() * wrong.length)]]; }
  const j = judge({ ...V, case: c });
  for (const m of j.seen) { const p = bad.includes(m), rejected = !j.kept.includes(m); planted[p ? "plantedSeen" : "otherSeen"]++; if (rejected) planted[p ? "plantedRejected" : "otherRejected"]++; }
}
const result = { stem, pairs: ids.length, entries: Object.keys(V.case).length, judged: real.seen.length, kept: real.kept, planted,
  test: { none: onTest({ ...V, case: {} }), full: onTest(V), filtered: onTest(only(V, real.kept)) } };
fs.writeFileSync(out, JSON.stringify(result, null, 1));
console.log(`${stem}: judged ${real.seen.length} kept ${real.kept.length} [${real.kept.join(" ")}]`);
for (const k of ["none", "full", "filtered"]) { const s = result.test[k]; console.log(`  test ${k.padEnd(9)} F1 ${s.f1.toFixed(3)} precision ${s.precision.toFixed(3)} recall ${s.recall.toFixed(3)}`); }
console.log(`  planted rejected ${planted.plantedRejected}/${planted.plantedSeen}; unplanted rejected ${planted.otherRejected}/${planted.otherSeen}`);
