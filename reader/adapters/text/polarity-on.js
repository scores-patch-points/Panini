// polarity-on.js — "YES" IS NOT A STRING. IT IS A POLARITY ON A POTENTIAL.  (the owner, 2026-12-17)
//
// She holds something possible ("I go and fill this"). A reply does one of three things to it: + makes it actual, - makes it not, and anything else leaves it possible.
//   polarityOn(rows, { yes, no, echo }) -> { polarity: "+" | "-" | null, by: "particle" | "echo" | "negation" | why nothing was decided }
//     rows  UD rows of the reply.  yes, no: how this language spells bare polarity.  echo: lemmas of the predicate she is holding, which many languages answer with ("chcę" / "nie chcę"). All handed in.
// Three carriers, and none is privileged: a particle, the held verb said back, negation in the parse (Polarity=Neg, PronType=Neg). Carriers that pull apart decide nothing. Nothing is ever assumed positive.
import { keyOf } from "./lacks-of.js";
const has = (r, kv) => String(r?.feats ?? "").split("|").includes(kv);
const feat = (r, k) => { for (const kv of String(r?.feats ?? "").split("|")) { const i = kv.indexOf("="); if (i > 0 && kv.slice(0, i) === k) return kv.slice(i + 1); } return null; };
const SHORT = 6; // typed, a declared gap: past this many words a reply is taken to be saying something of its own
const open = (by) => ({ polarity: null, by });
export function polarityOn(rows, { yes = new Set(), no = new Set(), echo = new Set() } = {}) {
  if (!rows?.length) return open("nothing said");
  if (rows.some((r) => ["?", "？", "؟"].includes(r.form))) return open("they asked something");
  const words = rows.filter((r) => r.upos !== "PUNCT" && [...String(r.form)].some((c) => c.toLowerCase() !== c.toUpperCase() || c.codePointAt(0) > 0x2ff));
  if (!words.length || words.length > SHORT) return open("they said something of their own");
  const keys = (s) => new Set([...s].map(keyOf)), Y = keys(yes), N = keys(no), E = keys(echo);
  const first = keyOf(words[0].form);
  if (Y.has(first) && N.has(first)) return open("that word is yes in one place and no in another");
  const negated = words.some((r) => has(r, "Polarity=Neg") || has(r, "PronType=Neg"));
  if (Y.has(first)) return negated ? open("a yes and a not in one breath") : { polarity: "+", by: "particle" };
  if (N.has(first)) return { polarity: "-", by: "particle" };
  const said = words.find((r) => E.has(keyOf(r.lemma)) || E.has(keyOf(r.form)));
  if (said) {
    if (["Past", "Pqp", "Imp"].includes(feat(said, "Tense"))) return open("the verb, but not now");
    return { polarity: negated ? "-" : "+", by: "echo" };
  }
  if (negated) return { polarity: "-", by: "negation" };
  return open("no polarity on it");
}
