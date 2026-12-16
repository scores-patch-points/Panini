// marker-layers.mjs — the hand-made layer of the marker translation table: grammatical marks, case endings and roles, set against the cubes. Nothing here reads a sentence.
//
// The middle cube has three binary axes, signed as the Karaka page signs them:
//   inside_outside      outside +1 / inside −1
//   possible_actual     actual +1  / possible −1
//   one_many            many +1    / one −1
// Three kinds of row, kept apart on purpose:
//   mark   sits on a word and fixes axes directly (tense, mood, number, person, evidentiality …)
//   case   a case ending. It does NOT sit on the cube: it types a ROLE, which does. Genitive and vocative type no role.
//   role   a Pāṇinian kāraka: what a case ending types, and the row that has the cube position.
// `fixes` says which axes a row settles and to what sign. An axis it does not name is open, not guessed.
// `holo` is the rest of the holocube where something says it: `slot` on the smallest cube, `operator` and `grain` on the big one. Absent means open.
// `basis` says why a placement is there: meaning (the row's own meaning says it), derived (my placement, to be tested), page (the Karaka page's placement, itself
// marked derived there), rule (a Pāṇini rule cited by number from memory, unchecked), open (no placement). Every placement other than `meaning` is a typed gap in
// the sense of rules 13 and 14: nothing has measured it, and it is not a class a lookup decides.
// `code` is the UD value code, so that a row can be joined to the counts in tables/ud-featctx-*.json.gz. Names follow Universal Dependencies, from memory.
export const AXES = Object.freeze({ inside_outside: ['inside', 'outside'], possible_actual: ['possible', 'actual'], one_many: ['one', 'many'] });
export const SLOTS = Object.freeze(['Server (+1)', 'Operand (−1)', 'Pattern (√2)']);
export const GRAINS = Object.freeze(['Ground', 'Figure', 'Pattern']);
export const OPERATORS = Object.freeze(['NUL', 'SIG', 'INS', 'SEG', 'CON', 'SYN', 'DEF', 'EVA', 'REC']);
const [IO, PA, OM] = ['inside_outside', 'possible_actual', 'one_many'];

const mark = (feature, value, code, fixes, basis, note = '', holo = null) => Object.freeze({ kind: 'mark', system: 'Universal Dependencies', feature, value, code, fixes: Object.freeze(fixes), holo, basis, note });
const role = (name, sanskrit, fixes, basis, note = '', holo = null) => Object.freeze({ kind: 'role', system: 'Pāṇini', feature: 'Role (kāraka)', value: `${name} (${sanskrit})`, code: null, fixes: Object.freeze(fixes), holo, basis, note });
const kase = (value, code, sanskrit, types, when, rule, basis, note = '') => Object.freeze({ kind: 'case', system: 'Universal Dependencies', feature: 'Case', value, code, fixes: Object.freeze({}), holo: null, basis, note, sanskrit, types, when, rule });
const PATTERN = { grain: 'Pattern' }; // the Karaka page makes a recurrence Pattern grain

export const MARKS = Object.freeze([
  mark('Number', 'Singular', 'Sing', { [OM]: -1 }, 'meaning'),
  mark('Number', 'Plural', 'Plur', { [OM]: +1 }, 'meaning'),
  mark('Number', 'Dual', 'Dual', {}, 'open', 'is two many? the cube does not say'),
  mark('Aspect', 'Habitual', 'Hab', { [OM]: +1 }, 'derived', 'a habit is many occasions', PATTERN),
  mark('Aspect', 'Iterative', 'Iter', { [OM]: +1 }, 'meaning', '', PATTERN),
  mark('Tense', 'Past', 'Past', { [PA]: +1 }, 'derived'),
  mark('Tense', 'Present', 'Pres', { [PA]: +1 }, 'derived', 'the document glosses actual as "real and ongoing"'),
  mark('Tense', 'Future', 'Fut', { [PA]: -1 }, 'derived'),
  mark('Mood', 'Indicative', 'Ind', { [PA]: +1 }, 'derived'),
  mark('Mood', 'Imperative', 'Imp', { [PA]: -1 }, 'derived', 'commanded, not yet so'),
  mark('Mood', 'Conditional', 'Cnd', { [PA]: -1 }, 'meaning'),
  mark('Mood', 'Subjunctive', 'Sub', { [PA]: -1 }, 'derived'),
  mark('Mood', 'Potential', 'Pot', { [PA]: -1 }, 'meaning'),
  mark('Mood', 'Irrealis', 'Irr', { [PA]: -1 }, 'meaning'),
  mark('Aspect', 'Perfect', 'Perf', { [PA]: +1 }, 'derived'),
  mark('Aspect', 'Progressive', 'Prog', { [PA]: +1 }, 'derived'),
  mark('Aspect', 'Prospective', 'Prosp', { [PA]: -1 }, 'derived'),
  mark('Evidentiality', 'First-hand', 'Fh', { [IO]: -1 }, 'derived', "inside the speaker's experience"),
  mark('Evidentiality', 'Non-first-hand', 'Nfh', { [IO]: +1 }, 'derived', 'hearsay or inference: outside it'),
  mark('Person', 'First person', '1', { [IO]: -1 }, 'derived', 'inside the speech act'),
  mark('Person', 'Second person', '2', {}, 'open', 'addressed: inside or outside is not settled'),
  mark('Person', 'Third person', '3', { [IO]: +1 }, 'derived', 'outside it'),
  mark('Clusivity', 'Inclusive', 'In', { [IO]: -1, [OM]: +1 }, 'derived', 'a first-person "we" that includes the addressee: non-singular by definition, so many. Was `meaning` for inside only; nothing in the meaning of inclusive says inside in the cube\'s sense (hypercube/FALSIFY-PLACEMENTS.md)'),
  mark('Clusivity', 'Exclusive', 'Ex', { [IO]: +1, [OM]: +1 }, 'derived', 'a first-person "we" that excludes the addressee: non-singular by definition, so many (see Inclusive)'),
  mark('Polarity', 'Negative', 'Neg', {}, 'open', 'not actual, or actual-that-fails? the axis cannot say which'),
  mark('Definiteness', 'Definite', 'Def', {}, 'open'),
  mark('Voice', 'Passive', 'Pass', {}, 'open', 'swaps which role is the agent; fixes no axis itself'),

  // case endings: they type a role. The role has the position.
  kase('Nominative', 'Nom', 'prathamā, first', 'no role of its own', 'It names whichever role the verb ending already expressed: the agent in the active, the object in the passive.', '2.3.46', 'rule'),
  kase('Accusative', 'Acc', 'dvitīyā, second', 'object (karman)', 'Only if the verb has not already expressed the object, as a passive does.', '2.3.2', 'rule'),
  kase('Instrumental', 'Ins', 'tṛtīyā, third', 'instrument (karaṇa), or agent (kartṛ)', 'Active voice: the instrument. Passive voice: the agent. The voice decides.', '2.3.18', 'rule', 'the one ending that types two roles'),
  kase('Dative', 'Dat', 'caturthī, fourth', 'recipient (sampradāna)', '', '2.3.13', 'rule'),
  kase('Ablative', 'Abl', 'pañcamī, fifth', 'source (apādāna)', '', '2.3.28', 'rule'),
  kase('Locative', 'Loc', 'saptamī, seventh', 'locus (adhikaraṇa)', '', '2.3.36', 'rule'),
  kase('Genitive', 'Gen', 'ṣaṣṭhī, sixth', 'NO ROLE', 'It marks the remaining relations, such as possession: a relation between two figures, not a role in the act.', '2.3.50', 'rule', 'not a kāraka'),
  kase('Vocative', 'Voc', 'sambodhana, address', 'NO ROLE', 'It marks who is addressed, not a role in the act.', 'unchecked', 'open', 'not a kāraka'),

  // roles: what the case endings type. The positions are the Karaka page's. The page writes "Entity" for a grain; Figure is assumed.
  role('agent', 'kartṛ', { [IO]: +1, [PA]: +1 }, 'page', 'outside, actual: the efficient cause', { slot: 'Server (+1)', grain: 'Figure' }),
  role('object', 'karman', { [IO]: -1, [PA]: -1 }, 'page', 'inside, possible: a weak fit to the material cause', { slot: 'Operand (−1)', grain: 'Figure' }),
  role('recipient', 'sampradāna', { [IO]: +1, [PA]: -1 }, 'page', 'outside, possible: the final cause', { operator: 'CON', grain: 'Figure' }),
  role('instrument', 'karaṇa', { [IO]: +1, [PA]: +1 }, 'page', 'near the efficient cause; weak', { operator: 'CON' }),
  role('source', 'apādāna', {}, 'open', 'the page finds no place on the four causes', { operator: 'SEG', grain: 'Figure' }),
  role('locus', 'adhikaraṇa', {}, 'open', 'weak on the page'),
]);

/** What a nested marker fixes: its atoms' placements combined. Two atoms that fix one axis to opposite signs make a conflict, and the composite then fixes nothing on that axis. */
export function compose(atoms) {
  const fixes = {}, conflicts = new Set();
  for (const a of atoms) for (const [ax, s] of Object.entries(a.fixes)) {
    if (ax in fixes && fixes[ax] !== s) conflicts.add(ax); else fixes[ax] = s;
  }
  for (const ax of conflicts) delete fixes[ax];
  return { fixes, conflicts: [...conflicts].sort() };
}
