// agdt2ud-clean-map.mjs: word class and features for build (b). A FIXED mapping, typed here, from the AGDT 9-character
// postag and the AGDT relation. Nothing is read from any file and nothing is counted from any treebank.
// What was taken from reading UD Ancient Greek Perseus (CC BY-NC-SA, as understood; licence file not on disk) as a
// naming convention, and is disclosed as such: aorist is Tense=Past with no Aspect; imperfect Aspect=Imp|Tense=Past;
// perfect Aspect=Perf|Tense=Past; pluperfect Tense=Pqp; future perfect Aspect=Perf|Tense=Fut; middle and medio-passive
// (m, e) are both Voice=Mid; common gender and positive degree are not written; the article is DET.
const POS = { n: "NOUN", v: "VERB", a: "ADJ", d: "ADV", l: "DET", g: "PART", r: "ADP", p: "PRON", m: "NUM", i: "INTJ", u: "PUNCT", x: "X" };

const fin = (mood) => [`Mood=${mood}`, "VerbForm=Fin"];
// postag position (index 1..8) -> letter -> features. A letter that is listed with [] is knowingly left unwritten.
const FEATS = [
  null,
  { 1: ["Person=1"], 2: ["Person=2"], 3: ["Person=3"] },
  { s: ["Number=Sing"], p: ["Number=Plur"], d: ["Number=Dual"] },
  { p: ["Tense=Pres"], i: ["Aspect=Imp", "Tense=Past"], r: ["Aspect=Perf", "Tense=Past"], l: ["Tense=Pqp"], t: ["Aspect=Perf", "Tense=Fut"], f: ["Tense=Fut"], a: ["Tense=Past"] },
  { i: fin("Ind"), s: fin("Sub"), o: fin("Opt"), m: fin("Imp"), n: ["VerbForm=Inf"], p: ["VerbForm=Part"] },
  { a: ["Voice=Act"], p: ["Voice=Pass"], m: ["Voice=Mid"], e: ["Voice=Mid"] },
  { m: ["Gender=Masc"], f: ["Gender=Fem"], n: ["Gender=Neut"], c: [] },
  { n: ["Case=Nom"], g: ["Case=Gen"], d: ["Case=Dat"], a: ["Case=Acc"], v: ["Case=Voc"] },
  { c: ["Degree=Cmp"], s: ["Degree=Sup"], p: [] },
];

export function cleanTagger() {
  const unknown = {};
  const featsOf = (xpos, count) => {
    const out = new Set();
    for (let i = 1; i < 9; i++) {
      if (xpos[i] === "-") continue;
      const f = FEATS[i][xpos[i]];
      if (!f) { if (count) { const k = `pos${i + 1}=${xpos[i]}`; unknown[k] = (unknown[k] || 0) + 1; } continue; }
      for (const v of f) out.add(v);
    }
    return out.size ? [...out].sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase())).join("|") : "_";
  };
  // t.role is the structural role the converter gave the word (case, mark, cc ...); t.fn is its AGDT relation
  const uposFirst = (t) => {
    const p = t.xpos[0];
    if (p === "c") return t.role === "mark" || t.fn === "AuxC" ? "SCONJ" : "CCONJ";
    if (p === "b") {
      if (t.role === "mark" || t.fn === "AuxC") return "SCONJ";
      if (t.role === "cc" || t.fn === "COORD") return "CCONJ";
      if (t.role === "case" || t.fn === "AuxP") return "ADP";
      return "ADV";
    }
    return POS[p] ?? "X";
  };
  return { name: "fixed-mapping", featsOf, uposFirst, unknown };
}
