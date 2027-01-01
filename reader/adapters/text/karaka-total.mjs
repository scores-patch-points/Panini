// karaka-total.mjs — EVERY parse row gets exactly one Pāṇinian relation to its head. Total by construction.
//
// A map from single rows to roles (the old karaka-map.mjs, removed 2026-12-25) leaves most rows unlabelled (a determiner,
// an adposition, an auxiliary carries no kāraka) and it cannot see the evidence that decides a role, which in a
// Figure language sits on ANOTHER row: the adposition or subordinator child (the English vibhakti), the passive
// auxiliary of the head (the voice), the first conjunct (coordination). This module reads the whole sentence's
// rows and gives every row one label from a CLOSED set, so the labelling is a total function of the reader's rows:
//
//   the nine kārakas (participants of the action, P. 1.4.23-55): kartṛ, karman, karaṇa, sampradāna, apādāna,
//     adhikaraṇa, kāla, hetu, prayojana
//   kāraka        a participant whose kāraka is NOT determined among the nine (P. 1.4.23 "kārake", the heading
//                 all nine stand under). Honest underspecification, never a guess dressed as a role.
//   kriyā         the action itself (the predication the sentence is about)
//   the relations that are not kārakas:
//     sambandha       a nominal's relation to a nominal; the remainder (P. 2.3.50 ṣaṣṭhī śeṣe)
//     viśeṣaṇa        qualifies a nominal (amod, det, nummod, acl, clf)
//     kriyāviśeṣaṇa   qualifies the action without being a participant (advmod; a marker-less advcl)
//     samānādhikaraṇa same referent, another description (appos)
//     sambodhana      address (vocative; P. 2.3.47)
//     vibhakti        the row that CARRIES its head's role (case, mark): the marker, not the participant
//     sahāyaka        auxiliary or copula (tense, mood, voice of the action)
//     samuccaya       the coordinator itself (cc)
//     samāsa          part of one word or name (flat, compound, fixed, goeswith)
//     vākya           a clause linked by juxtaposition (parataxis, list, dislocated, reparandum)
//     nipāta          particle or expletive (discourse, expl)
//     virāma          punctuation (a pause)
//     aniścita        undetermined: the parser itself did not commit (UD dep, or no deprel at all)
//
// THE MAP IS DECLARED, NOT MEASURED. The givers: Pāṇini's Aṣṭādhyāyī for the roles and the
// heading; the Computational Paninian Grammar dependency scheme (AnnCorra, IIIT Hyderabad; the Hindi-Urdu Treebank
// labels k1..k7, r6, rh, rt, ccof, lwg__psp, rsym) as the precedent for labelling EVERY word of a sentence, kāraka or
// not. Totality is a property of the table (every UD v2 universal relation has an entry; the test enumerates them),
// not a claim of correctness: a total label can be wrong. Correctness needs a fixed external giver (a gold with
// roles), which this module does not have. `karakaCoverage` therefore reports the specific rate and the generic,
// contested and undetermined counts beside the 100%.
//
// Evidence order for one row (first that decides wins; `karakaVia` names it):
//   1. conj            -> the first conjunct's label (coordination shares the role; P. 2.3.46 sense of one vibhakti)
//   1a. question word  -> an asking or relative adverb the language's question-word table holds is the slot it asks for (`wh-gloss`)
//   1b. learned table  -> where the language has a role table: an argument's mark (relation, marker, case, class, voice, the verb) to its
//                         role, learned from role marks laid on trees; "defer" there falls through to the steps below (`learned-role:<key>`)
//   2a. learned voice  -> where the language has a passive table: a plain subject whose head the table reads as likelier passive is karman
//                         (`voice:learned:<key>`); the share rides on the row as `karakaVoice`
//   2. voice           -> nsubj/csubj of a passive head is karman (the patient expressed in the nominative: in
//                         Pāṇini's karmaṇi prayoga the patient is still karman); obl/agent marked "by" is kartṛ.
//                         A head is passive when any child carries a passive subtype (aux:pass, nsubj:pass, expl:pass, ...);
//                         the head's own Voice feature is NOT asked for a subject (deponents and middles carry it too)
//   3. deprel subtype  -> an explicit UD subtype (obl:agent, obl:tmod, advcl:cond, nmod:poss, ...)
//   4. marker          -> the row's case/mark child (+ its fixed children) looked up in the language's declared table;
//                         a phrase the table does not hold leaves the row generic with `marker_unlisted:<m>`
//   5. bare case       -> the row's own Case feat, ONLY when no adposition governs it (a governed case is the
//                         adposition's, not the role's: German "mit dem Messer" is Dat by government, karaṇa by role)
//   6. the relation    -> the base UD relation's default
// A language with no marker table reads markers as `no_marker_table:<stem>` (typed), never through English.

import { entryOf } from "../../kernel/entry-of.js";
import { priorJson, priorGeneration } from "../../the-fold/prior-source.mjs";
import { nounClassOfLemma } from "./panini-roles.mjs";

export const KARAKAS = Object.freeze(["kartṛ", "karman", "karaṇa", "sampradāna", "apādāna", "adhikaraṇa", "kāla", "hetu", "prayojana"]);

/** The closed label set with English aliases (the alias is a translation, never a second scheme). */
export const PANINI_LABELS = Object.freeze({
  "kartṛ": "agent", "karman": "patient", "karaṇa": "instrument", "sampradāna": "recipient", "apādāna": "source",
  "adhikaraṇa": "locus", "kāla": "time", "hetu": "cause", "prayojana": "purpose",
  "kāraka": "participant",
  "kriyā": "action",
  "sambandha": "relation", "viśeṣaṇa": "qualifier", "kriyāviśeṣaṇa": "adverbial", "samānādhikaraṇa": "apposition",
  "sambodhana": "address", "vibhakti": "role-marker", "sahāyaka": "auxiliary", "samuccaya": "coordinator",
  "samāsa": "compound-part", "vākya": "clause-link", "nipāta": "particle", "virāma": "pause", "aniścita": "undetermined",
});

const PARTICIPANT = new Set([...KARAKAS, "kāraka"]);
const FUNCTION_LABELS = new Set(["virāma", "vibhakti", "sahāyaka", "samuccaya", "samāsa", "nipāta", "sambodhana"]);   // the Pāṇinian labels of punctuation, case and mark words, auxiliaries and copulas, conjunctions, compounds and flat names, discourse words, vocatives
export const isParticipant = (label) => PARTICIPANT.has(label);

/** Every UD v2 universal relation (37) -> its default label. `null` for conj: it inherits (step 1). */
export const UD_RELATIONS = Object.freeze({
  root: "kriyā",
  nsubj: "kartṛ", csubj: "kartṛ",
  obj: "karman", ccomp: "karman", xcomp: "karman",
  iobj: "sampradāna",
  obl: "kāraka", orphan: "kāraka",
  nmod: "sambandha",
  advcl: "kriyāviśeṣaṇa", advmod: "kriyāviśeṣaṇa",
  acl: "viśeṣaṇa", amod: "viśeṣaṇa", nummod: "viśeṣaṇa", det: "viśeṣaṇa", clf: "viśeṣaṇa",
  appos: "samānādhikaraṇa",
  vocative: "sambodhana",
  case: "vibhakti", mark: "vibhakti",
  aux: "sahāyaka", cop: "sahāyaka",
  cc: "samuccaya",
  conj: null,
  flat: "samāsa", compound: "samāsa", fixed: "samāsa", goeswith: "samāsa",
  parataxis: "vākya", list: "vākya", dislocated: "vākya", reparandum: "vākya",
  discourse: "nipāta", expl: "nipāta",
  punct: "virāma",
  dep: "aniścita",
});

/** UD subtypes that decide a role outright. */
export const UD_SUBTYPES = Object.freeze({
  "nsubj:pass": "karman", "csubj:pass": "karman",
  // the subject of an outer clause ("MY HOPE was to get the facts") is set beside the whole clause: it does nothing in it
  "nsubj:outer": "samānādhikaraṇa", "csubj:outer": "samānādhikaraṇa",
  "obl:agent": "kartṛ", "obl:patient": "karman", "obl:instr": "karaṇa", "obl:benef": "sampradāna",
  "obl:from": "apādāna", "obl:source": "apādāna", "obl:loc": "adhikaraṇa", "obl:lmod": "adhikaraṇa",
  "obl:tmod": "kāla", "nmod:tmod": "kāla", "advcl:tcl": "kāla",
  "obl:cause": "hetu", "advcl:caus": "hetu", "advcl:cond": "hetu", "advcl:consec": "hetu",
  "obl:purpose": "prayojana", "obl:goal": "prayojana", "advcl:fin": "prayojana",
  "nmod:poss": "sambandha", "nmod:gen": "sambandha", "det:poss": "sambandha",
  "acl:relcl": "viśeṣaṇa", "compound:prt": "samāsa", "aux:pass": "sahāyaka",
});

/** Bare-case vibhakti (no adposition governs the row). Ordered candidates: the first is assigned, the rest are the contested band. */
export const CASE_ROLES = Object.freeze({
  Ins: ["karaṇa"], Dat: ["sampradāna"], Abl: ["apādāna"], Loc: ["adhikaraṇa", "kāla"],
  Ine: ["adhikaraṇa"], Ade: ["adhikaraṇa"], Sup: ["adhikaraṇa"], Ela: ["apādāna"], Del: ["apādāna"],
  Ill: ["karman", "sampradāna"], All: ["sampradāna", "karman"], Lat: ["karman", "sampradāna"],
  Tem: ["kāla"], Cau: ["hetu"], Ben: ["sampradāna"], Gen: ["sambandha"], Voc: ["sambodhana"],
});

// ── the marker tables (declared per language; the giver is named with each) ─────────────────────────────────────
// Keys are the marker phrase read off the rows: the case/mark child's lemma plus its `fixed` children, lowercased.
// Values are ordered candidates (first assigned; more than one = contested, the band reported with its width).
// English: the prepositions and subordinators ARE the vibhakti of a Figure language. Giver: Pāṇini's definitions
// applied to the English function words (1.4.24 apādāna "fixed point of departure", 1.4.32 sampradāna, 1.4.42 karaṇa
// "most effective means", 1.4.45 adhikaraṇa "the substratum", 2.3.23 hetu, 3.3.10 tumun for purpose); the readings of
// each English marker follow the standard senses in CGEL (Huddleston & Pullum 2002, ch. 7 and 8).
const ENG_CASE = {
  in: ["adhikaraṇa", "kāla"], at: ["adhikaraṇa", "kāla"], on: ["adhikaraṇa", "kāla"], inside: ["adhikaraṇa"],
  within: ["adhikaraṇa", "kāla"], among: ["adhikaraṇa"], amongst: ["adhikaraṇa"], near: ["adhikaraṇa"],
  under: ["adhikaraṇa"], over: ["adhikaraṇa", "kāla"], above: ["adhikaraṇa"], below: ["adhikaraṇa"],
  beneath: ["adhikaraṇa"], beside: ["adhikaraṇa"], between: ["adhikaraṇa", "kāla"], behind: ["adhikaraṇa"],
  across: ["adhikaraṇa"], along: ["adhikaraṇa"], around: ["adhikaraṇa", "kāla"], beyond: ["adhikaraṇa"],
  upon: ["adhikaraṇa"], throughout: ["adhikaraṇa", "kāla"], about: ["adhikaraṇa"], concerning: ["adhikaraṇa"],
  regarding: ["adhikaraṇa"], "with regard": ["adhikaraṇa"], "with respect": ["adhikaraṇa"],
  during: ["kāla"], after: ["kāla"], before: ["kāla"], until: ["kāla"], till: ["kāla"], since: ["kāla", "hetu"],
  from: ["apādāna"], "out of": ["apādāna"], "away from": ["apādāna"], off: ["apādāna"],
  with: ["karaṇa"], by: ["karaṇa", "adhikaraṇa"], through: ["karaṇa", "adhikaraṇa"], via: ["karaṇa"],
  "by means": ["karaṇa"],
  to: ["sampradāna", "karman"], toward: ["sampradāna", "karman"], towards: ["sampradāna", "karman"],
  into: ["karman", "adhikaraṇa"], onto: ["karman", "adhikaraṇa"],
  for: ["sampradāna", "prayojana", "kāla"],
  because: ["hetu"], "because of": ["hetu"], "due to": ["hetu"], "owing to": ["hetu"], "on account": ["hetu"],
  of: ["sambandha"],
};
const ENG_MARK = {
  because: ["hetu"], since: ["kāla", "hetu"], as: ["kriyāviśeṣaṇa"], if: ["hetu"], unless: ["hetu"],
  "in case": ["hetu"], when: ["kāla"], whenever: ["kāla"], while: ["kāla"], after: ["kāla"], before: ["kāla"],
  until: ["kāla"], till: ["kāla"], once: ["kāla"],
  "in order": ["prayojana"], "so that": ["prayojana"], "so as": ["prayojana"], to: ["prayojana"], lest: ["prayojana"],
  although: ["kriyāviśeṣaṇa"], though: ["kriyāviśeṣaṇa"], whereas: ["kriyāviśeṣaṇa"], like: ["kriyāviśeṣaṇa"],
};
// Mandarin and Classical Chinese: the particle table, by role (it once stood a second time in karaka-map.mjs as GROUND_PARTICLE_KARAKA). 的 is sambandha, never a kāraka.
const ZH_CASE = {
  "把": ["karman"], "被": ["kartṛ"], "給": ["sampradāna"], "给": ["sampradāna"], "向": ["sampradāna"], "從": ["apādāna"], "从": ["apādāna"],
  "在": ["adhikaraṇa"], "於": ["adhikaraṇa"], "于": ["adhikaraṇa"], "用": ["karaṇa"], "以": ["karaṇa"],
  "時": ["kāla"], "时": ["kāla"], "因": ["hetu"], "因為": ["hetu"], "因为": ["hetu"], "為": ["prayojana"], "为": ["prayojana"],
  "為了": ["prayojana"], "为了": ["prayojana"], "的": ["sambandha"],
};

// Ancient Greek: the prepositions and subordinators, keyed by lemma. A DRAFT (2026-11-30), hand-made, NOT ratified and NOT checked against the book:
// Pāṇini's role definitions (as for English above) applied to the Greek words, following the standard senses in Smyth, Greek Grammar (prepositions;
// final, causal, temporal and conditional clauses), written from memory. A preposition whose sense changes with its case lists its senses in order.
// Measured on UD_Ancient_Greek-PROIEL dev gold rows (EXPLORATORY, 2026-11-30, one run, 1,019 sentences): participants given one of the nine roles
// 3,113 of 3,912 (79.6%) -> 4,017 of 4,113 (97.7%); unlisted marker uses 949 -> 52. Coverage, not correctness: no gold roles were scored.
// It takes precedence over the one-marker prior native/priors-shipped/marker-table-grc.json, which is left in place for its builder to replace.
const GRC_CASE = {
  "ἐν": ["adhikaraṇa", "kāla"], "εἰς": ["karman", "adhikaraṇa"], "ἐκ": ["apādāna"], "ἀπό": ["apādāna"],
  "πρός": ["sampradāna", "karman"], "ἐπί": ["adhikaraṇa", "kāla"], "κατά": ["adhikaraṇa"], "περί": ["adhikaraṇa"],
  "παρά": ["apādāna", "adhikaraṇa"], "μετά": ["karaṇa", "kāla"], "σύν": ["karaṇa"], "διά": ["hetu", "karaṇa"],
  "ὑπό": ["kartṛ", "adhikaraṇa"], "ὑπέρ": ["prayojana", "adhikaraṇa"], "ἕνεκα": ["hetu", "prayojana"],
  "πρό": ["kāla", "adhikaraṇa"], "ἕως": ["kāla"], "ἄχρι": ["kāla"], "μέχρι": ["kāla"], "ἀνά": ["adhikaraṇa"],
  "ἐνώπιον": ["adhikaraṇa"], "ἔμπροσθεν": ["adhikaraṇa"], "ὀπίσω": ["adhikaraṇa"], "ἔξω": ["adhikaraṇa"], "ἅμα": ["kāla"],
};
const GRC_MARK = {
  "ἵνα": ["prayojana"], "ὅπως": ["prayojana"], "μήποτε": ["prayojana"], "εἰ": ["hetu"], "ἐάν": ["hetu"],
  "ἐπεί": ["hetu", "kāla"], "ἐπειδή": ["hetu", "kāla"], "διότι": ["hetu"], "ὅτε": ["kāla"], "ὅταν": ["kāla"],
  "ἕως": ["kāla"], "πρίν": ["kāla"], "ὡς": ["kriyāviśeṣaṇa"],
};

export const MARKER_TABLES = Object.freeze({
  grc: Object.freeze({ case: Object.freeze(GRC_CASE), mark: Object.freeze(GRC_MARK), passiveAgent: "ὑπό", giver: "DRAFT, unratified: Pāṇini's roles applied to Greek prepositions and subordinators, senses after Smyth (from memory)" }),
  eng: Object.freeze({ case: Object.freeze(ENG_CASE), mark: Object.freeze(ENG_MARK), passiveAgent: "by", giver: "Pāṇini 1.4.24-45, 2.3.23, 3.3.10 applied to English function words; senses per CGEL ch. 7-8" }),
  zh: Object.freeze({ case: Object.freeze(ZH_CASE), mark: Object.freeze(ZH_CASE), passiveAgent: null, giver: "karaka-map.mjs GROUND_PARTICLE_KARAKA (被 introduces the agent of a passive)" }),
});
const STEM_TABLE = { grc: "grc", eng: "eng", en: "eng", zh: "zh", cmn: "zh", lzh: "zh", zho: "zh" };
// DATA-DERIVED ENTRIES (brief of 2026-11-25, Fix 6): a prior `karaka-markers-<table>.json` (native/scripts/build-karaka-markers.mjs, from a treebank's own glosses) adds marker entries to a
// hardcoded table; each entry carries its evidence (the gloss, the relation, the count) in `table.learned`. A DECLARED entry is never overridden; with no prior the table is
// the declared one, unchanged. This is how the classical possessive marker reaches `markerTableFor("lzh")` without being typed here.
const withLearned = (key, base) => {
  const L = priorJson(`karaka-markers-${key}.json`);
  return L && (L.case || L.mark) ? Object.freeze({ ...base, case: Object.freeze({ ...(L.case ?? {}), ...base.case }), mark: Object.freeze({ ...(L.mark ?? {}), ...base.mark }), learned: Object.freeze({ file: `karaka-markers-${key}.json`, evidence: L.evidence ?? {}, provenance: L.provenance ?? null }) }) : base;
};
// THE VIBHAKTI SLOT, for any language: a prior `vibhakti-<stem>.json` (native/scripts/build-vibhakti.mjs) adds entries keyed "marker|Case", the Case
// of the governed word. Such a key is asked before the marker alone; entries for a marker alone never override a declared one. No prior, no change.
const withVibhakti = (key, base) => {
  const V = priorJson(`vibhakti-${key}.json`);
  if (!V?.case) return base;
  const cased = Object.fromEntries(Object.entries(V.case).filter(([k]) => k.includes("|"))), bare = Object.fromEntries(Object.entries(V.case).filter(([k]) => !k.includes("|")));
  const b = base ?? { case: {}, mark: {}, passiveAgent: null, giver: V.giver ?? "prior" };
  return Object.freeze({ ...b, case: Object.freeze({ ...bare, ...b.case, ...cased }), mark: b.mark, agents: Object.freeze([...(V.agents ?? [])]), vibhakti: Object.freeze({ file: `vibhakti-${key}.json`, standing: V.standing ?? null, giver: V.giver ?? null }) });
};
// THE LEARNED ROLE TABLE (RoleTable@1, roles-<stem>.json; Panini beliefs-build/roles-gold/learn-final.mjs): the MARK of an argument, which is its
// relation, its marker word(s), the kind of thing it names (time or place, from noun-kinds-<stem>.json), its case, its word class, the head's voice
// and the head's class, together; learned from human roles, backed off to fewer parts only where the fuller mark was never seen. Where the
// majority there was a role that is not a kāraka the table knows ("defer"), the rules below decide as before. No prior, no change.
// Pāṇini decides what the table never may: the subject of an active verb is kartṛ, the independent one.
// WHERE A ROLE TABLE COMES FROM (2026-12-25): the repo's own tables first (tables/roles-<stem>.json.gz, RoleTable@1, built by scripts/build-role-table.mjs from role marks on permitted trees and
// found through the one door's list of table homes), then the priors (roles-<stem>.json, RoleTable@0: the English table of 2026-12-04). A language with neither reads by the rules below, as before.
// Two things the older table fixed by how it was wired are carried in the table object and not typed below: `noCase`, what stands in a key for a word with no case (the 2026-12-04 wiring writes
// "null" there while its builder wrote "-", so that table's fullest grammar key is met only by a word that has a case: found 2026-12-25, left as it reads because no unseen English marks exist to
// judge a change); and `twin`, the two wordings of one participant whose counts are pooled (for that table an indirect object and a "to" phrase; a new table names its own in its header or has none).
const _roleTables = new Map();
// THE VERBS WHOSE PLAIN OBJECT IS WHAT THEY GO FROM: VerbNet 3's class 51.2 (leave: its object is the Initial_Location) and 10.11 (resign: the post or place given up), off the class table the reader already
// holds (verbnet-classes-en.json: any sense of the lemma, so two classes that would mislead are passed over: 23, taking apart ("split the room"), and 51.3, a manner of moving, whose object is the path ("walked the garden")).
const sourceAsObject = (head, places) => {
  if (head?.upos !== "VERB" || !places?.verbClasses) return false;
  const c = entryOf(priorJson(places.verbClasses)?.classes ?? {}, low(head)) ?? [];
  return c.some((x) => x === "51.2" || x === "10.11") && !c.some((x) => x.startsWith("23.") || x.startsWith("51.3"));
};
/** the class table sourceAsObject needs, by name, where it was not handed in (it comes from the library, FOLD_LIBRARY, with no default); null where it is here or none is named */
const classesMissing = (places) => (places?.verbClasses && !priorJson(places.verbClasses)?.classes ? places.verbClasses : null);
const _placeNouns = new Map();
const placeNounsFor = (stem) => {
  const s = String(stem ?? "").toLowerCase();
  if (!_placeNouns.has(s)) { let T = null; if (IS_NODE) { try { for (const d of featctxDirs()) { const f = nodePath.join(d, `noun-places-${s}.json.gz`); if (nodeFs.existsSync(f)) { T = JSON.parse(nodeZlib.gunzipSync(nodeFs.readFileSync(f))); break; } } } catch { T = null; } } _placeNouns.set(s, T?.words ? { words: new Set(T.words), verbClasses: T.verbClasses ?? null } : null); }
  return _placeNouns.get(s);
};
export const roleTableOf = (T, kinds = null) => (T?.table ? { table: T.table, kinds: kinds ?? T.kinds ?? {}, actions: new Set(T.predNouns ?? []), giver: T.giver ?? null, noCase: T.schema === "RoleTable@1" ? "-" : "null", twin: T.schema === "RoleTable@1" ? T.twin ?? null : ["|iobj|-", "|obl|to"] } : null);
/** which nouns of a language name a time or a place (scripts/build-noun-kinds.mjs: what the dictionary first explains them by), from this reader's tables; else the file in the priors; null where neither holds one */
const _nounKinds = new Map();
const nounKindsFor = (stem) => {
  if (!_nounKinds.has(stem)) { let K = null; if (IS_NODE) { try { for (const d of featctxDirs()) { const f = nodePath.join(d, "noun-kinds.json.gz"); if (nodeFs.existsSync(f)) { K = JSON.parse(nodeZlib.gunzipSync(nodeFs.readFileSync(f))).languages?.[stem] ?? null; break; } /* one file for every language; only this one is kept */ } } catch { K = null; } } _nounKinds.set(stem, K ?? priorJson(`noun-kinds-${stem}.json`)?.kinds ?? null); }
  return _nounKinds.get(stem);
};
const roleTableFor = (stem) => {
  const s = String(stem ?? "").toLowerCase();
  if (!_roleTables.has(s)) {
    let own = null; if (IS_NODE) { try { for (const d of featctxDirs()) { const f = nodePath.join(d, `roles-${s}.json.gz`); if (nodeFs.existsSync(f)) { own = JSON.parse(nodeZlib.gunzipSync(nodeFs.readFileSync(f))); break; } } } catch { own = null; } }
    const T = own ?? priorJson(`roles-${s}.json`), N = own ? null : priorJson(`noun-kinds-${s}.json`); _roleTables.set(s, roleTableOf(T, N?.kinds ?? null));
  }
  return _roleTables.get(s);
};
// THE PASSIVE THE PARSE DOES NOT MARK (2026-12-25; tables/passive-subject-<stem>.json.gz, scripts/build-passive-subject.mjs). The voice rule sees a passive through a child with a passive subtype. Many
// parses write none ("fue construida", "è stato costruito": a plain subject, a plain auxiliary), and then the thing built stood in the doer's slot. The head's own Voice=Pass cannot be a rule: deponents
// and middles carry it. So it is counted, a language at a time: in the reader's own parse of the treebank's fitting sentences, how often a plain subject is one the trees mark passive, given what the
// reader sees on its head (voiceKeys). No table for a language: nothing changes there.
const _voiceTables = new Map();
const voiceTableFor = (stem) => {
  const s = String(stem ?? "").toLowerCase();
  if (!_voiceTables.has(s)) { let T = null; if (IS_NODE) { try { for (const d of featctxDirs()) { const f = nodePath.join(d, `passive-subject-${s}.json.gz`); if (nodeFs.existsSync(f)) { T = JSON.parse(nodeZlib.gunzipSync(nodeFs.readFileSync(f))); break; } } } catch { T = null; } } _voiceTables.set(s, T?.table ? { table: T.table } : null); }
  return _voiceTables.get(s);
};
/** what the reader sees on a subject's head, as the passive table is keyed, most specific first: the head's lemma; its auxiliaries, copula and expletives by lemma; its verb form and voice; then the language's own rate */
export function voiceKeys(head, kids) {
  const helpers = kids.filter((c) => ["aux", "cop", "expl"].includes(baseOf(c.deprel))).map((c) => `${baseOf(c.deprel)}:${String(c.lemma ?? c.form).toLowerCase()}`).join("+") || "-";
  const form = attr(head.feats, "VerbForm") ?? "-", voice = attr(head.feats, "Voice") ?? "-";
  return [`${String(head.lemma ?? "").toLowerCase()}|${helpers}|${form}|${voice}`, `${helpers}|${form}|${voice}`, `${form}|${voice}`, "*"];
}
/** the share of "passive" for a head, backed off from the language's rate to the fullest mark that was met (Witten-Bell, as the role table); null when the table holds nothing for it */
export function passiveShare(voiceTable, head, kids) {
  let dist = null, used = null;
  for (const k of [...voiceKeys(head, kids)].reverse()) { const c = voiceTable.table[k]; if (!c) continue; used = k; const n = (c.pass ?? 0) + (c.plain ?? 0), T = Object.keys(c).length;
    dist = dist ? { pass: ((c.pass ?? 0) + T * dist.pass) / (n + T), plain: ((c.plain ?? 0) + T * dist.plain) / (n + T) } : { pass: (c.pass ?? 0) / n, plain: (c.plain ?? 0) / n }; }
  return dist ? { pass: dist.pass, plain: dist.plain, key: used } : null;
}
/** a head with any passive sign: a child the parse marks passive, or its own Voice=Pass (the voice part of an argument's mark; NOT what makes a subject done-to) */
export const passiveSign = (head, kids) => kids.some((c) => String(c.deprel ?? "").endsWith(":pass")) || attr(head?.feats, "Voice") === "Pass";
/** is this row one the role table is asked about: an argument of a predicate. Never a subject (voice decides it, and Pāṇini makes an active one kartṛ), never a function row, and under a noun only when the noun names an action */
export const roleAsked = (r, head, actions) => {
  const b = baseOf(r.deprel); if (!head || !r.deprel || b === "conj" || b === "nsubj" || b === "csubj" || FUNCTION_LABELS.has(UD_RELATIONS[b])) return false;
  return !(["NOUN", "PROPN", "PRON"].includes(head.upos) && !actions.has(String(head.lemma ?? "").toLowerCase()));
};
/** THE MARK OF AN ARGUMENT as the role table is keyed, most specific first; `own` is the adverb's own word. The builder of a table and the labeller ask this one function, so a key cannot drift between them. */
export function roleKeys(r, head, kids, { kinds = {}, passive = false, noCase = "-" } = {}) {
  const d = String(r.deprel ?? ""), b = baseOf(d), lemma = String(r.lemma ?? "").toLowerCase(), verb = String(head.lemma ?? "").toLowerCase();
  const marker = kids.filter((c) => c.deprel === "case" || c.deprel === "mark").map((c) => String(c.lemma ?? c.form).toLowerCase()).join("+") || "-";
  const kind = entryOf(kinds, lemma) ?? "other", voice = passive ? "pass" : "act", Case = attr(r.feats, "Case") ?? noCase;
  return { own: r.upos === "ADV" ? `ADV|${lemma}|${head.upos}` : null, keys: [`V|${verb}|${d}|${marker}|${kind}`, `V|${verb}|${d}|${marker}`, `${d}|${marker}|${kind}|${Case}|${r.upos}|${voice}|${head.upos}`, `${d}|${marker}|${kind}`, `${d}|${marker}|${voice}|${head.upos}`, `${b}|${marker}`, `${b}`] };
}
const _markerCache = new Map(), _mergedTables = new Map(); let _markerGeneration = -1;   // _mergedTables: one object per table, so stems that share a table share it
export const markerTableFor = (stem) => {
  const s = String(stem ?? "").toLowerCase();
  if (_markerGeneration !== priorGeneration()) { _markerCache.clear(); _mergedTables.clear(); _markerGeneration = priorGeneration(); }
  if (_markerCache.has(s)) return _markerCache.get(s);
  // 1. Hardcoded tables (hand-authored, high quality) take precedence
  const hardcoded = MARKER_TABLES[STEM_TABLE[s]] ?? null;
  if (hardcoded) {
    const key = STEM_TABLE[s]; if (!_mergedTables.has(key)) _mergedTables.set(key, withVibhakti(key, withLearned(key, hardcoded)));
    _markerCache.set(s, _mergedTables.get(key)); return _mergedTables.get(key);
  }
  // 2. Try priors (mechanically extracted from UD treebanks)
  let fromPrior = null;
  try {
    const p = priorJson("marker-table-" + s + ".json");
    if (p && p.case && p.mark) {
      fromPrior = Object.freeze({ case: Object.freeze(p.case), mark: Object.freeze(p.mark), passiveAgent: p.passiveAgent ?? null, giver: p.giver ?? "prior" });
    }
  } catch (e) { /* no prior: fall through */ }
  fromPrior = withVibhakti(s, fromPrior);
  _markerCache.set(s, fromPrior);
  return fromPrior;
};

const attr = (feats, key) => { if (!feats || feats === "_") return null; for (const p of String(feats).split("|")) { const i = p.indexOf("="); if (i > 0 && p.slice(0, i) === key) return p.slice(i + 1); } return null; };
const baseOf = (deprel) => { const d = String(deprel ?? ""); const i = d.indexOf(":"); return i < 0 ? d : d.slice(0, i); };
const low = (r) => String(r?.lemma ?? r?.form ?? "").toLowerCase();

// a TIME noun tells an ambiguous locative-temporal marker ("in", "on", "at", …) its reading; the class is the shipped
// WordNet first-sense prior (nounClassOfLemma carries WordNet's own plural morphology). NUM = a four-digit year (a form, not language).
let _timeNouns = null;
const timeNouns = () => { if (_timeNouns === null) _timeNouns = (priorJson("noun-class-en.json") ?? {}).classes ?? {}; return _timeNouns; };
// ENGLISH asks its own first-sense class. ANOTHER LANGUAGE asks the nouns filed for it (tables/noun-kinds.json.gz, scripts/build-noun-kinds.mjs; else the priors' noun-kinds-<stem>.json); with none filed
// it is asked as English was, which finds only the words the two happen to share.
export const isTimeNoun = (r, stem = "eng") => {
  const u = r?.upos;
  if (u === "NUM") { const f = String(r.form ?? "").trim(); const n = Number(f); return f.length === 4 && Number.isInteger(n) && String(n) === f && n >= 1000 && n <= 2099; }
  if (u !== "NOUN" && u !== "PROPN") return false;
  const s = String(stem ?? "").toLowerCase(), own = s === "eng" || s === "en" ? null : nounKindsFor(s);
  if (own) return String(entryOf(own, low(r)) ?? "").includes("time");
  return nounClassOfLemma(low(r), timeNouns()) === "time";
};

// WHAT A QUESTION WORD HOLDS OPEN, by the sort its language's table gives it. Only the four that were measured
// (hypercube/RESULT-CUBE-QUESTIONS.json, RESULT-CUBE-HOW.json, RESULT-CUBE-THUS.json; exploratory): place and time open the Ground,
// reason opens what the clause is within, and manner opens the Pattern of the predicate: "how did it run" is "what kind of" pointed
// at the verb, as "thus" is "such". Manner is said only over a verb. Any other sort has no entry: a typed gap, never a guess.
const ASKS = Object.freeze({
  place: Object.freeze({ grain: "Ground" }), time: Object.freeze({ grain: "Ground" }), reason: Object.freeze({ axis: "within" }),
  manner: Object.freeze({ grain: "Pattern", of: "predicate" }),
});

/**
 * karakaRows(rows, { stem }) — label every row of ONE sentence. Returns new row objects with:
 *   panini          one label of PANINI_LABELS (never null)
 *   karaka          one of the nine KARAKAS, or null (a non-kāraka relation, or a generic participant)
 *   karakaVia       the evidence that decided it ("conj", "voice", "deprel-subtype", "marker:<m>", "case:<C>", "relation:<d>", ...)
 *   karakaContested the other candidates when the evidence was ambiguous (omitted when it was not)
 *   karakaGap       what the label was not able to ask, by name (omitted where nothing was missing): verb_class_not_asked:<table>, an object that names a place, the verb's class table not handed in
 *   karakaVoice     on a subject the passive table weighed: { karman: share, kartṛ: share } (omitted where the table was not asked or gave passive no share)
 *   karakaRivals    where the learned table weighed the role: every role it left standing with its share, largest first (omitted when only one was left)
 *   asks            on a question adverb whose sort was measured: the coordinate it holds open (omitted otherwise)
 */
export function karakaRows(rows, { stem = "eng", whSlots = undefined, roles: rolesGiven = undefined, voice: voiceGiven = undefined } = {}) {
  if (!Array.isArray(rows)) return rows;
  const byId = new Map(rows.map((r) => [r.id, r]));
  const kids = new Map();
  for (const r of rows) { if (!kids.has(r.head)) kids.set(r.head, []); kids.get(r.head).push(r); }
  for (const list of kids.values()) list.sort((a, b) => a.id - b.id);
  const childrenOf = (id) => kids.get(id) ?? [];
  // A PASSIVE HEAD is one with any child the parse marks passive (2026-12-25): the auxiliary, the subject, or the reflexive word of a passive said with one ("se venden casas": expl:pass beside a plain nsubj).
  // Only the first two were asked, so the houses were the doer of their own sale. Spanish dev, human marks: of the subjects beside such a word 146 are marked done-to and 11 the doer (eval/roles).
  const passive = (id) => childrenOf(id).some((c) => String(c.deprel ?? "").endsWith(":pass"));
  const table = markerTableFor(stem), roles = rolesGiven === undefined ? roleTableFor(stem) : rolesGiven;   // a role table handed in (eval/roles: the ladder and the dealt control), or null for none
  const passiveAny = (id) => passiveSign(byId.get(id), childrenOf(id));
  // the passive the parse does not mark: asked only of a head with no passive-marked child, once a head; `pass` is the share, taken when passive is the likelier
  const voiceTable = voiceGiven === undefined ? voiceTableFor(stem) : voiceGiven, _learned = new Map();
  const learnedVoice = (id) => { if (!voiceTable || !byId.get(id) || passive(id)) return null; if (!_learned.has(id)) _learned.set(id, passiveShare(voiceTable, byId.get(id), childrenOf(id))); return _learned.get(id); };
  const learnedPassive = (id) => { const v = learnedVoice(id); return !!v && v.pass > v.plain; };
  const wh = whSlots === undefined ? whSlotsFor(stem) : whSlots;   // the language's question words by the slot they ask for (Panini ud-whslots-<code>); none: the old label stands

  // a sort the table leaves as "manner|degree" is settled by what the word stands on: a verb is asked its manner, an adjective or an adverb its degree, anything else is left open
  const sortOf = (r, sort) => (sort === "manner|degree" ? ({ VERB: "manner", ADJ: "degree", ADV: "degree" })[byId.get(r.head)?.upos] ?? null : sort ?? null);

  // the marker phrases on a row: each case/mark child with its fixed children, in surface order
  const markersOf = (r) => {
    const out = [];
    for (const c of childrenOf(r.id)) {
      const b = baseOf(c.deprel);
      if (b !== "case" && b !== "mark") continue;
      const fixed = childrenOf(c.id).filter((f) => baseOf(f.deprel) === "fixed").map(low);
      out.push({ kind: b, phrase: [low(c), ...fixed].join(" "), head: low(c) });
    }
    return out;
  };

  const doerSaid = (r) => !passiveAny(r.head) && !learnedPassive(r.head) && childrenOf(r.head).some((c) => c.id !== r.id && (c.deprel === "nsubj" || c.deprel === "csubj"));

  // only under a verb, and never for a genitive: a noun's or adjective's understood subject is what it is said OF, not a doer, and a genitive on an action word is its doer said ("his settlement", "my not rising")
  const doerUnderstood = (r) => (passiveAny(r.head) || byId.get(r.head)?.upos !== "VERB" || baseOf(r.deprel) === "nmod" ? 0 : byId.get(r.head)?.understood?.subject?.find((c) => c.id !== r.id && c.share !== undefined)?.share ?? 0);

  // THE RIVALS ARE KEPT (2026-12-24). The learned table gives a whole distribution over roles for an argument; only its best was returned, so a reader of the row could not tell "karman, 0.97" from
  // "karman, 0.36 against adhikaraṇa 0.33". The distribution as it stood when the role was taken (after the one-doer rule) rides on the row as `karakaRivals`: role -> share, largest first, to two places,
  // those that round to nothing left out, and only where more than one role is left. "defer" is the table's own share for "let the marker decide"; where it is largest the role is the marker's and
  // karakaVia says so. Nothing here changes which role is chosen.
  let weighed = null, weighedVoice = null;
  const rivalsOf = (dist) => { const e = Object.entries(dist).map(([k, v]) => [k, Math.round(v * 100) / 100]).filter(([, v]) => v > 0).sort((p, q) => q[1] - p[1] || (p[0] < q[0] ? -1 : 1)); return e.length > 1 ? Object.fromEntries(e) : null; };
  const decide = (r) => { weighed = null; weighedVoice = null; const x = decide0(r); return x && (weighed || (weighedVoice && !x.voice)) ? { ...x, ...(weighed ? { rivals: weighed } : {}), ...(weighedVoice && !x.voice ? { voice: weighedVoice } : {}) } : x; };
  const decide0 = (r) => {
    const d = String(r.deprel ?? "");
    const b = baseOf(d);
    if (!d) return { panini: "aniścita", via: "no_deprel" };
    if (b === "conj") return null; // inherits after the first pass
    if (d === "nsubj:outer" || d === "csubj:outer") return { panini: UD_SUBTYPES[d], via: "deprel-subtype" };   // before voice: an outer subject of a passive clause is not its done-to either
    // 1a. a QUESTION WORD is the slot it asks for ("where" is the locus, "when" the time, "why" the reason): the language's table, built from each word's dictionary gloss (Panini scripts/build-whslots.mjs).
    // A question word's slot is its table's to give, so this is asked BEFORE the learned table (2026-12-25: the learned table, wired three days after this step, answered "where" by the word itself
    // and the route said so; karaka-wh.test.mjs). The learned table's own-word key is not asked for a word this table holds, marked asking or not.
    // The word asks for its slot WHEREVER it stands (2026-12-27): "Where is the ball?" makes the question word the predicate (the doing, to be, is understood) and it was left "the action". Passed over: a row that carries another's role or joins words, and elsewhere than as an adverb one with its own marker ("from where" is the marker's).
    const whWord = (wh ? wh[`${low(r)}|${r.upos}`] ?? null : null) ?? r.askSlot ?? null;   // askSlot: the dictionary's own asking words, for those the trees never marked (asking-words.js)
    // the asking word and its case word together, where the dictionary holds the two as one asking adverb ("por qué", why): the case word alone would name another slot
    const both = wh && String(attr(r.feats, "PronType") ?? "").split(",").includes("Int") ? markersOf(r).map((m) => [m.phrase, wh[`${m.phrase} ${low(r)}|ADV`]]).find((x) => x[1]) : null;
    if (both && !FUNCTION_LABELS.has(UD_RELATIONS[b])) return { panini: both[1].slot, via: `wh-gloss:${both[0]} ${low(r)}`, sort: sortOf(r, both[1].sort) };
    if (!FUNCTION_LABELS.has(UD_RELATIONS[b]) && whWord && (b === "advmod" || !markersOf(r).length) && String(attr(r.feats, "PronType") ?? "").split(",").some((x) => x === "Int" || x === "Rel")) return { panini: whWord.slot, via: `wh-gloss:${low(r)}`, sort: sortOf(r, whWord.sort) };
    // 1a''. A PLACE LEFT, SAID AS A PLAIN OBJECT ("left the kitchen"): the trees' role marks call it the done-to, as they do the thing left behind ("left the cake"), so the learned table cannot tell them apart.
    // Told apart by data, never by a list of verbs: the verb's VerbNet class (sourceAsObject) and the object's WordNet hypernyms (tables/noun-places-<stem>). The done-to reading is kept beside it.
    // Only English has these two files (the noun table names the class table that goes with it). A second object, a result ("left the kitchen clean") or a clause under the verb is another frame and is left as it was.
    if (d === "obj" && sourceAsObject(byId.get(r.head), placeNounsFor(stem)) && (r.upos === "NOUN" || r.upos === "PROPN") && placeNounsFor(stem).words.has(low(r)) && !childrenOf(r.head).some((c) => ["iobj", "xcomp", "ccomp"].includes(baseOf(c.deprel))))
      return { panini: "apādāna", via: `source-object:${low(byId.get(r.head))}`, contested: ["karman"] };
    // 1b. the learned table, for an argument of a predicate (an active subject stays Pāṇini's kartṛ)
    // an argument of a predicate (what the table was learned on; roleAsked). Never a subject: voice decides it (rule 2), and Pāṇini makes an active one kartṛ; under a noun only when the noun names
    // an action, whose genitive carries kārakas (Pāṇini 2.3.65); otherwise ṣaṣṭhī between nominals is sambandha
    // a mark, an auxiliary, a conjunction, a compound part, a full stop or a vocative is no participant of the action: the table was learned on arguments, and read on "V|give|punct" it gave the full stop of "gave the sailor a horse." the role karman (found 2026-12-06 by the paraphrase test)
    if (roles && roleAsked(r, byId.get(r.head), roles.actions)) {
      // most specific first: the adverb's own word, the verb with its argument's relation and marker, then the marks without the verb (roleKeys)
      const mark = roleKeys(r, byId.get(r.head), childrenOf(r.id), { kinds: roles.kinds, passive: passiveAny(r.head), noCase: roles.noCase });
      const keys = [...(mark.own && !whWord ? [mark.own] : []), ...mark.keys];
      // WITTEN-BELL (as feature-place.js), general to specific: each fuller mark's counts are trusted by their number n against the T kinds they show
      let dist = null, used = [];
      // the goal of a verb is one participant whether it is said as an indirect object or as a "to" phrase ("handed the visitor a form" / "handed a form to the visitor"): the two wordings pool their counts for that verb, so the role does not depend on which was said (found 2026-12-06 by the paraphrase test)
      const [tA, tB] = roles.twin ?? [], twin = (k) => (tA && k.startsWith("V|") ? (k.includes(tA) ? k.replace(tA, tB) : k.includes(tB) ? k.replace(tB, tA) : null) : null);
      const countsOf = (k) => { const x = roles.table[k], t = twin(k), y = t ? roles.table[t] : null; if (!x || !y) return x ?? y ?? null; const m = { ...x }; for (const [v, n] of Object.entries(y)) m[v] = (m[v] ?? 0) + n; return m; };
      // WHAT THE VERB SAYS AND WHAT THE THING SAYS ARE TWO WITNESSES, not one finer than the other (2027-01-01): "sold in" counts places and times together, so laid over "in, a time" it took "sold in August" for a place.
      // The verb's own count (kindless) multiplies by how much more it asks for a role than the same marker does at large, as a place does in feature-place.js; only a count of both at once is a finer mark
      let plain = null; const vk = keys.length >= 2 ? mark.keys[1] : null, over = (c, p) => { const n = Object.values(c).reduce((x, y) => x + y, 0), T = Object.keys(c).length, o = {}; for (const v of new Set([...Object.keys(p), ...Object.keys(c)])) o[v] = ((c[v] ?? 0) + T * (p[v] ?? 0)) / (n + T); return o; };
      for (const k of [...keys].reverse()) { const c = countsOf(k); if (!c) continue; used.push(k);
        if (k === vk && dist && plain) { const q = over(c, plain), o = {}; let z = 0; for (const v of new Set([...Object.keys(dist), ...Object.keys(q)])) z += o[v] = plain[v] ? (dist[v] ?? 0) * q[v] / plain[v] : q[v] ?? 0; if (z > 0) { for (const v in o) o[v] /= z; dist = o; continue; } } const n = Object.values(c).reduce((x, y) => x + y, 0), T = Object.keys(c).length;
        if (!dist) { dist = Object.fromEntries(Object.entries(c).map(([v, x]) => [v, x / n])); continue; }
        if (!plain && (k === mark.keys[2] || k === mark.keys[3])) plain = dist;
        const next = {}; for (const v of new Set([...Object.keys(dist), ...Object.keys(c)])) next[v] = ((c[v] ?? 0) + T * (dist[v] ?? 0)) / (n + T); dist = next; }
      // ONE INDEPENDENT DOER (Pāṇini 1.4.54, svatantraḥ kartā; 2.3.1, what is already expressed is not said again): when this predicate's own subject
      // is its doer, nothing else hanging on it may be read as a second one ("pleased WITH HER", "to LUCY'S account"). The next best role is taken.
      // ONE RECIPIENT, the same way (2.3.1): where the predicate already has its indirect object, no other word of it is read as a second one ("What have I told YOU?" asks what was told, not to whom).
      if (dist && d !== "iobj" && childrenOf(r.head).some((c) => c.id !== r.id && c.deprel === "iobj")) { delete dist["sampradāna"]; if (!Object.keys(dist).length) dist = null; }
      if (dist && doerSaid(r)) { delete dist["kartṛ"]; if (!Object.keys(dist).length) dist = null; }
      // THE DOER IS UNDERSTOOD ("He came and spoke TO HER": "spoke" shares He and does not say it; its row carries him, ud-parser.js understoodSubjects). The doer's seat is taken as far as the trees give
      // that understood subject (its share u), so the same rule holds by that much: with weight u the reading above (no second doer, the other roles as they stood among themselves), with 1 - u the
      // reading as it was. Nothing is struck out.
      else if (dist?.["kartṛ"]) { const u = doerUnderstood(r), k = dist["kartṛ"]; if (u && k < 1) { for (const v of Object.keys(dist)) dist[v] = v === "kartṛ" ? (1 - u) * k : u * dist[v] / (1 - k) + (1 - u) * dist[v]; } }
      if (dist) { weighed = rivalsOf(dist); const [best] = Object.entries(dist).sort((p, q) => q[1] - p[1])[0]; if (best !== "defer") return { panini: best, via: `learned-role:${used.at(-1)}` }; }
    }
    // 2. voice
    if ((b === "nsubj" || b === "csubj") && passive(r.head)) return { panini: "karman", via: "voice:passive-subject" };
    // 2a. the passive the parse does not mark: the language's own table says how likely this head's plain subject is a passive one; the share rides on the row either way (karakaVoice)
    if (b === "nsubj" || b === "csubj") { const v = learnedVoice(r.head); if (v) { const share = { karman: Math.round(v.pass * 100) / 100, "kartṛ": Math.round(v.plain * 100) / 100 }; if (v.pass > v.plain) return { panini: "karman", via: `voice:learned:${v.key}`, voice: share }; if (share.karman > 0) weighedVoice = share; } }
    // 3. subtype
    if (UD_SUBTYPES[d]) return { panini: UD_SUBTYPES[d], via: "deprel-subtype" };
    // 4-5. obliques and adverbial clauses: the marker, then bare case
    // a saying with no verb at all, a thing and the place it is at ("Деньги под мостом": the being is not said): as in 6 below, by the case word's own definition where the table has none, or time alone
    if (b === "nmod" && ["NOUN", "PROPN"].includes(r.upos) && !isTimeNoun(r, stem) && byId.get(r.head)?.head === 0 && !rows.some((x) => x.upos === "VERB" || x.upos === "AUX")) { const w = markersOf(r).filter((m) => m.kind === "case").map((m) => m.head), t = w.map((x) => entryOf(table?.case, x)).find(Boolean), g = !t || (Array.isArray(t) && t[0] === "kāla") ? restingSlots(stem, w) : null; if (g?.[0] === "adhikaraṇa") return { panini: g[0], via: `gloss:${w.join("+")}`, contested: g.slice(1) }; }
    if (b === "obl" || b === "nmod" || b === "advcl" || b === "orphan") {
      const ms = markersOf(r);
      // A LANGUAGE WITH NO TABLE OF ITS OWN, or a marker its table does not list: a phrase on a verb takes the slot its marker's own definition names (tables/markers-by-gloss.json), and a thing the dictionary explains by a time takes time where that marker
      // names a place or a time: German "im August", "aus Berlin". Until 2027-01-01 that definition was asked only of "the money is under the bridge", and 150 languages gave no role to any phrase with a marker.
      const defined = () => { const w = b === "obl" ? ms.filter((m) => m.kind === "case" && !m.joined).map((m) => m.head) : [], g = w.length ? glossSlots(stem, w) : null; if (!g) return null; const at = g.includes("adhikaraṇa") || g.includes("kāla"); return at && isTimeNoun(r, stem) ? { panini: "kāla", via: `marker-gloss:${w.join("+")}:time-noun`, contested: g.filter((x) => x !== "kāla") } : { panini: g[0], via: `marker-gloss:${w.join("+")}`, contested: g.length > 1 ? g.slice(1) : null }; };
      if (ms.length) {
        if (!table) return defined() ??  { panini: b === "nmod" ? "sambandha" : UD_RELATIONS[b], via: `no_marker_table:${stem}` };
        // two marker rows that are one marker ("out" + "of" attached separately) are tried as one phrase first
        if (ms.length > 1) ms.unshift({ kind: ms[0].kind, phrase: ms.map((m) => m.phrase).join(" "), head: ms[0].head, joined: true });
        for (const m of ms) {
          if (!m.joined && table.passiveAgent && m.head === table.passiveAgent && b === "obl" && (passive(r.head) || learnedPassive(r.head))) return { panini: "kartṛ", via: `voice:agent-marker:${m.phrase}` };
          // a vibhakti the dictionary files as naming the doer, under a passive head: the passive shown by its auxiliary or subject, or by the head's own
          // Voice=Pass (a synthetic passive has neither). The feature is asked only here; it does not turn any subject into a patient.
          if (!m.joined && table.agents?.length && b === "obl" && (passive(r.head) || learnedPassive(r.head) || attr(byId.get(r.head)?.feats, "Voice") === "Pass")) {
            const k = [`${m.head}|${attr(r.feats, "Case")}`, m.head].find((x) => table.agents.includes(x));
            if (k) return { panini: "kartṛ", via: `voice:agent-vibhakti:${k}` };
          }
          const t = m.kind === "case" ? table.case : table.mark, other = m.kind === "case" ? table.mark : table.case;
          if (m.joined && !entryOf(t, m.phrase) && !entryOf(other, m.phrase)) continue;
          // the parser attaches some prepositions as `mark` ("by doing", "for him to go"): the other table is asked second
          const tries = m.joined ? [[t, m.phrase], [other, m.phrase]] : [[t, m.phrase], [t, m.head], [other, m.phrase], [other, m.head]];
          // the vibhakti is the marker AND the case it governs: "marker|Case" is asked before the marker alone
          const governed = attr(r.feats, "Case");
          const hit = (governed ? tries.flatMap(([tb, key]) => [[tb, `${key}|${governed}`], [tb, key]]) : tries).find(([tb, key]) => entryOf(tb, key));
          const cands = hit ? hit[0][hit[1]] : null;
          // ṣaṣṭhī (sambandha) is a relation between NOMINALS: on a verb's oblique the marker does not decide the role
          if (cands && cands[0] === "sambandha" && b !== "nmod") continue;
          // a time noun under an ambiguous locative-temporal marker reads as time, not the locus (the band's first candidate)
          if (cands && cands.length > 1 && cands[0] === "adhikaraṇa" && cands.includes("kāla") && isTimeNoun(r, stem)) {
            return { panini: "kāla", via: `marker:${hit[1]}:time-noun`, contested: cands.filter((c) => c !== "kāla") };
          }
          if (cands) return { panini: cands[0], via: `marker:${hit[1]}`, contested: cands.length > 1 ? cands.slice(1) : null };
        }
        return defined() ?? { panini: b === "nmod" ? "sambandha" : UD_RELATIONS[b], via: `marker_unlisted:${ms.filter((m) => !m.joined).map((m) => m.phrase).join("+")}` };
      }
      const c = attr(r.feats, "Case");
      if (c && b === "obl" && r.upos !== "NUM" && isTimeNoun(r, stem)) return { panini: "kāla", via: `case:${c}:time-noun`, contested: CASE_ROLES[c] ?? null }; // "nächsten Montag", "ранним утром": a time beside a verb with no marker says when, whatever its case
      if (c && CASE_ROLES[c] && b !== "advcl") {
        const cands = CASE_ROLES[c];
        return { panini: cands[0], via: `case:${c}`, contested: cands.length > 1 ? cands.slice(1) : null };
      }
    }
    // 6. WHAT IS SAID OF ONE, SAID AS A PLACE, A SOURCE, A TIME ("the money is UNDER THE BRIDGE", "the letter is FROM ANNA", Finnish "talossa"): the doing is only to be, and the marker or the case on the
    // predicate names the same slot it names under a verb. "Where is the money?" already gave its asking word that slot (1a, 2026-12-27) and the telling gave "the action", so the two never met (2026-12-29).
    // Only with a subject of its own and only by a marker or case the tables know; one they do not leaves the predicate the action, as before. A genitive is a relation, not a slot.
    if (!FUNCTION_LABELS.has(UD_RELATIONS[b]) && ["NOUN", "PROPN", "PRON", "NUM"].includes(r.upos) && childrenOf(r.id).some((c) => baseOf(c.deprel) === "nsubj")) {
      const governed = attr(r.feats, "Case"), ms = table ? markersOf(r).filter((m) => m.kind === "case") : [];
      if (ms.length > 1) ms.unshift({ phrase: ms.map((m) => m.phrase).join(" "), head: ms.map((m) => m.phrase).join(" ") });
      const key = ms.flatMap((m) => [m.phrase, m.head]).flatMap((k) => (governed ? [`${k}|${governed}`, k] : [k])).find((k) => entryOf(table.case, k));
      // a marker no table lists is asked of the roles learned from trees, by the same marks an oblique has ("bajo", "unter"): the role that was marked for more than half of at least five uses
      const word = markersOf(r).filter((m) => m.kind === "case").map((m) => m.head).join("+"), learnt = !key && word && roles ? roleKeys({ ...r, deprel: "obl" }, { lemma: "", upos: "VERB" }, childrenOf(r.id), { kinds: roles.kinds, noCase: roles.noCase }).keys.slice(3).filter((k) => k !== "obl").map((k) => roles.table[k]).find((c) => c && Object.values(c).reduce((x, y) => x + y, 0) >= 5) : null;
      const most = learnt ? Object.entries(learnt).sort((x, y) => y[1] - x[1])[0] : null, taken = most && most[1] * 2 > Object.values(learnt).reduce((x, y) => x + y, 0) ? [most[0]] : null;
      // the table silent, or knowing the word only as one of time where no time is named: the slot its own definition names (tables/markers-by-gloss.json). To be is to rest, so of "to" and "at" it is "at"
      const only = key && table.case[key][0] === "kāla" && !isTimeNoun(r, stem), glossed = (!key && !taken) || only ? restingSlots(stem, markersOf(r).filter((m) => m.kind === "case").map((m) => m.head)) : null;
      const cands = glossed ?? (key ? table.case[key] : !markersOf(r).length ? CASE_ROLES[governed] : taken), via = glossed ? `predicate-gloss:${word}` : key ? `predicate-marker:${key}` : taken ? `predicate-learned:${word}` : `predicate-case:${governed}`;
      if (cands && KARAKAS.includes(cands[0])) return cands[0] === "adhikaraṇa" && cands.includes("kāla") && isTimeNoun(r, stem)
        ? { panini: "kāla", via: `${via}:time-noun`, contested: cands.filter((c) => c !== "kāla") } : { panini: cands[0], via, contested: cands.length > 1 ? cands.slice(1) : null };
    }
    if (attr(r.feats, "Case") === "Voc") return { panini: "sambodhana", via: "case:Voc" };
    const def = UD_RELATIONS[b];
    if (def) return { panini: def, via: `relation:${b}` };
    return { panini: "aniścita", via: `relation_unknown:${d}` };
  };

  // A DATE ("May 12", "12 June"): a number with a proper noun beside it that the noun-kinds prior files as time. It says WHEN, whatever marker it takes: "set for May 12" is not set for a person,
  // and "May" is part of the date, not its doer (found 2026-12-07: "When is the hearing?" had nothing to answer from). Proper nouns only: "lease" is filed as time too.
  const dayName = (x) => x?.upos === "PROPN" && isTimeNoun(x, stem);
  const part = (c) => ["nmod", "compound", "flat", "nummod"].includes(baseOf(c.deprel));
  const dateHead = (x) => !!x && ((x.upos === "NUM" && childrenOf(x.id).some((c) => part(c) && dayName(c))) || (dayName(x) && childrenOf(x.id).some((c) => part(c) && c.upos === "NUM")));
  const timed = (x) => dateHead(x) || dayName(x);

  const label = new Map();
  for (const r of rows) {
    const h = byId.get(r.head);
    if (part(r) && dateHead(h)) { label.set(r.id, { panini: "samāsa", via: "date-part" }); continue; }
    if (dateHead(r) && baseOf(r.deprel) === "obl") { label.set(r.id, { panini: "kāla", via: "date" }); continue; }
    const x = decide(r); if (x) label.set(r.id, x);
  }
  // 1. conj inherits from its first conjunct (chains resolve in a few passes; a cycle or a broken head is undetermined)
  for (let pass = 0; pass < rows.length && label.size < rows.length; pass++) {
    for (const r of rows) {
      if (label.has(r.id)) continue;
      const h = byId.get(r.head);
      if (!h) { label.set(r.id, { panini: "aniścita", via: "conj:head_missing" }); continue; }
      const hl = label.get(h.id);
      if (hl) label.set(r.id, { panini: hl.panini, via: "conj", contested: hl.contested ?? null, rivals: hl.rivals ?? null });
    }
  }
  const asksOf = (r) => {
    if (!wh || baseOf(r.deprel) !== "advmod" || !(attr(r.feats, "PronType") ?? "").split(",").includes("Int")) return null;
    const sort = sortOf(r, wh[`${low(r)}|${r.upos}`]?.sort);
    if (sort === "manner" && byId.get(r.head)?.upos !== "VERB") return null;
    return ASKS[sort] ?? null;
  };
  return rows.map((r) => {
    const x = label.get(r.id) ?? { panini: "aniścita", via: "conj:unresolved" };
    const out = { ...r, panini: x.panini, karaka: KARAKAS.includes(x.panini) ? x.panini : null, karakaVia: x.via };
    if (timed(r)) out.temporal = true; else delete out.temporal;
    // a predicate said with "be" and a marker the language's table reads as a locus ("is IN Paris") names a place
    if (childrenOf(r.id).some((c) => c.deprel === "cop") && table && markersOf(r).some((m) => (table.case[m.phrase] ?? table.case[m.head])?.[0] === "adhikaraṇa")) out.spatial = true; else delete out.spatial;
    if (x.sort) out.karakaSort = x.sort; else delete out.karakaSort;
    const asks = asksOf(r);
    if (asks) out.asks = asks; else delete out.asks;
    if (x.contested && x.contested.length) out.karakaContested = x.contested;
    else delete out.karakaContested;
    if (x.rivals) out.karakaRivals = x.rivals; else delete out.karakaRivals;
    if (x.voice) out.karakaVoice = x.voice; else delete out.karakaVoice;
    // a plain object that names a place, under a verb: step 1a'' would have asked the verb's class, and the class table is not here. Before 2027-01-01 the step stood aside without a word and "left the kitchen" was done-to
    // with nothing to show for it (found by another session). The label stays; the row says what was not asked.
    const P = r.deprel === "obj" && ["NOUN", "PROPN"].includes(r.upos) && byId.get(r.head)?.upos === "VERB" ? placeNounsFor(stem) : null, missing = P?.words.has(low(r)) ? classesMissing(P) : null;
    if (missing) out.karakaGap = `verb_class_not_asked:${missing}`; else delete out.karakaGap;
    return out;
  });
}

// the table of a language's question words, read through the one door's list of table homes; absent is null
import { featctxDirs, IS_NODE } from "../../the-fold/prior-source.mjs";
const WH = new Map();
const nodeFs = IS_NODE ? (await import("node:fs")).default : null, nodePath = IS_NODE ? (await import("node:path")).default : null, nodeZlib = IS_NODE ? (await import("node:zlib")).default : null;
let _gloss; const glossMarkers = () => { if (_gloss === undefined) { try { _gloss = JSON.parse(nodeFs.readFileSync(new URL("../../../tables/markers-by-gloss.json", import.meta.url), "utf8")).languages; } catch { _gloss = null; } } return _gloss; };
/** the slots a case word names of a thing at rest, by its own dictionary definition (scripts/build-markers-by-gloss.mjs): a place before a goal, else as the definition orders them; null: not held */
/** the slots a marker's own definition names, in the dictionary's order; null where it gives none */
function glossSlots(stem, words) { return words.map((w) => (glossMarkers()?.[stem] && Object.hasOwn(glossMarkers()[stem], w) ? glossMarkers()[stem][w] : null)).find(Boolean) ?? null; }
function restingSlots(stem, words) { const s = glossSlots(stem, words); return !s ? null : ["sampradāna", "karman"].includes(s[0]) && s.includes("adhikaraṇa") ? ["adhikaraṇa", ...s.filter((x) => x !== "adhikaraṇa")] : s; }
function whSlotsFor(stem) {
  if (!IS_NODE) return null; if (WH.has(stem)) return WH.get(stem);
  let t = null; try { for (const d of featctxDirs()) { const f = nodePath.join(d, `ud-whslots-${stem}.json.gz`); if (nodeFs.existsSync(f)) { t = JSON.parse(nodeZlib.gunzipSync(nodeFs.readFileSync(f))).words; break; } } } catch { t = null; }
  WH.set(stem, t); return t;
}
/** Coverage over many sentences' rows: the 100% (labelled) beside the honest parts (specific, generic, contested, undetermined). */
export function karakaCoverage(rowsList) {
  const c = { rows: 0, labelled: 0, participants: 0, specific: 0, generic: 0, contested: 0, undetermined: 0, byLabel: {}, unlisted: {} };
  for (const rows of rowsList ?? []) for (const r of rows ?? []) {
    c.rows++;
    if (r.panini && PANINI_LABELS[r.panini]) c.labelled++;
    c.byLabel[r.panini ?? "(none)"] = (c.byLabel[r.panini ?? "(none)"] ?? 0) + 1;
    if (isParticipant(r.panini)) { c.participants++; if (r.panini === "kāraka") c.generic++; else c.specific++; }
    if (r.karakaContested) c.contested++;
    if (r.panini === "aniścita") c.undetermined++;
    const v = String(r.karakaVia ?? "");
    if (v.startsWith("marker_unlisted:")) { const m = v.slice("marker_unlisted:".length); Object.defineProperty(c.unlisted, m, { value: (entryOf(c.unlisted, m) ?? 0) + 1, writable: true, enumerable: true, configurable: true }); }
  }
  c.labelledRate = c.rows ? c.labelled / c.rows : null;
  c.specificRate = c.participants ? c.specific / c.participants : null;
  return c;
}

export const PANINI_GIVER = "Pāṇini, Aṣṭādhyāyī (the nine kārakas and the heading 1.4.23 kārake; ṣaṣṭhī śeṣe 2.3.50); the Computational Paninian Grammar dependency scheme (AnnCorra, IIIT Hyderabad; Hindi-Urdu Treebank) as the precedent for a label on every word; declared, not measured";
