// lacks-of.js — A VOID NOBODY ASKED ABOUT.  (2026-12-17)
//
// "Where is it?" opens a hole and asks for it to be filled (voids-of.js). "I want tea" opens a hole and asks for nothing. That the two are one kind of thing was measured before it was built:
// the sentence after want/need is more answer-like than the sentence after have/get in 9 of 12 languages (technikos modules/form/learners/LANG-WANT-PREREG.md, 4a5ceb0).
//
//   lacksOf(rows, lemmas) -> [{ head, verb, who, person, what, asked: false }]
//     rows    UD rows of ONE sentence.  lemmas: the language's verbs of wanting and needing, handed in (tables/ud-lackverbs.json, from dictionary translations, each with its source).
// A hole is opened only where the lack is asserted, now, by the sentence itself: the verb heads the sentence or is conjoined to it, names what is wanted, and is not negated, past, subordinated or asked about.
const feat = (r, k) => { for (const kv of String(r?.feats ?? "").split("|")) { const i = kv.indexOf("="); if (i > 0 && kv.slice(0, i) === k) return kv.slice(i + 1); } return null; };
const base = (d) => String(d ?? "").split(":")[0];
/** a lemma as a dictionary headword and a treebank lemma can both be compared: case, stress marks, macrons and vowel points off */
export const keyOf = (s) => String(s ?? "").toLowerCase().normalize("NFD").split("").filter((c) => { const p = c.codePointAt(0); return !(p === 0x0301 || p === 0x0304 || p === 0x0300 || (p >= 0x0591 && p <= 0x05c7) || (p >= 0x064b && p <= 0x0652)); }).join("").normalize("NFC");
const WANTED = new Set(["obj", "xcomp", "ccomp"]);
export function lacksOf(rows, lemmas) {
  if (!rows?.length || !lemmas?.size) return [];
  if (rows.some((r) => r.upos === "PUNCT" && ["?", "？", "؟"].includes(r.form))) return [];
  const keys = new Set([...lemmas].map(keyOf));
  const kids = (id) => rows.filter((r) => r.head === id);
  const root = rows.find((r) => r.head === 0);
  const under = (top, skip = () => false) => { const out = []; const walk = (r) => { out.push(r); for (const k of kids(r.id)) if (!skip(k)) walk(k); }; walk(top); return out.sort((a, b) => a.id - b.id); };
  const say = (rs) => rs.filter((r) => r.upos !== "PUNCT").map((r) => r.form).join(" ");
  const out = [];
  for (const v of rows) {
    if (!["VERB", "AUX"].includes(v.upos) || !keys.has(keyOf(v.lemma))) continue;
    // a modal want is filed by some treebanks as an auxiliary of what is wanted (Italian "voglio imparare"): the clause is then that verb's, and the clause is the thing wanted
    const modal = base(v.deprel) === "aux" ? rows.find((r) => r.id === v.head) ?? null : null;
    const h = modal ?? v;
    if (!(h.head === 0 || (base(h.deprel) === "conj" && h.head === root?.id))) continue;
    const own = kids(h.id);
    if (own.some((k) => base(k.deprel) === "mark")) continue;
    const carriers = [h, ...own.filter((k) => ["aux", "cop", "advmod"].includes(base(k.deprel)) || k.upos === "PART")];
    if (carriers.some((r) => feat(r, "Polarity") === "Neg" || feat(r, "PronType") === "Neg")) continue;
    if (carriers.some((r) => ["Past", "Pqp", "Imp"].includes(feat(r, "Tense")))) continue;
    const wanted = own.filter((k) => WANTED.has(base(k.deprel)) || k.deprel === "obl:arg");
    if (!wanted.length && !modal) continue;
    const subj = own.find((k) => base(k.deprel) === "nsubj");
    const apart = (k) => ["conj", "cc"].includes(base(k.deprel));
    const what = modal ? say(under(h, (k) => apart(k) || k.id === v.id || k.id === subj?.id)) : wanted.map((w) => say(under(w, apart))).join(" ");
    out.push({ head: v.id, verb: v.lemma, who: subj ? say(under(subj)) : null, person: subj ? null : feat(v, "Person") ?? own.map((k) => (base(k.deprel) === "aux" ? feat(k, "Person") : null)).find(Boolean) ?? null, what, asked: false });
  }
  return out;
}
const PERSON = { 1: "whoever is speaking", 2: "whoever is spoken to" };
export function showLack(l) {
  return ["▢  open, not asked", `   ${l.verb}`, `   ├ who   ${l.who ?? PERSON[l.person] ?? "▢?"}`, `   └ what  ${l.what}`].join("\n");
}
