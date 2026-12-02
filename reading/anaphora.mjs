// anaphora.mjs — which earlier word does a third-person pronoun stand for. The shape is Mitkov's salience indicators as Apertium uses them (Khanna et al. 2021,
// §4.3): candidates from this sentence and the three before, each scored by cues. The difference: NO CUE SCORE IS TYPED IN. Each is counted from a coreference
// treebank's train split (CorefUD): the log ratio of how often the cue value holds of the right antecedent against the wrong ones. No parse is made here:
// rows are UD rows, from the annotation or from the reader. Typed in, and declared: the window of 3 sentences (from the paper) and add-one smoothing.
export const WINDOW = 3;
const feats = (r) => (r.F ??= new Map(!r.feats || r.feats === "_" ? [] : r.feats.split("|").map((x) => x.split("="))));
const base = (d) => String(d).split(":")[0];
export const isAnaphor = (r) => (r.upos === "PRON" || r.upos === "DET") && feats(r).get("Person") === "3" && feats(r).get("PronType") === "Prs" && feats(r).get("Reflex") !== "Yes";
const isCandidate = (r) => r.upos === "NOUN" || r.upos === "PROPN" || r.upos === "PRON";
/** sentences: [[row]] of one document, in order. -> candidates for the anaphor at (si, row), nearest first */
export function candidates(sentences, si, a) {
  const out = []; for (let s = si; s >= Math.max(0, si - WINDOW); s--) { const rows = sentences[s]; for (let k = rows.length - 1; k >= 0; k--) { const r = rows[k]; if ((s < si || r.id < a.id) && isCandidate(r)) out.push({ s, r }); } }
  return out;
}
const agree = (x, y) => (x == null || y == null ? "unknown" : x.split(",").some((v) => y.split(",").includes(v)) ? "match" : "mismatch");
export function cues(sentences, si, a, c, rank, all) {
  const rows = sentences[c.s], r = c.r, poss = feats(a).get("Poss") === "Yes" ? "poss" : "pers", kids = rows.filter((x) => x.head === r.id);
  const aNum = poss === "poss" ? feats(a).get("Number[psor]") : feats(a).get("Number"), aGen = poss === "poss" ? feats(a).get("Gender[psor]") : feats(a).get("Gender");
  const first = rows.find(isCandidate)?.id === r.id, rel = base(r.deprel), same = all.filter((o) => (o.r.lemma ?? o.r.form) === (r.lemma ?? r.form)).length;
  const det = kids.find((k) => base(k.deprel) === "det" && feats(k).get("Definite"));
  return [`dist=${si - c.s}`, `rank=${rank === 0 ? 0 : rank < 3 ? 1 : rank < 8 ? 2 : 3}`, `rel=${["nsubj", "obj", "obl", "nmod", "root", "conj"].includes(rel) ? rel : "other"}`, `first=${first}`, `upos=${r.upos}`,
    `definite=${det ? feats(det).get("Definite") : "none"}`, `${poss}.number=${agree(aNum, feats(r).get("Number"))}`, `${poss}.gender=${agree(aGen, feats(r).get("Gender"))}`, `repeated=${same > 2 ? 3 : same}`, `inPP=${kids.some((k) => base(k.deprel) === "case")}`];
}
/** items: [{ cands: [{ cues: [..], right: bool }] }] -> weights Map(cue=value -> log ratio) */
export function learn(items) {
  const yes = new Map(), no = new Map(); let ny = 0, nn = 0; const keys = new Set();
  for (const it of items) for (const c of it.cands) { if (c.right) ny++; else nn++; for (const k of c.cues) { keys.add(k); const m = c.right ? yes : no; m.set(k, (m.get(k) ?? 0) + 1); } }
  const w = new Map(); for (const k of keys) w.set(k, Math.log(((yes.get(k) ?? 0) + 1) / (ny + 2)) - Math.log(((no.get(k) ?? 0) + 1) / (nn + 2)));
  return w;
}
export const score = (w, cueList) => cueList.reduce((s, k) => s + (w.get(k) ?? 0), 0);
export function best(w, cands) { let b = null, bv = -Infinity; for (const c of cands) { const v = score(w, c.cues); if (v > bv) { bv = v; b = c; } } return b; }
