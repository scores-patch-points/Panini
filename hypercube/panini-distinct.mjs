// panini-distinct.mjs — PREREG-PANINI-DISTINCT.md, one run. Recomputes every observable of the three frozen tables with a canonical witness key and audits what is counted at two layers.
// usage: ZENODOTUS=<checkout with native/adapters/text/karaka-total.mjs> FOLD_FEATCTX_DIR=<tables> UD_TREEBANKS=<dir> node hypercube/panini-distinct.mjs
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
const B = new URL("..", import.meta.url).pathname, ZEN = process.env.ZENODOTUS, TB = process.env.UD_TREEBANKS;
const canonBytes = readFileSync(join(B, "hypercube", "panini-canon.json")), sha = createHash("sha256").update(canonBytes).digest("hex");
if (sha !== "b1e4fe950352c307cdefeaaa247943fd055b71abac825ec1396047d1b9ed1e2d") throw new Error(`the frozen canon table changed (${sha})`);
const canon = JSON.parse(canonBytes).rows; const { karakaRows } = await import(pathToFileURL(join(ZEN, "native/adapters/text/karaka-total.mjs")).href);
const LAYERS = ["morpheme", "word", "phrase", "clause", "sentence", "discourse"], OPS = ["NUL", "SIG", "INS", "SEG", "CON", "SYN", "DEF", "EVA", "REC"], rank = Object.fromEntries(LAYERS.map((l, i) => [l, i]));
const base = (d) => String(d).split(":")[0], feat = (f, n) => { if (!f || f === "_") return null; for (const p of f.split("|")) { const i = p.indexOf("="); if (p.slice(0, i) === n) return p.slice(i + 1); } return null; };
const has = (f, n, vals) => { const v = feat(f, n); return v ? v.split(",").some((x) => vals.includes(x)) : false; };
const letters = (s) => Array.from(String(s).toLowerCase()).filter((c) => /[\p{L}\p{M}]/u.test(c)); const msDiff = (a, b) => { const m = new Map(); for (const c of b) m.set(c, (m.get(c) ?? 0) + 1); let d = 0; for (const c of a) { const n = m.get(c) ?? 0; if (n > 0) m.set(c, n - 1); else d++; } return d; };
const NOM = new Set(["NOUN", "PROPN", "ADJ", "PRON", "NUM"]), NOM4 = new Set(["NOUN", "PROPN", "PRON", "NUM"]), NOMN = new Set(["NOUN", "PROPN"]), CLAUSAL = new Set(["advcl", "ccomp", "acl", "csubj", "parataxis"]), CORE = new Set(["nsubj", "csubj", "obj", "iobj", "obl", "ccomp", "xcomp"]), QM = new Set(["?", "？", "؟"]), GREEK = /[Ͱ-Ͽἀ-῿]/;
const cell = (l, o) => `${l}|${o}`, W = new Map(); // cell -> Set of witness keys "canon|lang|sent|unit"
const emit = (l, o, c, code, si, unit) => { const k = cell(l, o); let s = W.get(k); if (!s) W.set(k, (s = new Set())); s.add(`${c}|${code}|${si}|${unit}`); };
function sentences(file) { const out = []; let cur = { toks: [], text: "", mwt: 0, empty: 0, newdoc: false }; const flush = () => { if (cur.toks.length) out.push(cur); cur = { toks: [], text: "", mwt: 0, empty: 0, newdoc: false }; }; for (const l of readFileSync(file, "utf8").split("\n")) { if (l === "") { flush(); continue; } if (l.startsWith("# text = ")) { cur.text = l.slice(9); continue; } if (l[0] === "#") { if (/^#\s*(newpar|newdoc)\b/.test(l)) cur.newdoc = true; continue; } const c = l.split("\t"); if (/^\d+-\d+$/.test(c[0])) { cur.mwt++; continue; } if (/^\d+\.\d+$/.test(c[0])) { cur.empty++; continue; } if (!/^\d+$/.test(c[0])) continue; cur.toks.push({ id: +c[0], form: c[1], lemma: c[2], upos: c[3], feats: c[5], head: +c[6], deprel: c[7] }); } flush(); return out; }
const manifest = JSON.parse(readFileSync(join(B, "MANIFEST.json"), "utf8")).filter((m) => m.table === "featctx" && m.status === "released");
for (const m of manifest) {
  const dir = join(TB, m.treebank), files = readdirSync(dir).filter((f) => f.endsWith(".conllu")), f = files.find((x) => /-test\./.test(x)) ?? files.find((x) => /-dev\./.test(x)); const S = sentences(join(dir, f)); const code = m.code;
  S.forEach((s, si) => {
    const T = s.toks, by = new Map(T.map((t) => [t.id, t])), kids = new Map(); for (const t of T) (kids.get(t.head) ?? kids.set(t.head, []).get(t.head)).push(t);
    const ch = (t) => kids.get(t.id) ?? [], hasKid = (t, rels) => ch(t).some((k) => rels.includes(base(k.deprel))), desc = (t) => { const o = []; const st = [...ch(t)]; while (st.length) { const x = st.pop(); o.push(x); st.push(...ch(x)); } return o; };
    const sub = (t) => { const x = new Set([t.id]), st = [t]; while (st.length) { const y = st.pop(); for (const k of ch(y)) { x.add(k.id); st.push(k); } } return x; };
    const core = T.filter((t) => t.upos !== "PUNCT"), first = core[0], last = core[core.length - 1], root = T.find((t) => base(t.deprel) === "root");
    let kr = []; try { kr = karakaRows(T.map((t) => ({ id: t.id, form: t.form, lemma: t.lemma, upos: t.upos, feats: t.feats, head: t.head, deprel: t.deprel })), { stem: code, whSlots: null }); } catch { /* none */ } const karaka = new Map(kr.filter((r) => r.karaka).map((r) => [r.id, true]));
    for (let k = 0; k < s.mwt; k++) emit("morpheme", "SEG", "mwt", code, si, `m${k}`);
    for (const t of T) {
      const lem = t.lemma && t.lemma !== "_" ? t.lemma : null, F = letters(t.form), L = lem ? letters(lem) : [], aff = lem && t.form.toLowerCase() !== lem.toLowerCase(), b = base(t.deprel), u = `t${t.id}`, h = by.get(t.head);
      // first table
      if (aff) emit("morpheme", "SIG", "affix", code, si, u);
      if (L.length && msDiff(L, F) > 0) emit("morpheme", "NUL", "lemmaloss", code, si, u);
      if (L.length && F.length > L.length && F.slice(0, L.length).join("") !== L.join("")) emit("morpheme", "INS", "augment", code, si, u);
      if (has(t.feats, "VerbForm", ["Part", "Conv", "Ger", "Gdv", "Vnoun", "Sup", "Inf"])) emit("morpheme", "SYN", "verbform", code, si, u);
      if (h) for (const n of ["Case", "Number", "Gender"]) { const a = feat(t.feats, n), c = feat(h.feats, n); if (a && c && a.split(",").some((x) => c.split(",").includes(x))) { emit("morpheme", "CON", "agree", code, si, u); break; } }
      if ((["NOUN", "PROPN", "ADJ", "PRON", "NUM", "DET"].includes(t.upos) && feat(t.feats, "Case")) || (["VERB", "AUX"].includes(t.upos) && (feat(t.feats, "Person") || feat(t.feats, "Tense")))) emit("word", "SIG", "ending", code, si, u);
      if (b === "root" && NOM.has(t.upos) && !hasKid(t, ["cop"])) emit("word", "NUL", "rootnonverb", code, si, u);
      if (has(t.feats, "VerbForm", ["Fin"]) && !hasKid(t, ["nsubj", "csubj", "expl"])) emit("word", "NUL", "nosubj", code, si, u);
      if (t.upos === "PART" || t.upos === "INTJ" || (t.upos === "ADV" && (!t.feats || t.feats === "_"))) emit("word", "INS", "particle", code, si, u);
      if (["ADP", "SCONJ", "CCONJ"].includes(t.upos)) emit("word", "CON", "adpconj", code, si, u);
      for (const k of ch(t)) if (["compound", "fixed", "flat"].includes(base(k.deprel))) emit("word", "SYN", "compound", code, si, `t${k.id}`);
      if (b === "appos") emit("word", "DEF", "appos", code, si, u); if (NOM.has(t.upos) && hasKid(t, ["cop"])) emit("word", "DEF", "copnominal", code, si, u);
      if (["compound", "flat"].includes(b)) emit("phrase", "SYN", "compound", code, si, u);
      if (["nmod", "obl"].includes(b) && hasKid(t, ["case"])) emit("phrase", "CON", "oblcase", code, si, u);
      if (NOM4.has(t.upos) && ch(t).length) emit("phrase", "SEG", "phrasehead", code, si, u);
      if (["case", "mark"].includes(b)) emit("phrase", "SIG", "casemark", code, si, u);
      if (b === "appos") emit("phrase", "DEF", "appos", code, si, u);
      if (NOMN.has(t.upos) && desc(t).some((x) => x.upos === t.upos)) emit("phrase", "REC", "nestednominal", code, si, u);
      if (karaka.has(t.id)) emit("clause", "CON", (["nmod", "obl"].includes(b) && hasKid(t, ["case"])) ? "oblcase" : "karaka", code, si, u);
      if (["VERB", "AUX"].includes(t.upos) && ["Voice", "Mood", "Tense", "Aspect"].some((n) => feat(t.feats, n))) emit("clause", "SIG", "vfeat", code, si, u);
      if (CLAUSAL.has(b)) emit("clause", "SEG", "clausal", code, si, u);
      if (b === "orphan") emit("clause", "NUL", "orphan", code, si, u);
      if (ch(t).filter((k) => CORE.has(base(k.deprel))).length >= 2) emit("clause", "SYN", "pred2", code, si, u);
      if (NOM.has(t.upos) && hasKid(t, ["cop"])) emit("clause", "DEF", "copnominal", code, si, u);
      if (["advmod", "amod"].includes(b) && has(t.feats, "Degree", ["Cmp", "Sup"])) emit("clause", "EVA", "degree", code, si, u);
      if ([...CLAUSAL, "xcomp"].includes(b) && ["VERB", "AUX"].includes(h?.upos)) emit("clause", "REC", "clausalverb", code, si, u);
      if (["ccomp", "xcomp"].includes(b)) emit("clause", "INS", "ccxc", code, si, u); if (has(t.feats, "Voice", ["Cau"])) emit("clause", "INS", "cau", code, si, u);
      if (b === "conj" || b === "cc" || (b === "mark" && CLAUSAL.has(base(h?.deprel ?? "")))) emit("sentence", "CON", "connective", code, si, u);
      if (["vocative", "discourse"].includes(b)) emit("discourse", "SIG", "vocdisc", code, si, u);
      // EVA table
      if (aff && has(t.feats, "Degree", ["Pos", "Equ", "Cmp", "Sup"])) emit("morpheme", "EVA", "degree", code, si, u);
      if (has(t.feats, "Polarity", ["Pos", "Neg"])) emit("word", "EVA", "polarity", code, si, u);
      if (["advcl:cmp", "obl:cmp", "nmod:cmp"].includes(t.deprel)) emit("phrase", "EVA", "cmp", code, si, u);
      if (t.upos === "INTJ" && feat(t.feats, "Polarity")) emit("discourse", "EVA", "intjpol", code, si, u);
      // gap table
      if (["NOUN", "PROPN"].includes(t.upos) && ["Gender", "Animacy", "NounClass"].some((n) => feat(t.feats, n))) emit("morpheme", "DEF", "class", code, si, u);
      if (aff && has(t.feats, "Definite", ["Def", "Ind"])) emit("morpheme", "DEF", "definite", code, si, u);
      const Ls = F.join(""); if (Ls.length >= 4 && Ls.length % 2 === 0 && Ls.slice(0, Ls.length / 2) === Ls.slice(Ls.length / 2)) emit("morpheme", "REC", "redup", code, si, u);
      if (ch(t).some((k) => base(k.deprel) === "compound" && hasKid(k, ["compound"]))) emit("word", "REC", "nestedcompound", code, si, u);
      if (["nmod", "obl"].includes(b) && !hasKid(t, ["case"])) emit("phrase", "NUL", "nocase", code, si, u);
      if (NOM4.has(t.upos)) { const x = sub(t); if (x.size > 1) { const ids = [...x], lo = Math.min(...ids), hi = Math.max(...ids); if (T.some((y) => y.id > lo && y.id < hi && !x.has(y.id) && y.upos !== "PUNCT")) emit("phrase", "INS", "interrupt", code, si, u); } }
      if (["parataxis", "discourse", "vocative"].includes(b) && first && last && t.id > first.id && t.id < last.id) emit("sentence", "INS", "ins", code, si, u);
      if (/speech|reported/.test(t.deprel)) emit("discourse", "REC", "speech", code, si, u);
    }
    for (let i = 0; i < T.length - 1; i++) emit("word", "SEG", "gap", code, si, `g${i}`); emit("clause", "NUL", "orphan", code, si, "x"); // placeholder removed below
    W.get(cell("clause", "NUL"))?.delete(`orphan|${code}|${si}|x`);
    for (let k = 0; k < s.empty; k++) emit("clause", "NUL", "orphan", code, si, `e${k}`);
    emit("sentence", "SEG", "sentbound", code, si, "s"); if (s.newdoc) emit("discourse", "SEG", "parbreak", code, si, "s");
    if (root) { emit("sentence", "SYN", "root", code, si, `t${root.id}`); if (!["VERB", "AUX"].includes(root.upos)) emit("sentence", "NUL", "rootnonverb", code, si, `t${root.id}`);
      if (has(root.feats, "Mood", ["Imp", "Jus", "Opt", "Des", "Nec", "Cnd"])) emit("sentence", "SIG", "vfeat", code, si, `t${root.id}`);
      if (NOM4.has(root.upos) && hasKid(root, ["cop"]) && ch(root).some((k) => base(k.deprel) === "nsubj" && NOM4.has(k.upos))) emit("sentence", "DEF", "copnominal", code, si, `t${root.id}`); }
    const rep = new Map(); for (const t of T) if (CLAUSAL.has(base(t.deprel))) (rep.get(base(t.deprel)) ?? rep.set(base(t.deprel), []).get(base(t.deprel))).push(t); for (const list of rep.values()) if (list.length >= 2) for (const t of list) emit("sentence", "REC", "clausalrep", code, si, `t${t.id}`);
    if (T.some((t) => has(t.feats, "PronType", ["Int"])) || (() => { const lc = [...s.text.trim()].pop(); return QM.has(lc) || (lc === ";" && GREEK.test(s.text)); })()) emit("sentence", "EVA", "question", code, si, "s");
    if (core.length === 1) emit("discourse", "NUL", "onetoken", code, si, "s"); if (first && ["cc", "mark", "discourse"].includes(base(first.deprel))) emit("discourse", "CON", "connective", code, si, `t${first.id}`);
  });
}
const result = []; let anyRows = 0;
for (const op of OPS) {
  const per = {}; for (const l of LAYERS) per[l] = W.get(cell(l, op)) ?? new Set(); const where = new Map(); for (const l of LAYERS) for (const w of per[l]) (where.get(w) ?? where.set(w, []).get(w)).push(l);
  const old = LAYERS.filter((l) => per[l].size > 0), strict = LAYERS.filter((l) => [...per[l]].some((w) => where.get(w).length === 1));
  const low = new Set(), high = new Set(); for (const [, ls] of where) { low.add(ls.reduce((a, b) => (rank[a] < rank[b] ? a : b))); high.add(ls.reduce((a, b) => (rank[a] > rank[b] ? a : b))); }
  const shared = [...where.values()].filter((ls) => ls.length > 1).length, total = where.size;
  result.push({ operator: op, old: old.length, oldLayers: old, strict: strict.length, strictLayers: strict, creditLow: LAYERS.filter((l) => low.has(l)).length, creditHigh: LAYERS.filter((l) => high.has(l)).length, witnesses: total, sharedWitnesses: shared, sharedShare: total ? +(shared / total).toFixed(4) : 0, perLayer: Object.fromEntries(LAYERS.map((l) => [l, { witnesses: per[l].size, exclusive: [...per[l]].filter((w) => where.get(w).length === 1).length }])) });
}
const out = { prereg: "hypercube/PREREG-PANINI-DISTINCT.md", canonSha256: sha, treebanks: manifest.length, operators: result };
writeFileSync(join(B, "hypercube", "RESULT-PANINI-DISTINCT.json"), JSON.stringify(out, null, 1));
console.log("operator | old | strict | credit-low | credit-high | shared share"); for (const r of result) console.log(`${r.operator} | ${r.old} | ${r.strict} | ${r.creditLow} | ${r.creditHigh} | ${(100 * r.sharedShare).toFixed(1)}%  (strict layers: ${r.strictLayers.join(",")})`);
