// who-common.mjs — what who-learn and who-read share: the organs of the three stages, handed in from their homes; a gold document's rows; the split.
import path from "node:path"; import { pathToFileURL } from "node:url";
import { rowsFrom } from "./rows-from.mjs";
const handed = rowsFrom();
/** TYPED: every ninth training document is held out of learning */
export const heldOut = (n) => n % 9 === 4;
/** a document's sentences as the learning sees them: the treebank's own trees, or another parser's reading of the same text where one is handed in */
export const rowsOf = (d) => handed ? d.sents.map((g, order) => ({ order, rows: handed.parse(g.text) })) : d.sents.map((g, order) => ({ order, rows: g.lines.filter((l) => /^\d+\t/.test(l)).map((l) => { const f = l.split("\t"); return { id: +f[0], form: f[1], lemma: f[2], upos: f[3], feats: f[5], head: +f[6], deprel: f[7] }; }) })); // regex-ok: a CoNLL-U token line
export async function organs(dir) {
  const need = (n) => { const v = process.env[n]; if (!v) throw new Error(`set ${n}`); return v; };
  const load = (home, f) => import(pathToFileURL(path.join(need(home), f)).href);
  const { mentionsOf, differenceOf } = await load("PENELOPE_HOME", "organs/identity-beliefs.mjs");
  const { holdBeings } = await load("PENELOPE_HOME", "organs/beings-held.mjs");
  const { floorsOf, partyOf, accessOf } = await load("PENELOPE_HOME", "organs/floors.mjs");
  const { beingsOf } = await load("KHORA_HOME", "spine/beings.mjs");
  const { karakaRows } = await import("../reader/adapters/text/karaka-total.mjs");
  const { linksOf, offersOf } = await load("JANUS_HOME", "native/organs/mention-links.mjs");
  const english = !dir.includes("Greek"); // regex-ok: a corpus folder name
  // WHO_CANDIDATE_CLASS=1: the ranker is also given the kind of thing each candidate is (candidate-class.mjs), from the WordNet prior the reader ships; a missing prior is a refusal
  let nounClass = null;
  if (process.env.WHO_CANDIDATE_CLASS) { const { priorJson } = await import("../reader/the-fold/prior-source.mjs"), { nounClassOfLemma } = await import("../reader/adapters/text/panini-roles.mjs"), nouns = priorJson("noun-class-en.json")?.classes; if (!nouns) throw new Error("WHO_CANDIDATE_CLASS needs the noun-class prior (reader/priors-shipped/noun-class-en.json; build it with scripts/build-panini-priors.py)"); nounClass = (w) => nounClassOfLemma(w, nouns); }
  return { need, load, holdBeings, beingsOf, linksOf, offersOf, english, stem: english ? "eng" : "grc", WHO: ["third", "speech", "noun"], RANK: { noun: 0, speech: 1, third: 2 },
    habitOrgans: { mentionsOf, differenceOf, beingsOf, karakaRows, floorsOf, partyOf, accessOf, nounClass } };
}
