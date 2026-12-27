// panini-roles.mjs — THE PĀṆINI-FAITHFUL ROLE LABELLER for English parse rows (opt-in; additive; read beside karaka-total.mjs, never instead of it).
//
// WHAT IT DOES. For each row it says what the row's phrase is, in Pāṇini's own terms, relative to the verb (level 1: the six kārakas of 1.4.24-55) or relative to the clause (level 2: the case-senses of 2.3,
// time, reason, purpose), or at the phrase level (level 3): a relation that is not a kāraka (the genitive residue 2.3.50, accompaniment 2.3.19, characterisation 2.3.21, and address 2.3.47). It applies his
// definitions with their verb-class conditions (VerbNet classes, a received lexicon: priors-shipped/verbnet-classes-en.json), reads what the verb's voice has already expressed (2.3.1 anabhihite), and ABSTAINS
// (name "aniścita", with the reason) wherever a rule needs a list or a class this machine does not hold. A phrase can carry two labels at two levels ("in 1989": adhikaraṇa at level 1 and kāla at level 2); the
// level is part of the label, and "abstain" carries no level (level: null), unlike the three decided levels.
// Each label: { name, level, sutra, status, note }; status "rule" (the sūtra's condition is met), "interpretive" (needs a tradition not checked here), "abstain".
//
// WHAT IT IS NOT. It does not replace karaka-total.mjs (rows keep their `panini`, `karaka`, `karakaVia`); it adds `paniniRoles` only when the caller asks (`rowsOfFor(stem, { paniniRoles: true })` or
// `readDocument(text, { rows: true, paniniRoles: true })`). English only: another language is a typed gap (nexus rule 8), never English by default. The glosses are interpretive: the sūtra text is his (GRETIL),
// the readings are the author's, no commentary was consulted.
//
// MEASURED (exploratory English, PropBank on the Treebank sample, held-out files wsj_0101-0199, PREREG-PANINI-LABELLER, one run): against khora's karaka-total on the same arguments, kāla precision 86% vs 65% and
// recall 45% vs 11%; kartṛ 95% for both; abstains on 11.7% of the arguments it matches. Its giver and numbers: scores-patch-points/archive#1, karaka-panini-cube-2026-11-29. The Python original is the reference
// the parity fixture (native/tests/fixtures/panini-roles-parity.json) was generated from. One divergence (2026-11-29): the phrase-level relations carry level 3 instead of the Python's null
//
// THE LEXICONS (priors-shipped, built by scripts/build-panini-priors.py): verbnet-classes-en.json (verb lemma -> VerbNet class numbers) and noun-class-en.json (noun lemma -> time | person | abstract | place | thing, the
// first WordNet sense; a noun not listed is unknown to WordNet). A missing prior is a refusal that says how to build it, never a silent degrade.
import { entryOf } from "../../kernel/entry-of.js";
import { priorJson } from "../../the-fold/prior-source.mjs";

export const PANINI_ROLES_GIVER = "Pāṇini, Aṣṭādhyāyī 1.4.23-55 and 2.3 (GRETIL IAST text; the readings are the author's); VerbNet 3 (verb classes); Princeton WordNet 3.0 (noun classes, first sense); English prepositions after CGEL (Huddleston & Pullum 2002)";

const SEPARATE = ["10", "51.1", "51.2", "48.2", "16"], FEAR_DEFEND = ["31.2", "72.3"], PREVENT = ["67", "72.3"], CONCEAL = ["16", "48.2"], LEARN = ["14"];
const GIVE_TELL = ["13.1", "13.2", "13.3", "13.4", "13.5", "11.1", "11.2", "11.3", "11.4", "37.1", "37.2"], MOTION = ["51"];
const PERSONS = new Set(["i", "me", "we", "us", "you", "he", "him", "she", "her", "they", "them", "who", "whom", "myself", "himself", "herself", "themselves", "yourself"]);
const LOCATIVE = new Set(["in", "on", "at", "inside", "within", "among", "amongst", "near", "under", "over", "upon", "around", "across", "beside", "behind", "above", "below", "between", "along", "beneath", "beyond", "throughout", "outside", "against"]);
const TIME_PREP = new Set(["during", "after", "before", "until", "till", "since", "through"]), CAUSE_PREP = new Set(["because of", "due to", "owing to", "on account of", "thanks to"]);
const SUBORD_TIME = new Set(["when", "while", "after", "before", "until", "till", "once", "whenever", "as soon as"]), SUBORD_CAUSE = new Set(["because"]), SUBORD_PURPOSE = new Set(["in order", "so that", "so as", "to"]);
const NOUN_TIME_PREPS = new Set([...LOCATIVE, ...TIME_PREP, "for", "by", "from", "to"]);

const base = (d) => String(d ?? "").split(":")[0];
const low = (r) => String(r.lemma || r.form || "").toLowerCase();
const has = (cls, prefixes) => cls.some((c) => prefixes.some((p) => c === p || c.startsWith(p + ".")));
const L = (name, level, sutra, status = "rule", note = null) => ({ name, level, sutra, status, note });
const AB = (reason) => ({ name: "aniścita", level: null, sutra: null, status: "abstain", note: reason });

/** the two lexicons, or a typed gap that says how to build them */
/** WordNet's class of a lemma (with its morphology), for a caller that wants the fallback to read a gloss's head noun */
export const nounClassOfLemma = (w, nouns) => nounOf(w, nouns);

export function paniniPriors() {
  const verbs = priorJson("verbnet-classes-en.json"), nouns = priorJson("noun-class-en.json");
  if (!verbs?.classes || !nouns?.classes) return { gap: "no_panini_priors", detail: `missing ${!verbs?.classes ? "verbnet-classes-en.json" : ""}${!verbs?.classes && !nouns?.classes ? " and " : ""}${!nouns?.classes ? "noun-class-en.json" : ""}; build them with python3 scripts/build-panini-priors.py <nltk_data dir> (VerbNet 3 and WordNet 3.0 zips from nltk_data), or set KHORA_PRIORS_DIR` };
  return { verbs: verbs.classes, nouns: nouns.classes };
}

// WordNet's own noun morphology (morphy's suffix rules), so "Sundays" finds "sunday"; its irregular-form list is not carried, a declared gap in parity
const MORPHY = [["s", ""], ["ses", "s"], ["ves", "f"], ["xes", "x"], ["zes", "z"], ["ches", "ch"], ["shes", "sh"], ["men", "man"], ["ies", "y"]];
const nounOf = (w, nouns) => { if (entryOf(nouns, w) !== undefined) return nouns[w]; for (const [suf, rep] of MORPHY) if (w.endsWith(suf) && entryOf(nouns, w.slice(0, -suf.length) + rep) !== undefined) return nouns[w.slice(0, -suf.length) + rep]; return undefined; };

/** a coarse class of the filler: time, person, abstract, place, thing, clause, number, unknown */
function nounClass(r, nouns, fallback = null) {
  const u = r.upos;
  if (u === "PRON") return PERSONS.has(low(r)) ? "person" : "thing";
  if (u === "VERB" || u === "AUX") return "clause";
  if (u === "NUM") { const f = String(r.form ?? "").trim(), n = Number(f); return f.length === 4 && Number.isInteger(n) && String(n) === f && n >= 1000 && n <= 2099 ? "time" : "number"; } // a four-digit year, not language
  if (u !== "NOUN" && u !== "PROPN") return "unknown";
  let c = nounOf(low(r), nouns);
  if (c === undefined && fallback) c = fallback(String(r.form ?? low(r)));
  if (c === undefined) return u === "PROPN" ? "person" : "unknown";
  return c;
}

/** paniniRolesOf(rows, { stem }) -> { roles: Map<id, label[]> } for one sentence's rows, or { gap } (a language with no table, or priors that are not here) */
export function paniniRolesOf(rows, { stem = "eng", priors = null, nounFallback = null } = {}) {
  if (stem !== "eng") return { gap: "no_panini_table", language: stem, detail: `the Pāṇini-faithful role labeller has English tables only; ${stem} is a typed gap, not English by default` };
  const pr = priors ?? paniniPriors();
  if (pr.gap) return pr;
  const byId = new Map(rows.map((r) => [r.id, r])), kids = new Map();
  for (const r of rows) { if (!kids.has(r.head)) kids.set(r.head, []); kids.get(r.head).push(r); }
  const kidsOf = (id) => kids.get(id) ?? [];
  const vclasses = (lemma) => entryOf(pr.verbs, lemma) ?? [];
  const marker = (r) => {
    const out = [];
    for (const c of kidsOf(r.id)) {
      if (base(c.deprel) === "case" || base(c.deprel) === "mark") {
        const fx = kidsOf(c.id).filter((f) => base(f.deprel) === "fixed").sort((a, b) => a.id - b.id);
        out.push([String(c.form).toLowerCase(), ...fx.map((f) => String(f.form).toLowerCase())].join(" "));
      }
    }
    if (base(r.deprel) === "advcl" && !out.length) return kidsOf(r.id).slice().sort((a, b) => a.id - b.id).filter((c) => base(c.deprel) === "advmod" && c.id < r.id && (c.upos === "ADV" || c.upos === "SCONJ")).map((c) => String(c.form).toLowerCase());
    return out;
  };
  const governor = (r) => {
    const h = byId.get(r.head);
    if (!h) return { h: null, cls: [], passive: false, none: true };
    if (h.upos === "VERB") return { h, cls: vclasses(low(h)), passive: kidsOf(h.id).some((c) => ["aux", "nsubj", "csubj"].includes(base(c.deprel)) && String(c.deprel).endsWith(":pass")), none: false };
    if (kidsOf(h.id).some((c) => base(c.deprel) === "cop")) return { h, cls: ["47.1"], passive: false, none: false }; // a copular predicate: the action is 'be'
    return { h, cls: null, passive: false, none: false };
  };
  const out = new Map();
  const decide = (r) => {
    const d = String(r.deprel ?? ""), b = base(d), g = governor(r), cls = g.none ? [] : g.cls, passive = g.passive, nc = nounClass(r, pr.nouns, nounFallback), mk = marker(r), m0 = mk.length ? mk[0] : null;
    if (b === "conj") { const hd = byId.get(r.head); return hd && out.has(hd.id) ? out.get(hd.id) : null; }
    if (d === "nsubj:pass" || d === "csubj:pass") return [L("karman", 1, "1.4.49", "rule", "expressed by the passive ending (2.3.1): nominative")];
    if (b === "nsubj" || b === "csubj") return [L("kartṛ", 1, "1.4.54", "rule", "the independent one; expressed by the active ending (2.3.1)")];
    if (d === "obl:agent" || (b === "obl" && m0 === "by" && passive)) return [L("kartṛ", 1, "2.3.18", "rule", "passive agent: instrumental")];
    if (b === "obj") return [L("karman", 1, "1.4.49", "rule", "accusative (2.3.2)")];
    if (b === "iobj") return cls !== null && has(cls, GIVE_TELL) ? [L("sampradāna", 1, "1.4.32", "rule", "dative (2.3.13)")] : [AB("indirect object; verb not in a giving/telling class (1.4.51 akathita needs the dhātu list)")];
    if (b === "xcomp" || b === "ccomp") return [L("karman", 1, "1.4.49", "interpretive", "object clause: what the agent wants (3.3.158 tumun with desire verbs not checked)")];
    if (b === "vocative") return [L("sambodhana", 3, "2.3.47")];
    if (b === "advcl") {
      if (SUBORD_TIME.has(m0)) return [L("kāla", 2, "2.3.37", "interpretive", "an event marks another event")];
      if (SUBORD_CAUSE.has(m0)) return [L("hetu", 2, "2.3.23", "rule", "reason")];
      if (SUBORD_PURPOSE.has(m0)) return [L("prayojana", 2, "2.3.15", "rule", "purpose (infinitive sense)")];
      return [AB(`adverbial clause marker ${pyRepr(m0)}: no rule in 1.4.23-55 or 2.3 here (condition, concession, manner)`)];
    }
    if (b === "nmod") {
      if (d === "nmod:poss" || m0 === "of" || (!mk.length && (r.upos === "NOUN" || r.upos === "PROPN" || r.upos === "PRON"))) return [L("śeṣa", 3, "2.3.50", "rule", "remainder: a relation, not a kāraka")];
      if (nc === "time" && NOUN_TIME_PREPS.has(m0)) return [L("kāla", 2, "2.3.37", "interpretive", "time phrase attached to a noun: still relative to the clause")];
      return [AB("noun-attached phrase (not a relation to the action)")];
    }
    if (b === "obl" || b === "advmod" || d === "obl:tmod" || d === "nmod:tmod") {
      if (!mk.length) return nc === "time" ? [L("kāla", 2, "2.3.5", "rule", "accusative of continuous time")] : [AB("bare oblique: no marker and no time filler")];
      if (m0 === "by") {
        if (nc === "time") return [L("kāla", 2, "2.3.5", "interpretive", "'by' + time")];
        if (nc === "person") return [AB("'by' + person with an active verb: neither the passive agent nor a means")];
        return [L("karaṇa", 1, "1.4.42", "rule", "the means; instrumental (2.3.18)")];
      }
      if (m0 === "with" || m0 === "using") return nc === "person" ? [L("saha-yukta", 3, "2.3.19", "rule", "accompaniment: not a kāraka")] : [L("karaṇa", 1, "1.4.42", "rule", "the most effective means")];
      if (["from", "out of", "off", "away from"].includes(m0)) {
        if (cls === null) return [AB("'from': governor is not a verb")];
        if (has(cls, SEPARATE)) return [L("apādāna", 1, "1.4.24", "rule", "separation (ablative 2.3.28)")];
        if (has(cls, CONCEAL)) return [L("apādāna", 1, "1.4.28", "rule", "from whom one hides")];
        if (has(cls, FEAR_DEFEND) || has(cls, PREVENT)) return [L("apādāna", 1, "1.4.25/27", "rule", "source of fear / thing kept off")];
        if (has(cls, LEARN)) return [L("apādāna", 1, "1.4.29", "rule", "the one from whom one learns")];
        if (nc === "abstract") return [L("hetu", 2, "2.3.23", "interpretive", "reason (ablative-of-cause)")];
        if (nc === "time") return [L("kāla", 2, "2.3.37", "interpretive", "starting point in time")];
        return [AB("'from': verb has no separation/escape/learning class (1.4.24 needs separation)")];
      }
      if (CAUSE_PREP.has(m0)) return [L("hetu", 2, "2.3.23", "rule", "reason")];
      if (m0 === "as") return [L("ittham-bhūta", 3, "2.3.21", "interpretive", "'so characterised': not a kāraka")];
      if (LOCATIVE.has(m0)) return nc === "time" ? [L("adhikaraṇa", 1, "1.4.45", "interpretive", "time as support (the tradition's kālo 'py ādhāraḥ)"), L("kāla", 2, "2.3.36", "interpretive", "locative of time")] : [L("adhikaraṇa", 1, "1.4.45", "rule", "the support (locative 2.3.36)")];
      if (TIME_PREP.has(m0)) return [L("kāla", 2, "2.3.37", "interpretive", "time relation")];
      if (m0 === "to" || m0 === "toward" || m0 === "towards") {
        if (cls !== null && has(cls, MOTION) && nc !== "person") return [L("karman", 1, "2.3.12", "interpretive", "goal of a motion verb: karman (accusative or dative)")];
        if (cls !== null && has(cls, GIVE_TELL) && nc === "person") return [L("sampradāna", 1, "1.4.32", "rule", "recipient; dative (2.3.13)")];
        if (nc === "time") return [L("kāla", 2, "2.3.37", "interpretive", "end point in time")];
        return [AB("'to': verb is neither a motion nor a giving/telling class")];
      }
      if (m0 === "for") {
        if (nc === "time") return [L("kāla", 2, "2.3.5", "rule", "duration")];
        if (cls !== null && has(cls, GIVE_TELL) && nc === "person") return [L("sampradāna", 1, "1.4.32", "rule", "recipient")];
        if (nc === "abstract") return [L("prayojana", 2, "2.3.15", "interpretive", "'for' + a word of action sense (bhāva-vacana)")];
        return [AB("'for': benefactive uses are not in 1.4.23-55 or 2.3 (tādarthya is a vārttika)")];
      }
      return [AB(`marker ${pyRepr(m0)} has no rule in the covered sutras`)];
    }
    if (["appos", "list", "parataxis", "dep", "orphan", "discourse", "expl"].includes(b)) return [AB(`relation ${d}: not a kāraka`)];
    return null;
  };
  for (const r of rows.slice().sort((a, b) => a.id - b.id)) { const v = decide(r); if (v !== null) out.set(r.id, v); }
  for (const r of rows) if (base(r.deprel) === "conj" && !out.has(r.id)) { const h = byId.get(r.head); if (h && out.has(h.id)) out.set(r.id, out.get(h.id)); }
  return { roles: out };
}
// the reasons quote a marker the way the reference does (a quoted string), so a note reads the same in both
const pyRepr = (s) => (s === null || s === undefined ? "None" : `'${s}'`);

/** withPaniniRoles(rows, { stem }) -> { rows: the same rows each with `paniniRoles` (an array of labels, absent where nothing was decided), gap: null | typed gap } */
export function withPaniniRoles(rows, opts = {}) {
  const r = paniniRolesOf(rows, opts);
  if (r.gap) return { rows, gap: r };
  return { rows: rows.map((row) => (r.roles.has(row.id) ? { ...row, paniniRoles: r.roles.get(row.id) } : row)), gap: null };
}
