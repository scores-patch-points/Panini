# Preregistration: is alongside/within a holon axis?

Written 16 Dec 2026, after `RESULT-CUBE-SEAT.json` (the largest residual direction in clauses runs from coordination to subordination) and before anything below has been computed.

## Claim under test

If the direction is about whether two units stand at the same level or one is inside the other, then an axis learned **only from clauses** should sort **phrases**, without refitting. If it is only a fact about how treebanks draw clauses, it will not.

## What the axis may see

The direction in the seat run was built from relation labels, which would let it read the answer off `conj`. So the axis is relearned from a description of a **pair of units** that contains no relation label of the pair and no conjunction, subordinator or case marker:

same UPOS; overlap of their morphological feature values; ratio of the smaller subtree to the larger; overlap of the relations of their own children, with `cc`, `mark`, `case` and `punct` left out; log distance between the two heads; whether the second unit follows the first.

## Design

- **Learn** (train files, per language): verb-headed `conj` pairs (+, alongside) against verb-headed `advcl` and `ccomp` pairs (-, within), up to 2,000 a side, at least 50. Direction: difference of means divided by pooled variance. The axis for a language is the mean of the directions of the **other** languages.
- **Score** (test files, AUC, at least 30 a side, up to 1,500): 
  - *clauses*: the same contrast as learning. This is the gate.
  - *phrases*: noun-noun `conj` (*the king and the horse*) against noun-noun `nmod` (*the king's horse*).
- **Pāṇini**: compounds annotated as coordinative (a `compound` subtype naming coordination or dvandva) against all other `compound` pairs, any split of any treebank in `UD_TREEBANKS` that has both, pooled within a treebank, at least 15 a side, scored by the mean direction of all languages.
- Languages: the 45 of the earlier runs. Summary per contrast: mean AUC over languages, 95% interval bootstrapped over languages (2,000 draws), and the largest mean from 200 sets of random directions. The typed numbers are typed gaps.

## Predictions that can fail

- H0, the gate. On clauses in unseen languages the mean AUC exceeds the random maximum. If not, nothing below is read.
- H1. **On phrases, with no refitting**, the interval lies wholly above 0.5 and at least 70% of languages are above 0.5.
- H2. On phrases the mean exceeds the random-direction maximum.
- H3. **Pāṇini.** Coordinative compounds score more alongside than other compounds in a majority of the treebanks reached. Unreached if no treebank has both.

## Verdict

H0, H1 and H2: *a holon axis, to be retested below the word.* H0 without H1: *a fact about clauses.*
