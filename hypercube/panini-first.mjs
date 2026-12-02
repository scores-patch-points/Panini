// panini-first.mjs — PREREG-PANINI-FIRST.md, run once. Counts witnesses of the 34 observables of panini-typing.json (sha256 in the preregistration) over the TEST split (dev when none) of the 38 Panini treebanks.
// usage: ZENODOTUS=<checkout with native/adapters/text/karaka-total.mjs> UD_TREEBANKS=<dir> node hypercube/panini-first.mjs
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
const B = new URL("..", import.meta.url).pathname, ZEN = process.env.ZENODOTUS, TB = process.env.UD_TREEBANKS;
const typingBytes = readFileSync(join(B, "hypercube", "panini-typing.json")); const sha = createHash("sha256").update(typingBytes).digest("hex");
if (sha !== "145e92bf7d0213e6149ddc72fd0dc1ed364d814a701ea5af0e4ba70774478d49") throw new Error(`the frozen table changed (sha256 ${sha})`);
const typing = JSON.parse(typingBytes); const { karakaRows } = await import(pathToFileURL(join(ZEN, "native/adapters/text/karaka-total.mjs")).href);
const LAYERS = ["morpheme", "word", "phrase", "clause", "sentence", "discourse"], OPS = ["NUL", "SIG", "INS", "SEG", "CON", "SYN", "DEF", "EVA", "REC"];
const base = (d) => String(d).split(":")[0], feat = (f, n) => { if (!f || f === "_") return null; for (const p of f.split("|")) { const i = p.indexOf("="); if (p.slice(0, i) === n) return p.slice(i + 1); } return null; };
const hasVal = (f, n, vals) => { const v = feat(f, n); return v ? v.split(",").some((x) => vals.includes(x)) : false; };
const letters = (s) => Array.from(String(s).toLowerCase()).filter((c) => /[\p{L}\p{M}]/u.test(c));
const msDiff = (a, b) => { const m = new Map(); for (const c of b) m.set(c, (m.get(c) ?? 0) + 1); let d = 0; for (const c of a) { const n = m.get(c) ?? 0; if (n > 0) m.set(c, n - 1); else d++; } return d; };
const NOM = new Set(["NOUN", "PROPN", "ADJ", "PRON", "NUM"]), NOMN = new Set(["NOUN", "PROPN"]), CLAUSAL = new Set(["advcl", "ccomp", "acl", "csubj", "parataxis"]), CORE = new Set(["nsubj", "csubj", "obj", "iobj", "obl", "ccomp", "xcomp"]);
function sentences(file) {
  const out = []; let cur = { toks: [], mwt: 0, empty: 0, newdoc: false }; const flush = () => { if (cur.toks.length) out.push(cur); cur = { toks: [], mwt: 0, empty: 0, newdoc: false }; };
  for (const l of readFileSync(file, "utf8").split("\n")) {
    if (l === "") { flush(); continue; } if (l[0] === "#") { if (/^#\s*(newpar|newdoc)\b/.test(l)) cur.newdoc = true; continue; }
    const c = l.split("\t"); if (/^\d+-\d+$/.test(c[0])) { cur.mwt++; continue; } if (/^\d+\.\d+$/.test(c[0])) { cur.empty++; continue; } if (!/^\d+$/.test(c[0])) continue;
    cur.toks.push({ id: +c[0], form: c[1], lemma: c[2], upos: c[3], feats: c[5], head: +c[6], deprel: c[7] });
  } flush(); return out;
}
const W = {}; const bump = (layer, op, n = 1) => { if (n) W[`${layer}|${op}`] = (W[`${layer}|${op}`] ?? 0) + n; };
const perLang = [], manifest = JSON.parse(readFileSync(join(B, "MANIFEST.json"), "utf8")).filter((m) => m.table === "featctx" && m.status === "released");
for (const m of manifest) {
  const dir = join(TB, m.treebank), files = readdirSync(dir).filter((f) => f.endsWith(".conllu")), f = files.find((x) => /-test\./.test(x)) ?? files.find((x) => /-dev\./.test(x)); const S = sentences(join(dir, f)); const before = { ...W };
  for (const s of S) {
    const T = s.toks, by = new Map(T.map((t) => [t.id, t])), kids = new Map(); for (const t of T) { (kids.get(t.head) ?? kids.set(t.head, []).get(t.head)).push(t); }
    const ch = (t) => kids.get(t.id) ?? [], hasKid = (t, rels) => ch(t).some((k) => rels.includes(base(k.deprel))), desc = (t) => { const o = []; const st = [...ch(t)]; while (st.length) { const x = st.pop(); o.push(x); st.push(...ch(x)); } return o; };
    // morpheme
    bump("morpheme", "SEG", s.mwt);
    for (const t of T) {
      const lem = t.lemma && t.lemma !== "_" ? t.lemma : null, F = letters(t.form), L = lem ? letters(lem) : [];
      if (lem && t.form.toLowerCase() !== lem.toLowerCase()) bump("morpheme", "SIG");
      if (L.length && msDiff(L, F) > 0) bump("morpheme", "NUL");
      if (L.length && F.length > L.length && F.slice(0, L.length).join("") !== L.join("")) bump("morpheme", "INS");
      if (hasVal(t.feats, "VerbForm", ["Part", "Conv", "Ger", "Gdv", "Vnoun", "Sup", "Inf"])) bump("morpheme", "SYN");
      const h = by.get(t.head); if (h) for (const n of ["Case", "Number", "Gender"]) { const a = feat(t.feats, n), b = feat(h.feats, n); if (a && b && a.split(",").some((x) => b.split(",").includes(x))) { bump("morpheme", "CON"); break; } }
      // word
      if ((["NOUN", "PROPN", "ADJ", "PRON", "NUM", "DET"].includes(t.upos) && feat(t.feats, "Case")) || (["VERB", "AUX"].includes(t.upos) && (feat(t.feats, "Person") || feat(t.feats, "Tense")))) bump("word", "SIG");
      if (base(t.deprel) === "root" && NOM.has(t.upos) && !hasKid(t, ["cop"])) bump("word", "NUL");
      if (hasVal(t.feats, "VerbForm", ["Fin"]) && !hasKid(t, ["nsubj", "csubj", "expl"])) bump("word", "NUL");
      if (t.upos === "PART" || t.upos === "INTJ" || (t.upos === "ADV" && (!t.feats || t.feats === "_"))) bump("word", "INS");
      if (["ADP", "SCONJ", "CCONJ"].includes(t.upos)) bump("word", "CON");
      if (hasKid(t, ["compound", "fixed", "flat"])) bump("word", "SYN");
      if (base(t.deprel) === "appos" || (NOM.has(t.upos) && hasKid(t, ["cop"]))) bump("word", "DEF");
      // phrase
      if (["compound", "flat"].includes(base(t.deprel))) bump("phrase", "SYN");
      if (["nmod", "obl"].includes(base(t.deprel)) && hasKid(t, ["case"])) bump("phrase", "CON");
      if (["NOUN", "PROPN", "PRON", "NUM"].includes(t.upos) && ch(t).length) bump("phrase", "SEG");
      if (["case", "mark"].includes(base(t.deprel))) bump("phrase", "SIG");
      if (base(t.deprel) === "appos") bump("phrase", "DEF");
      if (NOMN.has(t.upos) && desc(t).some((x) => x.upos === t.upos)) bump("phrase", "REC");
      // clause
      if (["VERB", "AUX"].includes(t.upos) && ["Voice", "Mood", "Tense", "Aspect"].some((n) => feat(t.feats, n))) bump("clause", "SIG");
      if (CLAUSAL.has(base(t.deprel))) bump("clause", "SEG");
      if (base(t.deprel) === "orphan") bump("clause", "NUL");
      if (ch(t).filter((k) => CORE.has(base(k.deprel))).length >= 2) bump("clause", "SYN");
      if (NOM.has(t.upos) && hasKid(t, ["cop"])) bump("clause", "DEF");
      if (["advmod", "amod"].includes(base(t.deprel)) && hasVal(t.feats, "Degree", ["Cmp", "Sup"])) bump("clause", "EVA");
      if ([...CLAUSAL, "xcomp"].includes(base(t.deprel)) && ["VERB", "AUX"].includes(by.get(t.head)?.upos)) bump("clause", "REC");
      if (["ccomp", "xcomp"].includes(base(t.deprel)) || hasVal(t.feats, "Voice", ["Cau"])) bump("clause", "INS");
      // sentence, discourse
      if (base(t.deprel) === "conj" || base(t.deprel) === "cc" || (base(t.deprel) === "mark" && CLAUSAL.has(base(by.get(t.head)?.deprel ?? "")))) bump("sentence", "CON");
      if (base(t.deprel) === "root") bump("sentence", "SYN");
      if (["vocative", "discourse"].includes(base(t.deprel))) bump("discourse", "SIG");
    }
    bump("word", "SEG", Math.max(0, T.length - 1)); bump("clause", "NUL", s.empty); bump("sentence", "SEG", 1); if (s.newdoc) bump("discourse", "SEG");
    const rep = new Map(); for (const t of T) if (CLAUSAL.has(base(t.deprel))) rep.set(base(t.deprel), (rep.get(base(t.deprel)) ?? 0) + 1); if ([...rep.values()].some((n) => n >= 2)) bump("sentence", "REC");
    const rows = T.map((t) => ({ id: t.id, form: t.form, lemma: t.lemma, upos: t.upos, feats: t.feats, head: t.head, deprel: t.deprel })); let kr; try { kr = karakaRows(rows, { stem: m.code, whSlots: null }); } catch { kr = []; } bump("clause", "CON", kr.filter((r) => r.karaka).length);
  }
  const d = {}; for (const k of Object.keys(W)) d[k] = W[k] - (before[k] ?? 0); perLang.push({ code: m.code, file: f, sentences: S.length, populatedCells: Object.values(d).filter((v) => v > 0).length });
}
const cells = typing.rows.map((r) => ({ layer: r.layer, operator: r.operator, category: r.category, grain: r.grain, status: r.status, witnesses: W[`${r.layer}|${r.operator}`] ?? 0 }));
// H3: permute the operator labels among the rows that have an observable (layers kept)
let seed = 20261205; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
const withObs = cells.filter((c) => c.status === "observable"), realPop = withObs.filter((c) => c.witnesses > 0).length, nullPop = [];
for (let r = 0; r < 1000; r++) { const ops = withObs.map((c) => c.operator); for (let i = ops.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [ops[i], ops[j]] = [ops[j], ops[i]]; } const s = new Set(); withObs.forEach((c, i) => { if (c.witnesses > 0) s.add(`${c.layer}|${ops[i]}`); }); nullPop.push(s.size); } nullPop.sort((a, b) => a - b);
const populated = cells.filter((c) => c.witnesses > 0), emptyObservable = cells.filter((c) => c.status === "observable" && c.witnesses === 0), emptyConstruction = cells.filter((c) => c.status !== "observable");
const layersPerOp = Object.fromEntries(OPS.map((o) => [o, LAYERS.filter((L) => (W[`${L}|${o}`] ?? 0) > 0)]));
const out = { prereg: "hypercube/PREREG-PANINI-FIRST.md", typingSha256: sha, treebanks: perLang.length, cellsTotal: 54, populated: populated.length, emptyByConstruction: emptyConstruction.length, emptyThoughObservable: emptyObservable.map((c) => `${c.layer}|${c.operator}`),
  H1: populated.length === 54 ? "supported" : "killed", H2_layersPerOperator: layersPerOp, H3: { realPopulatedAmongObservable: realPop, observableRows: withObs.length, null95: nullPop[Math.floor(0.95 * 999)], nullMedian: nullPop[499], nullMax: nullPop.at(-1) }, cells, gaps: cells.filter((c) => c.witnesses === 0).map((c) => `${c.layer}|${c.operator}`), perLang };
writeFileSync(join(B, "hypercube", "RESULT-PANINI-FIRST.json"), JSON.stringify(out, null, 1));
console.log(JSON.stringify({ treebanks: out.treebanks, populated: `${out.populated} of 54`, emptyByConstruction: out.emptyByConstruction, emptyThoughObservable: out.emptyThoughObservable, H1: out.H1, layersPerOperator: Object.fromEntries(Object.entries(layersPerOp).map(([o, l]) => [o, l.length])), H3: out.H3 }, null, 1));
