// panini-eva.mjs — PREREG-PANINI-EVA.md, run once. Counts witnesses of the rows of panini-typing-eva.json (sha256 in the preregistration) over the TEST split (dev when none) of the 38 Panini treebanks.
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";
const B = new URL("..", import.meta.url).pathname, TB = process.env.UD_TREEBANKS;
const bytes = readFileSync(join(B, "hypercube", "panini-typing-eva.json")), sha = createHash("sha256").update(bytes).digest("hex");
if (sha !== "5ec8895318974f4819d879a1b9b6db954a9ec39ec1e5a65ff627610e019f9302") throw new Error(`the frozen EVA rows changed (${sha})`);
const typing = JSON.parse(bytes); const base = (d) => String(d).split(":")[0];
const feat = (f, n) => { if (!f || f === "_") return null; for (const p of f.split("|")) { const i = p.indexOf("="); if (p.slice(0, i) === n) return p.slice(i + 1); } return null; };
const has = (f, n, vals) => { const v = feat(f, n); return v ? v.split(",").some((x) => vals.includes(x)) : false; };
const QMARKS = new Set(["?", "？", "؟"]), GREEK = /[Ͱ-Ͽἀ-῿]/;
const W = {}, byLang = {}, abs = { Abs: 0 }; const bump = (code, key, n = 1) => { W[key] = (W[key] ?? 0) + n; (byLang[key] ??= {})[code] = (byLang[key][code] ?? 0) + n; };
const manifest = JSON.parse(readFileSync(join(B, "MANIFEST.json"), "utf8")).filter((m) => m.table === "featctx" && m.status === "released");
function sentences(file) { const out = []; let cur = { toks: [], text: "" }; for (const l of readFileSync(file, "utf8").split("\n")) { if (l === "") { if (cur.toks.length) out.push(cur); cur = { toks: [], text: "" }; continue; } if (l.startsWith("# text = ")) { cur.text = l.slice(9); continue; } if (l[0] === "#") continue; const c = l.split("\t"); if (!/^\d+$/.test(c[0])) continue; cur.toks.push({ id: +c[0], form: c[1], lemma: c[2], upos: c[3], feats: c[5], head: +c[6], deprel: c[7] }); } if (cur.toks.length) out.push(cur); return out; }
for (const m of manifest) {
  const dir = join(TB, m.treebank), files = readdirSync(dir).filter((f) => f.endsWith(".conllu")), f = files.find((x) => /-test\./.test(x)) ?? files.find((x) => /-dev\./.test(x));
  for (const s of sentences(join(dir, f))) {
    for (const t of s.toks) {
      const aff = t.lemma && t.lemma !== "_" && t.form.toLowerCase() !== t.lemma.toLowerCase();
      if (aff && has(t.feats, "Degree", ["Pos", "Equ"])) bump(m.code, "morpheme|Ground");
      if (aff && has(t.feats, "Degree", ["Cmp"])) bump(m.code, "morpheme|Figure");
      if (aff && has(t.feats, "Degree", ["Sup"])) bump(m.code, "morpheme|Pattern");
      if (aff && has(t.feats, "Degree", ["Abs"])) abs.Abs++;
      if (has(t.feats, "Polarity", ["Pos"])) bump(m.code, "word|Ground");
      if (has(t.feats, "Polarity", ["Neg"])) bump(m.code, "word|Figure");
      if (["advcl:cmp", "obl:cmp", "nmod:cmp"].includes(t.deprel)) bump(m.code, "phrase|Ground");
      if (t.upos === "INTJ" && feat(t.feats, "Polarity")) bump(m.code, "discourse|Pattern");
      if (["advmod", "amod"].includes(base(t.deprel)) && has(t.feats, "Degree", ["Cmp"])) bump(m.code, "clause|Figure");
      if (["advmod", "amod"].includes(base(t.deprel)) && has(t.feats, "Degree", ["Sup"])) bump(m.code, "clause|Pattern");
    }
    const last = [...s.text.trim()].pop(); if (QMARKS.has(last) || (last === ";" && GREEK.test(s.text)) || s.toks.some((t) => has(t.feats, "PronType", ["Int"]))) bump(m.code, "sentence|Figure");
  }
}
const rows = typing.rows.map((r) => ({ layer: r.layer, grain: r.grain, status: r.status, category: r.category, witnesses: W[`${r.layer}|${r.grain}`] ?? 0, languages: Object.keys(byLang[`${r.layer}|${r.grain}`] ?? {}).length }));
const reported = typing.reported.map((r) => ({ layer: r.layer, grain: r.grain, witnesses: W[`${r.layer}|${r.grain}`] ?? 0, languages: Object.keys(byLang[`${r.layer}|${r.grain}`] ?? {}).length }));
const filled = rows.filter((r) => r.witnesses > 0), emptyObs = rows.filter((r) => r.status === "observable" && r.witnesses === 0);
const layers = ["clause", ...new Set(filled.map((r) => r.layer))].filter((x, i, a) => a.indexOf(x) === i);
const out = { prereg: "hypercube/PREREG-PANINI-EVA.md", typingSha256: sha, treebanks: manifest.length, positions: 15, withObservable: rows.filter((r) => r.status === "observable").length, filled: filled.length, emptyThoughObservable: emptyObs.map((r) => `${r.layer}|${r.grain}`), noObservable: rows.filter((r) => r.status !== "observable").length, H1: emptyObs.length === 0 ? "supported" : "killed", layersWithEVA: layers, absUnassigned: abs.Abs, rows, reported, byLanguage: byLang };
writeFileSync(join(B, "hypercube", "RESULT-PANINI-EVA.json"), JSON.stringify(out, null, 1));
console.log(JSON.stringify({ filled: `${out.filled} of ${out.withObservable} with an observable (of 15)`, emptyThoughObservable: out.emptyThoughObservable, H1: out.H1, layersWithEVA: out.layersWithEVA, absUnassigned: out.absUnassigned, rows: rows.filter((r) => r.status === "observable").map((r) => `${r.layer}|${r.grain}: ${r.witnesses} in ${r.languages} languages`), reported: reported.map((r) => `${r.layer}|${r.grain}: ${r.witnesses} in ${r.languages}`) }, null, 1));
