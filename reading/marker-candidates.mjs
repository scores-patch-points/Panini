// marker-candidates.mjs — ASSIGNMENTS IN SUPERPOSITION, and the evidence on each. A row's placement in marker-layers.mjs is its first candidate ("original"). Here a row may also
// hold ALTERNATIVES that are still live, and every candidate carries the evidence found for and against it. Nothing is overwritten: a placement that evidence weakens stays, marked,
// beside the one that might replace it (rule 11: a revision is a new entry, not an erasure). Weights are never typed in (rule 13): a candidate has a `status` computed from the
// directions of its evidence and nothing else, and it is `untested` until something measured it.
//
// An axis that the live candidates disagree on is SUPERPOSED: it narrows nothing (it types as open) and keeps the candidates that would narrow it, so that a later measurement can collapse it.
// Where one candidate fixes an axis and another says nothing about it, that axis is superposed too: "no placement on this axis" is a live candidate, not an absence.
//
// Evidence:  direction  for | against | neutral      kind  repo-measure | literature | none
//   repo-measure   a number from a result in this body of work (the Bateson repository's UD-INDEPENDENCE-PREREG.md and data/ud-feature-cooccurrence*.json, read 16 Dec 2026)
//   literature     what a search or fetch tool relayed from a page or paper; NOT read in the source, so it is a lead and not a fact
// The placements were made before these results were read. They were read afterwards and not blind, and nothing here was run as a test of the placements.
// A test of them is the embedding-ablation prompt (hypercube/PROMPT-EMBEDDING-ABLATION.md), which has not been run.
const UDI = "Bateson UD-INDEPENDENCE-PREREG.md, extension (34 treebanks)";
const LMR = "Bateson LINGUISTIC-MARKERS-RESEARCH.md (sources fetched through a summarising tool; not read in the primary literature)";
const e = (direction, kind, ref, claim) => ({ direction, kind, ref, claim });

const EVIDENT_ORIGINAL = [
  e("neutral", "repo-measure", UDI, "Evident is annotated on verbs in 11 of 34 treebanks and 8 of those are Turkish: close to one language, not eleven. The inside/outside axis cannot be assessed from UD marks."),
  e("against", "repo-measure", UDI, "Evident x Tense: median Cramér's V 0.507 over the 6 qualifying treebanks, all Turkish; evidentiality is partly fused with tense (past), so a mark for inside/outside is entangled with one for possible/actual."),
  e("against", "repo-measure", UDI, "Fh is the large majority value in Turkish-Kenet, -Penn, -Tourism, -FrameNet and -ATIS (Nfh 18%, 5%, 2%, 13%, 0%): the result reads that as Fh applied as a default, an annotation convention, not evidence that speakers mark direct experience."),
];
const EVIDENT_ALT = (sign) => ({ id: "evidentiality-as-epistemic-modality", axes: { possible_actual: sign }, basis: "derived", evidence: [
  e("for", "literature", LMR, "Evidentiality is often treated as a subtype of epistemic modality (relayed from Wikipedia's Evidentiality page), and is confined to particular tenses in several languages. The sign (direct as actual, indirect as possible) is my reading, not the page's."),
] });
const PERSON_ORIGINAL = [
  e("against", "repo-measure", UDI, "Mood x Person: median V 0.416 over 20 treebanks, 6 at or above 0.5 (Russian 0.848, Turkish 0.608 in the first run): the possible/actual marks and the person marks travel together, so a person placement on inside/outside makes that axis depend on the other. The likely reason is mechanical (imperatives are second person); not checked."),
  e("against", "literature", LMR, "Person is the shared variable cutting both inside/outside (egophoric marking follows person) and individual/collective (clusivity is person by number); the research file's own reading is that the cube may need person as a component."),
];
const NO_AXIS = (id, why) => ({ id, axes: {}, basis: "derived", evidence: [e("for", "literature", LMR, why)] });
const CLUSIVITY_ORIGINAL = [
  e("against", "literature", LMR, "Clusivity is a person-by-number category defined by whether the addressee is inside the 'we'; it is not a free axis (Wikipedia's Clusivity page, relayed)."),
  e("neutral", "repo-measure", UDI, "Clusivity was counted and not analysed: 4 of 34 treebanks carry it, 191 tokens in all."),
  e("for", "literature", LMR, "Inclusive first-person pronouns lack a singular (relayed from Wikipedia's Grammatical number page), so the many sign is supported."),
];
const ROLE_ORIGINAL = [e("against", "literature", LMR, "Recalled and unverified: Pāṇini's six kārakas are semantic-syntactic roles mapped to case endings, not an inside/outside distinction; if anything they are role slots, not an epistemic axis. The placement of a role on the middle cube rests only on the Karaka page, which marks it derived.")];
const ROLE_ALT = (slot) => ({ id: "role-slot-only", axes: {}, holo: { slot }, basis: "derived", evidence: [e("for", "literature", LMR, "The same reading: a role is a slot on the small cube, not a position on the middle one.")] });

export const CANDIDATES = Object.freeze({
  "UD:Evident=Fh": { original: EVIDENT_ORIGINAL, alternatives: [EVIDENT_ALT(+1)] },
  "UD:Evident=Nfh": { original: EVIDENT_ORIGINAL, alternatives: [EVIDENT_ALT(-1)] },
  "UD:Person=1": { original: PERSON_ORIGINAL, alternatives: [NO_AXIS("person-is-its-own-dimension", "Person is a fourth dimension doing work in two axes; person-linked categories may belong to neither.")] },
  "UD:Person=3": { original: PERSON_ORIGINAL, alternatives: [NO_AXIS("person-is-its-own-dimension", "Person is a fourth dimension doing work in two axes; person-linked categories may belong to neither.")] },
  "UD:Clusivity=In": { original: CLUSIVITY_ORIGINAL, alternatives: [NO_AXIS("clusivity-is-person-by-number", "Clusivity is a product of person and number, not a placement of its own.")] },
  "UD:Clusivity=Ex": { original: CLUSIVITY_ORIGINAL, alternatives: [NO_AXIS("clusivity-is-person-by-number", "Clusivity is a product of person and number, not a placement of its own.")] },
  "UD:Mood=Imp": { original: [
    e("for", "literature", LMR, "Imperative/prohibitive is listed among the irrealis categories (relayed from Wikipedia's Irrealis mood page)."),
    e("against", "literature", LMR, "The research file's reading: imperative is not 'possible' in any obvious sense but 'to be made actual'."),
  ], alternatives: [NO_AXIS("imperative-is-to-be-made-actual", "An imperative asks for a state to be made actual; it fixes neither pole of possible/actual.")] },
  "PAN:role:agent": { original: ROLE_ORIGINAL, alternatives: [ROLE_ALT("Server (+1)")] },
  "PAN:role:object": { original: ROLE_ORIGINAL, alternatives: [ROLE_ALT("Operand (−1)")] },
  "PAN:role:recipient": { original: ROLE_ORIGINAL, alternatives: [ROLE_ALT(null)] },
  "PAN:role:instrument": { original: ROLE_ORIGINAL, alternatives: [ROLE_ALT(null)] },
  "UD:Number=Sing": { original: [
    e("for", "repo-measure", UDI, "Mood x Number: median V 0.071 over 20 treebanks, 17 below 0.2 and none at or above 0.5: one/many is separable from possible/actual in these annotations."),
    e("neutral", "literature", LMR, "Number is a family of different things (count, collective as a lexical class, clusivity, associative plural); dual against plural is not individual against collective."),
  ], alternatives: [] },
  "UD:Number=Plur": { original: [
    e("for", "repo-measure", UDI, "Mood x Number: median V 0.071 over 20 treebanks, 17 below 0.2 and none at or above 0.5."),
    e("neutral", "literature", LMR, "Number is a family of different things; plural is not collective."),
  ], alternatives: [] },
  "UD:Tense=Fut": { original: [
    e("neutral", "literature", LMR, "Unverified recall (Bybee et al. 1994): future markers are modal in origin, and many languages have no dedicated future. Sanskrit's inventory fuses tense and mood: six of ten lakāras are tense-like."),
  ], alternatives: [] },
});

/** The status of a candidate, computed from the directions of its evidence and nothing else. */
export function statusOf(evidence) {
  const f = evidence.some((x) => x.direction === "for"), a = evidence.some((x) => x.direction === "against");
  return f && a ? "mixed" : a ? "against" : f ? "for" : "untested";
}
