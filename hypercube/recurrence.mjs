// recurrence.mjs — PREREG-RECURRENCE.md, run once. Counts, per holonic layer and core phasepost, the observations the gold UD structure gives, typed by kernel/universal-grammar.js.
// usage: ZENODOTUS=<checkout with native/kernel/universal-grammar.js (the table that places UD categories in the 27 cells)> UD_TREEBANKS=<dir> node hypercube/recurrence.mjs [out.json]
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
const B = new URL("..", import.meta.url).pathname, ZEN = process.env.ZENODOTUS, TB = process.env.UD_TREEBANKS || join(process.env.HOME, "ud-treebanks");
const U = await import(pathToFileURL(join(ZEN, "native/kernel/universal-grammar.js")).href), { GRAMMATICAL_LAYERS: LAYERS } = await import("./layers.js");
const CELLS = ["NUL", "SIG", "INS", "SEG", "CON", "SYN", "DEF", "EVA", "REC"].flatMap((o) => ["Ground", "Figure", "Pattern"].map((g) => `${o}·${g}`));
const REL = { phrase: new Set(["det", "amod", "nummod", "case", "nmod", "compound", "flat", "fixed", "appos", "clf", "acl"]), clause: new Set(["nsubj", "csubj", "obj", "iobj", "obl", "advmod", "aux", "cop", "mark", "expl", "xcomp"]), sentence: new Set(["root", "conj", "advcl", "ccomp", "parataxis", "acl:relcl", "cc"]), discourse: new Set(["discourse", "vocative", "dislocated", "list", "orphan", "reparandum"]) };
const layerOfRel = (d, headDep) => { if (REL.sentence.has(d)) return "sentence"; const b = d.split(":")[0]; if (REL.sentence.has(b)) return "sentence"; for (const L of ["discourse", "clause", "phrase"]) if (REL[L].has(b)) return L; if (b === "punct" && headDep === "root") return "discourse"; return null; };
const cat = new Map();   // "layer|kind|item" -> { layer, kind, item, cell, n }
const bump = (layer, kind, item, a, perLang) => { if (!a || a.form) return false; const k = `${layer}|${kind}|${item}`; const e = cat.get(k) ?? cat.set(k, { layer, kind, item, cell: a.cell, n: 0 }).get(k); e.n++; perLang.set(`${layer}|${a.cell}`, 1); return true; };
const manifest = JSON.parse(readFileSync(join(B, "MANIFEST.json"), "utf8")).filter((m) => m.table === "featctx" && m.status === "released"); const unplaced = {}, outside = {}; const langs = [];
for (const m of manifest) {
  const dir = join(TB, m.treebank), files = readdirSync(dir).filter((f) => f.endsWith(".conllu")), f = files.find((x) => /-test\./.test(x)) ?? files.find((x) => /-dev\./.test(x)); if (!f) continue;
  const perLang = new Map(); let sent = [];
  const flush = () => { const byId = new Map(sent.map((t) => [t.id, t])); for (const t of sent) {
    if (t.feats !== "_") for (const p of t.feats.split("|")) { const [n, v] = p.split("="); for (const x of String(v).split(",")) { const a = U.addressOfFeature(n, x); if (a === null) unplaced[`${n}=${x}`] = (unplaced[`${n}=${x}`] ?? 0) + 1; else bump("morpheme", "feature", `${n}=${x}`, a, perLang); } }
    { const a = U.addressOfUpos(t.upos); if (a === null) unplaced[`UPOS ${t.upos}`] = (unplaced[`UPOS ${t.upos}`] ?? 0) + 1; else bump("word", "upos", t.upos, a, perLang); }
    const L = layerOfRel(t.deprel, byId.get(t.head)?.deprel); if (!L) { outside[t.deprel] = (outside[t.deprel] ?? 0) + 1; continue; }
    const a = U.addressOfRelation(t.deprel) ?? U.addressOfRelation(t.deprel.split(":")[0]); if (a === null) unplaced[`rel ${t.deprel}`] = (unplaced[`rel ${t.deprel}`] ?? 0) + 1; else bump(L, "relation", t.deprel, a, perLang);
  } sent = []; };
  for (const l of readFileSync(join(dir, f), "utf8").split("\n")) { if (l === "") { flush(); continue; } if (l[0] === "#") continue; const c = l.split("\t"); if (!/^\d+$/.test(c[0])) continue; sent.push({ id: +c[0], upos: c[3], feats: c[5], head: +c[6], deprel: c[7] }); } flush();
  langs.push({ code: m.code, treebank: m.treebank, file: f, populated: perLang.size });
}
// the matrix: layer x cell -> witnesses
const M = Object.fromEntries(LAYERS.map((L) => [L, Object.fromEntries(CELLS.map((c) => [c, 0]))])); for (const e of cat.values()) M[e.layer][e.cell] += e.n;
const populated = LAYERS.flatMap((L) => CELLS.filter((c) => M[L][c] > 0).map((c) => `${L}|${c}`)), empty = LAYERS.flatMap((L) => CELLS.filter((c) => M[L][c] === 0).map((c) => `${L}|${c}`));
// H2: the same observed categories, their cells permuted among categories (seeded), layers kept
let seed = 20261201; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
const cats = [...cat.values()], cellList = cats.map((e) => e.cell), null_ = [];
for (let r = 0; r < 1000; r++) { const p = cellList.slice(); for (let i = p.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; } const s = new Set(); cats.forEach((e, i) => s.add(`${e.layer}|${p[i]}`)); null_.push(s.size); }
null_.sort((a, b) => a - b); const q = (x) => null_[Math.floor(x * (null_.length - 1))];
const perCellLayers = Object.fromEntries(CELLS.map((c) => [c, LAYERS.filter((L) => M[L][c] > 0)]));
const out = { prereg: "hypercube/PREREG-RECURRENCE.md", treebanks: langs.length, categories: cats.length, positions: LAYERS.length * CELLS.length, populated: populated.length, empty: empty.length,
  H1: empty.length === 0 ? "supported" : "killed", H2: { real: populated.length, nullMedian: q(0.5), null95: q(0.95), nullMax: null_.at(-1), verdict: populated.length > q(0.95) ? "supported" : populated.length <= q(0.5) ? "killed" : "neither" },
  H3: { killed: CELLS.filter((c) => perCellLayers[c].length < 2), cellsAtOneLayer: CELLS.filter((c) => perCellLayers[c].length === 1).length, cellsAtNoLayer: CELLS.filter((c) => perCellLayers[c].length === 0) },
  populatedByLayer: Object.fromEntries(LAYERS.map((L) => [L, CELLS.filter((c) => M[L][c] > 0).length])), matrix: M, perCellLayers, unplaced, outsideLists: outside, langs };
writeFileSync(process.argv[2] ?? join(B, "hypercube", "RESULT-RECURRENCE.json"), JSON.stringify(out, null, 1));
console.log(JSON.stringify({ treebanks: out.treebanks, categories: out.categories, populated: `${out.populated} of ${out.positions}`, H1: out.H1, H2: out.H2, H3: { cellsPopulatedAtLessThanTwoLayers: out.H3.killed.length, atOneLayer: out.H3.cellsAtOneLayer, atNone: out.H3.cellsAtNoLayer.length }, populatedByLayer: out.populatedByLayer }, null, 1));
