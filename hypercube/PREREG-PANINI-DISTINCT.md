# Counting each occurrence once: the double-counting audit (2026-12-02, written and frozen before any count)

Owner, 2026-12-02: "Fix double-counting". A second agent (`opencode.deepseek-v4-pro`, shared pharos, answer to Q2) showed that some observables of the three frozen tables are the same occurrence counted at two layers: the copular nominal predicate (DEF at word, clause and sentence), the compound edge (SYN at word and phrase), and others. The layers-per-operator counts of `RESULT-PANINI-FIRST.md`, `RESULT-PANINI-EVA.md` and `RESULT-PANINI-GAPS.md` therefore overstate recurrence for those operators. This audit measures by how much, using only the rows already frozen.

## What is audited
`hypercube/panini-canon.json` (schema `PaniniCanon@1`), **sha256 b1e4fe950352c307cdefeaaa247943fd055b71abac825ec1396047d1b9ed1e2d**, names for each of the 51 rows the **canonical observable** it counts (for example `copnominal`: a nominal predicate with a copula; `compound`: a compound, flat or fixed relation; `oblcase`: an oblique with a case marker). The rows themselves are not changed.

## The measure
A **witness** is (canonical observable, treebank, sentence, token) for token-level and edge-level observables (an edge is identified by its dependent token), or (canonical observable, treebank, sentence) for sentence-level ones. For each operator, a witness that appears at two or more layers (the same canonical observable and the same token) is **shared**; otherwise **exclusive**. Per operator, four numbers of layers:
1. **old:** layers with any witness (the number reported before).
2. **strict:** layers with at least one exclusive witness (a layer that only repeats another's witnesses does not count).
3. **credit-low:** each shared witness is credited to the lowest layer that has it, and layers with at least one credited witness are counted.
4. **credit-high:** the same with the highest layer.
The range [strict, credit-low, credit-high] is the corrected recurrence; the old number is its upper bound. One run, the 38 treebanks, TEST split (dev when none).

## Hypotheses (reported; no bar, because no corrected claim was preregistered before)
- **H1:** for each operator, the corrected number of layers is below the old number where rows share a canonical observable, and equal to it where they do not. Reported per operator.
- **H2:** SEG (6 layers) keeps all six under every corrected count, because its six rows count different things. Reported.
- Reported: the number and share of witnesses that are shared, per cell and per operator; the list of shared canonical observables (below); the four counts per operator against the old.

## Canonical observables used at two or more layers of one operator (known before the run, from the table)
CON `connective` (sentence, discourse) and `oblcase` (phrase, clause); DEF `appos` (word, phrase) and `copnominal` (word, clause, sentence); EVA `degree` (morpheme, clause); NUL `rootnonverb` (word, sentence); SIG `vfeat` (clause, sentence); SYN `compound` (word, phrase). **Prediction (made before the run, from this list):** layers can be lost only for CON, DEF, EVA, NUL, SIG and SYN; SEG, INS and REC have no shared canonical observable, so their counts cannot change. (An earlier line of this file said REC would lose layers; the list shows it cannot, and it is corrected here before any count.)

## Not claimed
That a shared witness is a mistake in a row (the same occurrence can be evidence at two layers in a theory where layers are views; the claim here is only that it is one occurrence, not two independent ones); that two different observables on the same token are the same occurrence (they are not, and are kept apart by their canonical names); that the corrected counts say anything about the operators themselves.
