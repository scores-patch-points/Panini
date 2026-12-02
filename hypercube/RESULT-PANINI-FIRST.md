# Result: the Pāṇini-first typing and the recurrence of the 9 operators over the 6 layers (2026-12-01, one run, PREREG-PANINI-FIRST.md; table frozen at sha256 145e92bf…, harness cd31389)

38 treebanks, TEST split (dev when none), 2.18 million witnesses. Raw: `RESULT-PANINI-FIRST.json`. The table, the observables and the grain rule are as frozen; nothing was changed after the run.

| | result |
|---|---|
| cells populated | **34 of 54**. Every one of the 34 cells that has an observable had witnesses (smallest: clause EVA 1,724; clause NUL 1,889; discourse SEG 2,989). None is empty although its observable exists |
| **H1** every operator at every layer | **killed**: the 20 cells that have no observable are empty by construction (the gap list below) |
| **H2** layers per operator (Pāṇini-first typing; the old single table) | SEG **6** (6); SIG **5** (2); CON **5** (6); SYN **5** (4); NUL **3** (2); INS **3** (1); DEF **3** (2); REC **3** (1); EVA **1** (2) |
| **H3** more populated than a shuffle of the operators | real 34 against a null 95th percentile of 29 (median 26, maximum 32). **Not informative**: 34 is the largest value the table can give (every row has a distinct cell), so the shuffle can only fall below it; the preregistered test could not fail |

Old typing for comparison (`RESULT-RECURRENCE.md`): 51 of 162 positions by one table, relations reaching only SEG, CON, SYN.

## Reading it
- **Recurrence across layers is partial, and Pāṇini's categories improve it.** Under the old table five operators reached two layers or fewer; with Pāṇini's apparatus, SIG, INS, NUL, DEF and REC reach three to five layers, and no operator reaches fewer than three except EVA, which reaches one (clause: comparative and superlative degree). Only SEG recurs at all six layers. CON and SYN reach five.
- **The caveat that carries most weight:** the table decides which layer each operator may appear at, so this counts the table's own reach over what the treebanks contain; it is not an independent finding that an operator recurs. What the run adds is that **every category the table names has plenty of witnesses in 38 languages** (the smallest has 1,724), so the 34 positions are not empty for lack of data.
- **EVA is the weakest operator** (one layer, clause) and **discourse** is almost empty (SIG: address and `discourse` relations; SEG: paragraph breaks, in treebanks that mark them).

## The gaps (the hypercube's holes under Pāṇini's apparatus), 20 operator-and-layer cells
- morpheme: DEF, EVA, REC
- word: EVA, REC
- phrase: NUL, INS, EVA
- clause: none
- sentence: NUL, SIG, INS, DEF, EVA
- discourse: NUL, INS, CON, SYN, DEF, EVA, REC
Reading them as findings: **EVA is a gap at five of six layers; discourse is a gap at seven of nine operators**; the sentence layer lacks the Existence operators (NUL, SIG, INS) and DEF. These are the targets for the emergent ladder (`PREREG-EMERGENCE.md`), and each is a place to ask whether Pāṇini's apparatus has a category the table did not take (the table was my reading, frozen as drafted) or whether no category exists there.

## Not claimed
That a witness is an instance of the operator (each observable is a proxy); that the grain assignments are right (not tested; the verdicts are on the 54 cells); that the table is Pāṇini's own.

## Limitation found on review by a second agent (2026-12-02, `opencode.deepseek-v4-pro`, shared pharos `panini.answer` on Q2)
Some observables are the same occurrence counted at two layers: a nominal predicate with a copula is the witness for DEF at the word layer, the clause layer and (in the gap run) the sentence layer; the compound, flat and fixed relations are the witness for SYN at the word layer (seen from the head) and the phrase layer (seen from the dependent). The layers-per-operator counts for DEF and SYN therefore overstate recurrence: they count one set of witnesses more than once. The 54-cell "populated" counts are not wrong as counts of observables, but they are not independent evidence of an operator at several layers for these two operators. A corrected row set with distinct observables per layer is a new preregistration (not done).
