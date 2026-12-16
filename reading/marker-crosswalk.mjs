// marker-crosswalk.mjs — which UD feature is which UniMorph category, and which UD value is which UniMorph tag, where the two are the SAME thing.
// Written by hand and deliberately short: a pair is listed only when both sides mean the same, and a value whose meaning the two split differently (UD Case=Loc against
// UniMorph's AT, IN, ON …; UD Aspect=Perf, which covers perfect and perfective) is left out and stays a typed gap. The generator refuses a pair that names a code
// absent from either source, so a renamed value is caught at build time, not silently dropped (marker-translation.mjs). UD's Case=Ess is "essive / prolative": it is not split, so UniMorph's PROL pairs with nothing.
// Every pair here is a typed-in line in the sense of rule 13: it is a statement of sameness by me, checkable against the two sources' own definitions, not a measurement.
export const CATEGORY = Object.freeze({
  Aspect: 'Aspect', Case: 'Case', Definite: 'Definiteness', Degree: 'Comparison', Evident: 'Evidentiality', Gender: 'Gender and Noun Class', Animacy: 'Animacy',
  Mood: 'Mood', Number: 'Number', Person: 'Person', Polarity: 'Polarity', Polite: 'Politeness', Tense: 'Tense', Voice: 'Voice', VerbForm: 'Finiteness',
});

export const VALUE = Object.freeze({
  Aspect: { Prosp: 'PROSP', Prog: 'PROG', Hab: 'HAB', Iter: 'ITER' },
  Case: { Nom: 'NOM', Acc: 'ACC', Erg: 'ERG', Abs: 'ABS', Dat: 'DAT', Gen: 'GEN', Ins: 'INS', Voc: 'VOC', Abl: 'ABL', Ben: 'BEN', Com: 'COM', Par: 'PRT', Ess: 'ESS', Ter: 'TERM', Equ: 'EQTV' },
  Definite: { Def: 'DEF', Ind: 'INDF', Spec: 'SPEC' },
  Degree: { Cmp: 'CMPR', Sup: 'SPRL', Abs: 'AB', Equ: 'EQT' },
  Evident: { Fh: 'FH', Nfh: 'NFH' },
  Gender: { Masc: 'MASC', Fem: 'FEM', Neut: 'NEUT' },
  Animacy: { Anim: 'ANIM', Inan: 'INAN', Hum: 'HUM', Nhum: 'NHUM' },
  Mood: { Ind: 'IND', Sub: 'SBJV', Imp: 'IMP', Cnd: 'COND', Pot: 'POT', Opt: 'OPT', Irr: 'IRR', Adm: 'ADM' },
  Number: { Sing: 'SG', Plur: 'PL', Dual: 'DU', Tri: 'TRI', Pauc: 'PAUC' },
  Person: { 0: '0', 1: '1', 2: '2', 3: '3', 4: '4' },
  Polarity: { Pos: 'POS', Neg: 'NEG' },
  Polite: { Infm: 'INFM', Form: 'FORM', Elev: 'ELEV', Humb: 'HUMB' },
  Tense: { Past: 'PST', Pres: 'PRS', Fut: 'FUT' },
  Voice: { Act: 'ACT', Mid: 'MID', Pass: 'PASS', Antip: 'ANTIP', Dir: 'DIR', Inv: 'INV', Lfoc: 'LFOC', Bfoc: 'BFOC' },
  VerbForm: { Fin: 'FIN' },
});
