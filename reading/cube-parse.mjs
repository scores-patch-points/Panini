// cube-parse.mjs — EVERY PARSED ITEM PLACED IN THE HYPERCUBE: for one sentence, which words witness which (layer, operator). The observables are those of the frozen
// Panini-first table (hypercube/panini-typing.json), lifted LINE FOR LINE from hypercube/panini-first.mjs (not edited: `reading/cube-parse-check.mjs` shows the counts are equal).
// What it does not give: a GRAIN. The table's grain column was withdrawn (it contradicted the three-mathematics doc), so grain is a named gap until the operators are re-typed.
import { readFileSync } from "node:fs"; import { join } from "node:path"; import { pathToFileURL, fileURLToPath } from "node:url";
const typing = JSON.parse(readFileSync(fileURLToPath(new URL("../hypercube/panini-typing.json", import.meta.url))));
export const LAYERS = ["morpheme", "word", "phrase", "clause", "sentence", "discourse"], OPS = ["NUL", "SIG", "INS", "SEG", "CON", "SYN", "DEF", "EVA", "REC"];
const base = (d) => String(d).split(":")[0], feat = (f, n) => { if (!f || f === "_") return null; for (const p of f.split("|")) { const i = p.indexOf("="); if (p.slice(0, i) === n) return p.slice(i + 1); } return null; };
const hasVal = (f, n, vals) => { const v = feat(f, n); return v ? v.split(",").some((x) => vals.includes(x)) : false; };
const letters = (s) => Array.from(String(s).toLowerCase()).filter((c) => /[\p{L}\p{M}]/u.test(c));
const msDiff = (a, b) => { const m = new Map(); for (const c of b) m.set(c, (m.get(c) ?? 0) + 1); let d = 0; for (const c of a) { const n = m.get(c) ?? 0; if (n > 0) m.set(c, n - 1); else d++; } return d; };
const NOM = new Set(["NOUN", "PROPN", "ADJ", "PRON", "NUM"]), NOMN = new Set(["NOUN", "PROPN"]), CLAUSAL = new Set(["advcl", "ccomp", "acl", "csubj", "parataxis"]), CORE = new Set(["nsubj", "csubj", "obj", "iobj", "obl", "ccomp", "xcomp"]);
export const ROWS = typing.rows;
const row = new Map(ROWS.map((r) => [`${r.layer}|${r.operator}`, r]));
/** witnessesOf({ toks, mwt, empty, newdoc }, { stem, karakaRows }) -> [{ layer, operator, count, token }] ; token null where the witness is the sentence's own */
export function witnessesOf(s, { stem, karakaRows }) {
  const found = []; let at = null;
  const bump = (layer, op, n = 1, token = at) => { if (n) found.push({ layer, operator: op, count: Number(n === true ? 1 : n), token }); };
    const T = s.toks, by = new Map(T.map((t) => [t.id, t])), kids = new Map(); for (const t of T) { (kids.get(t.head) ?? kids.set(t.head, []).get(t.head)).push(t); }
    const ch = (t) => kids.get(t.id) ?? [], hasKid = (t, rels) => ch(t).some((k) => rels.includes(base(k.deprel))), desc = (t) => { const o = []; const st = [...ch(t)]; while (st.length) { const x = st.pop(); o.push(x); st.push(...ch(x)); } return o; };
    // morpheme
    bump("morpheme", "SEG", s.mwt ?? 0, null);
    for (const t of T) { at = t.id;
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
    bump("word", "SEG", Math.max(0, T.length - 1), null); bump("clause", "NUL", s.empty ?? 0, null); bump("sentence", "SEG", 1, null); if (s.newdoc) bump("discourse", "SEG", 1, null);
    const rep = new Map(); for (const t of T) if (CLAUSAL.has(base(t.deprel))) rep.set(base(t.deprel), (rep.get(base(t.deprel)) ?? 0) + 1); if ([...rep.values()].some((n) => n >= 2)) bump("sentence", "REC", 1, null);
    const rows = T.map((t) => ({ id: t.id, form: t.form, lemma: t.lemma, upos: t.upos, feats: t.feats, head: t.head, deprel: t.deprel })); let kr; try { kr = karakaRows(rows, { stem, whSlots: null }); } catch { kr = []; } for (const r of kr.filter((r) => r.karaka)) bump("clause", "CON", 1, r.id);
  return found;
}
/** the grid of one text: per layer, per operator, the count of witnesses; empty cells say why */
export function gridOf(sentences, opts) {
  const w = sentences.flatMap((s, i) => witnessesOf(s, opts).map((x) => ({ ...x, sentence: i }))), count = new Map(); for (const x of w) count.set(`${x.layer}|${x.operator}`, (count.get(`${x.layer}|${x.operator}`) ?? 0) + x.count);
  const cells = ROWS.map((r) => ({ layer: r.layer, operator: r.operator, category: r.category, witnesses: count.get(`${r.layer}|${r.operator}`) ?? 0, ...(r.status !== "observable" ? { gap: "no_observable_for_this_cell" } : count.get(`${r.layer}|${r.operator}`) ? {} : { gap: "not_witnessed_in_this_text" }) }));
  return { witnesses: w, cells, grain: { gap: "grain_withdrawn", detail: "operators are not yet typed by order of difference, except EVA" } };
}
