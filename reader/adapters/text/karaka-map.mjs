// karaka-map.mjs — the KARAKA MAP: UD case tags + deprels -> Panini's six semantic roles.
// This is the upstream of Thrax's 8 parts of speech. Thrax's categories are Pattern-language
// surface forms; the kārakas are the semantic roles that ALL languages instantiate. The map is
// a DECLARED translation (like THRAX_MAP), with a named giver (Panini, Aṣṭādhyāyī, ~5th century BCE).
//
// The six kārakas:
//   kartṛ (कर्तृ) — agent/doer → nominative, nsubj
//   karman (कर्मन्) — patient/object → accusative, obj
//   karaṇa (करण) — instrument → instrumental, obl:instr
//   sampradāna (सम्प्रदान) — recipient → dative, iobj
//   apādāna (अपादान) — source/origin → ablative, obl:from
//   adhikaraṇa (अधिकरण) — locus/location → locative, obl:loc
//
// Genitive (ṣaṣṭhī) and vocative (sambodhana) are NOT kārakas — they are relations, not roles.
//
// THE SIX ARE PĀṆINI'S; THE OTHER THREE ARE THIS PROJECT'S. kāla (time), hetu (cause) and prayojana (purpose), listed below beside the six,
// are an extension made here and are not kārakas in the Aṣṭādhyāyī, where hetu names the one who gets another to act (1.4.55).
//
// THE MAP IS DECLARED, NOT MEASURED. It is a translation between two schemes (UD and Panini),
// not a fact inherited from either. A kāraka is a semantic role; a UD tag is a surface form.
// The mapping is a hypothesis, falsifiable by a language where the mapping fails.
//
// For Pattern languages (Sanskrit, Greek): kārakas are carried by case endings (vibhakti).
// For Figure languages (English): kārakas are carried by word order + function words.
// For Ground languages (Mandarin): kārakas are carried by particles + word order.
//
// The surface signal differs; the kāraka is the same. This is the "one river" principle:
// all tributaries carry the same kārakas to the same EOT marks.

// The English aliases — the same nine roles, readable. kartṛ is the AGENT, karman the PATIENT,
// adhikaraṇa the LOCUS (the place a thing sits in). The Sanskrit name is the role's name; the
// English alias is the role's meaning. Consumers speak either; the alias is a translation, never a
// second scheme.
export const KARAKA_EN = Object.freeze({
  "kartṛ": "agent",
  "karman": "patient",
  "karaṇa": "instrument",
  "sampradāna": "recipient",
  "apādāna": "source",
  "adhikaraṇa": "locus",
  "kāla": "time",
  "hetu": "cause",
  "prayojana": "purpose",
});

export const KARAKA_MAP = Object.freeze({
  // UD deprel -> kāraka (the relation carries the role)
  "nsubj": "kartṛ",
  "nsubj:pass": "karman",  // the passive SUBJECT is the patient (karmaṇi prayoga: expressed in the nominative, still karman); the agent is obl:agent
  "obj": "karman",
  "iobj": "sampradāna",
  "obl": "adhikaraṇa",     // default: locative (the most common oblique role)
  "obl:agent": "kartṛ",    // passive agent
  "obl:patient": "karman", // passive patient
  "obl:instr": "karaṇa",   // instrumental
  "obl:from": "apādāna",  // source/origin
  "obl:loc": "adhikaraṇa", // location
  "obl:tmod": "kāla",        // temporal (kāla, not a kind of locus)
  "obl:cause": "hetu",       // causal (hetu)
  "obl:purpose": "prayojana", // purposive (prayojana)
  "obl:goal": "prayojana",   // purposive (prayojana)
  "nmod": "adhikaraṇa",    // nominal modifier (often locative/genitive)
  "nmod:poss": "genitive", // possessive (NOT a kāraka — a relation)
  "appos": "adhikaraṇa",   // apposition (same entity, different description)
  "advcl": "adhikaraṇa",   // default: clausal modifier (often temporal/causal)
  "advcl:tcl": "kāla",     // temporal clause
  "advcl:caus": "hetu",    // causal clause
  "advcl:cond": "hetu",    // conditional (causal)
  "advcl:consec": "hetu",  // consequential (causal)
  "advcl:fin": "prayojana", // final/purposive clause
  "vocative": "vocative",  // NOT a kāraka (sambodhana)
  "root": null,            // the verb itself; no kāraka
  "aux": null,             // auxiliary; no kāraka
  "det": null,             // determiner; no kāraka
  "case": null,            // case marker; no kāraka
  "cc": null,              // conjunction; no kāraka
  "conj": null,            // coordinated; inherits from head
  "punct": null,           // punctuation; no kāraka
});

// UD Case feat -> kāraka (for Pattern languages where case endings carry roles)
export const CASE_KARAKA = Object.freeze({
  "Nom": "kartṛ",
  "Acc": "karman",
  "Ins": "karaṇa",
  "Dat": "sampradāna",
  "Abl": "apādāna",
  "Loc": "adhikaraṇa",
  // The extended 3 (kāla, hetu, prayojana) are carried by vibhakti compounds in Pattern langs,
  // not by single case endings. They appear as obl:tmod, obl:cause, obl:purpose in UD.
  "Gen": "genitive",   // NOT a kāraka
  "Voc": "vocative",   // NOT a kāraka
});

export const KARAKA_GIVER = "Panini, Aṣṭādhyāyī, ~5th century BCE (kāraka theory: semantic roles carried by surface forms). Pāṇini's six are kartṛ, karman, karaṇa, sampradāna, apādāna, adhikaraṇa; this project adds kāla, hetu and prayojana, which are not Pāṇini's kārakas and surface only as deprel subtypes in Pattern languages; genitive and vocative are relations, not roles";

// A ROLE AND A CASE ENDING ARE DIFFERENT THINGS (Pāṇini 2.3.1, anabhihite): in a passive the patient wears the nominative and the agent an
// instrumental or genitive. Where the relation itself says the voice, it decides before the ending does.
const VOICE_DECIDES = new Map([["nsubj:pass", "karman"], ["csubj:pass", "karman"], ["obl:agent", "kartṛ"]]);

/** Given a UD row (form, upos, feats, deprel, head), return the kāraka it carries, or null. */
export function karakaOf(row) {
  const byVoice = VOICE_DECIDES.get(String(row.deprel ?? ""));
  if (byVoice) return byVoice;
  // Genitive and vocative are NOT kārakas (relations, not roles). Check case first.
  const caseVal = attr(row.feats, "Case");
  if (caseVal === "Gen" || caseVal === "Voc") return null;
  // For Pattern languages: case ending carries the kāraka
  const c = CASE_KARAKA[caseVal];
  if (c && c !== "genitive" && c !== "vocative") return c;
  // For Ground languages: particle carries the kāraka
  const pk = GROUND_PARTICLE_KARAKA[String(row.form ?? "").trim()];
  if (pk && pk !== "genitive" && pk !== "nominalizer") return pk;
  // For Figure/Ground languages: deprel carries the kāraka. The FULL relation first (obl:instr, obl:tmod, advcl:cond,
  // nmod:poss ...), then its base: looking up only the base made every subtype entry above unreachable (all obl:* read
  // as adhikaraṇa; measured 2026-11-23 on hand rows and a real read).
  const d = String(row.deprel ?? "");
  const k = Object.hasOwn(KARAKA_MAP, d) ? KARAKA_MAP[d] : KARAKA_MAP[d.split(":")[0]];
  if (k && k !== "genitive" && k !== "vocative" && k !== "nominalizer") return k;
  // No UPOS fallback: a proper noun or pronoun under flat/conj/appos is not an agent because of its part of speech
  // ("John Smith": Smith is part of one name, not a second kartṛ). The sentence-level reading with the marker and
  // voice evidence is karaka-total.mjs::karakaRows, which the read uses.
  return null;
}

/** The kāraka a particle carries (for Ground languages where particles mark roles). */
const GROUND_PARTICLE_KARAKA = Object.freeze({
  "把": "karman",     // 把 marks the patient (accusative)
  "被": "karman",     // 被 marks the passive patient
  "給": "sampradāna", // 給 marks the recipient (dative)
  "向": "sampradāna", // 向 marks the recipient
  "從": "apādāna",    // 從 marks the source (ablative)
  "在": "adhikaraṇa", // 在 marks the locus (locative)
  "於": "adhikaraṇa", // 於 marks the locus
  "用": "karaṇa",     // 用 marks the instrument
  "以": "karaṇa",     // 以 marks the instrument
  "的": "genitive",    // 的 marks genitive (NOT a kāraka — a relation)
  // Extended 3 in Ground languages (particles + word order):
  "時": "kāla",        // 時 marks time (when)
  "時候": "kāla",      // 時候 marks time
  "因": "hetu",        // 因 marks cause (why)
  "因為": "hetu",      // 因為 marks cause
  "為": "prayojana",   // 為 marks purpose (what for)
  "為了": "prayojana", // 為了 marks purpose
});
export function particleKaraka(form, lang = "zh") {
  return GROUND_PARTICLE_KARAKA[String(form ?? "").trim()] ?? null;
}

const attr = (feats, key) => { if (!feats || feats === "_") return "_"; const p = feats.split("|").find((x) => x.startsWith(key + "=")); return p ? p.slice(key.length + 1) : "_"; };
