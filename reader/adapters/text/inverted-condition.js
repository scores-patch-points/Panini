// inverted-condition — AN ENGLISH CONDITION SAID BY WORD ORDER ("had Marco broken it, Anna would have left"). No "if" and no modal sits on the condition, so
// it read as having happened. Read from the parse's marks only, no word list: the clause's finite helper stands BEFORE its subject, the sentence is not a
// question, and a clause beside it carries a modal (a finite AUX with no Mood). English only: the order means this in English.
// NOT COVERED: a parse that takes the helper for the main verb ("had it been carried out" read as had + complement), and a condition with no modal beside it.
const has = (r, f) => String(r?.feats ?? "").split("|").includes(f);
const modal = (r) => r.upos === "AUX" && has(r, "VerbForm=Fin") && !String(r.feats).includes("Mood=");

export function invertedCondition(verbId, rows) {
  if (rows.some((r) => r.upos === "PUNCT" && r.form === "?")) return false;
  const v = rows.find((r) => r.id === verbId); if (!v) return false;
  const kids = (id) => rows.filter((r) => r.head === id);
  const subject = kids(v.id).find((r) => String(r.deprel).startsWith("nsubj")); if (!subject) return false;
  if (!kids(v.id).some((r) => (String(r.deprel).startsWith("aux") || r.deprel === "cop") && has(r, "VerbForm=Fin") && r.id < subject.id)) return false;
  const beside = [...kids(v.id).filter((r) => ["parataxis", "advcl"].includes(r.deprel)), ...(v.deprel === "advcl" ? rows.filter((r) => r.id === v.head) : [])];
  return beside.some((c) => kids(c.id).some(modal));
}
