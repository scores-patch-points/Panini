// inverted-condition — AN ENGLISH CONDITION SAID BY WORD ORDER ("had Marco broken it, Anna would have left"). No "if" and no modal sits on the condition, so
// it read as having happened. Read from the parse's marks: the clause's finite helper stands BEFORE its subject, the sentence is not a question, and a clause
// beside it carries a modal (a finite AUX with no Mood). English only: the order means this in English.
// AND WHEN THE PARSE MISSES THE SUBJECT (helperReadAsMain, 2026-12-07): the parser often takes the opening "had" for the main verb ("Had the king come" read as
// someone having the king), or hangs "were" on the subject as if it were the predicate. Then a past "have" or "be" opens the sentence with no subject of its own,
// beside a clause that has a modal AND ITS OWN SUBJECT. A diary line drops both subjects ("Had my teeth cleaned, would recommend"), so it stays a fact.
// THE PARSE IS STILL WRONG THERE: the claim's roles come from it. This only stops it being stated; the parser is the stage to fix.
// NOT COVERED: a condition with no modal beside it. COSTS: a diary line whose next clause does name a subject ("Had a talk with Ana, she would like to visit")
// is read as supposed, not stated.
const has = (r, f) => String(r?.feats ?? "").split("|").includes(f);
const modal = (r) => r.upos === "AUX" && has(r, "VerbForm=Fin") && !String(r.feats).includes("Mood=");
const low = (w) => String(w ?? "").toLowerCase();
const kidsOf = (rows, id) => rows.filter((r) => r.head === id);
const subjectOf = (rows, id) => kidsOf(rows, id).find((r) => String(r.deprel).startsWith("nsubj") || String(r.deprel).startsWith("csubj") || r.deprel === "expl");
const isHelper = (r) => String(r.deprel).startsWith("aux") || r.deprel === "cop";
const asks = (rows) => rows.some((r) => r.upos === "PUNCT" && r.form === "?");
const BESIDE = ["parataxis", "advcl", "conj"];
const beside = (rows, v) => [...kidsOf(rows, v.id).filter((r) => BESIDE.includes(r.deprel)), ...(v.deprel === "advcl" || v.deprel === "parataxis" ? rows.filter((r) => r.id === v.head) : [])];
// nothing but punctuation, a conjunction or an interjection stands before it ("But had the king come, ...")
const opens = (rows, x) => rows.every((r) => r.id >= x.id || r.upos === "PUNCT" || r.upos === "CCONJ" || r.upos === "INTJ");

export function helperReadAsMain(verbId, rows) {
  if (asks(rows)) return false;
  const v = rows.find((r) => r.id === verbId); if (!v || subjectOf(rows, v.id)) return false;
  const helper = [v, ...kidsOf(rows, v.id).filter(isHelper)].find((r) => ["have", "be"].includes(low(r.lemma)) && has(r, "VerbForm=Fin") && has(r, "Tense=Past") && opens(rows, r));
  if (!helper || (helper === v && low(v.lemma) !== "have")) return false;
  return beside(rows, v).some((c) => subjectOf(rows, c.id) && kidsOf(rows, c.id).some(modal));
}

export function invertedCondition(verbId, rows) {
  if (asks(rows)) return false;
  if (helperReadAsMain(verbId, rows)) return true;
  const v = rows.find((r) => r.id === verbId); if (!v) return false;
  const subject = kidsOf(rows, v.id).find((r) => String(r.deprel).startsWith("nsubj")); if (!subject) return false;
  // the helper may hang on the verb, or (opening the sentence) on the subject itself: "Were the king to come" read with "were" on "king"
  const before = (r) => isHelper(r) && has(r, "VerbForm=Fin") && r.id < subject.id;
  if (!kidsOf(rows, v.id).some(before) && !kidsOf(rows, subject.id).some((r) => before(r) && opens(rows, r))) return false;
  return beside(rows, v).some((c) => kidsOf(rows, c.id).some(modal));
}
