// karaka-map.mjs — the English names of the nine roles. (Until 2026-12-25 this file also held a second map from case tags and relations to roles: KARAKA_MAP, CASE_KARAKA, karakaOf and
// the particle table. Nothing imported them, and they disagreed with the table that labels rows (they read a nominative as the doer and an accusative as what is done-to by the case alone, and an
// oblique or a noun's modifier as the locus by default, where the live table leaves them unsettled or a relation between nominals). They are removed:
// ONE table labels a row by its case, CASE_ROLES in karaka-total.mjs, and one function labels rows, karakaRows there. What follows is the note that stood at the head of the old map.)
// The KARAKA MAP: UD case tags + deprels -> Panini's six semantic roles.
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
