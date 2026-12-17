// candidate-class.mjs — WHAT KIND OF THING A CANDIDATE IS, as a clue for the ranker. A "they" that held us together, put a moratorium on a debt or paused a
// vote is an agent; a fund, a day, a will or a grievance is not. The ranker had no clue for that for third-person anaphors (its clues said noun or pronoun,
// and a candidate's lemma only counted for noun-to-noun joins). This gives it the candidate's coarse class and lets the training documents set the weight:
// it is a clue, never a filter, and nothing here is typed in but the names of the classes the prior already uses.
// The class comes from a prior HANDED IN (a lookup: lemma -> class | undefined); the shipped one is WordNet's first sense (reader/priors-shipped/
// noun-class-en.json), crude and wrong in places (the lemma "person" is filed "thing"; names are unknown to it), which is why it is weighed, not obeyed.
// With no prior, no clue is made and the ranker is exactly what it was. A language with a prior that lacks the noun reads "unknown", never English.
/** classOfMention(b, nounClass) → time | person | abstract | place | thing | name | pron | carried | unknown */
export function classOfMention(b, nounClass) {
  if (!b.written) return "carried";
  if (b.upos === "PROPN") return "name";
  if (b.upos === "PRON" || b.upos === "DET") return "pron";
  if (b.upos === "NOUN") return nounClass(String(b.word).toLowerCase()) ?? "unknown";
  return "unknown";
}
/** classClues(a, b, nounClass) → [clue]: for a third-person anaphor `a` and a candidate `b`; nothing for first and second person, nothing without a prior */
export function classClues(a, b, nounClass) {
  if (!nounClass || a.person === "1" || a.person === "2") return [];
  const c = classOfMention(b, nounClass), n = a.number ?? "-";
  return [`C ${a.type} ${n} ${a.role}<${c}`, `C ${n} ${c}`];
}
