# Preregistration: does alongside/within go inside the word?

Written 16 Dec 2026, after `RESULT-CUBE-HOLON.json` (learned on clauses, sorted phrases in 41 of 41 languages; failed on Sanskrit compounds). Seen beforehand: counts of compound subtype labels per treebank, which choose the material. No compound outside Sanskrit has been scored.

## Design

- **The axis is not refitted.** It is the mean of the clause directions of `cube-holon.py`, learned from the train files of the 45 languages, leaving out the scored treebank's own language where it is one of them. The word-order feature is set to zero, because which member is drawn second is an annotation convention.
- **One adaptation, fixed now:** at this level "same size" is the ratio of the shorter member's length in characters to the longer's.
- **Material:** every treebank in `UD_TREEBANKS`, all splits, with at least 15 `compound` pairs of each kind: *alongside* = a subtype `redup`, `svc`, `coord`, `conj` or `dvandva`; *within* = every other `compound`. Up to 1,500 a side. **Sanskrit-Vedic is excluded from every summary**, having been scored already; its number is printed.
- **Score:** AUC per treebank. Summary: mean over treebanks, 95% interval bootstrapped over treebanks (2,000 draws), and the largest mean from 200 sets of random directions.
- Reported for all treebanks, and separately for **reduplication** (alongside = `redup` only) and **serial verbs** (alongside = `svc` only), each where 15 pairs are reached.

## Predictions that can fail

- H1. Across treebanks the interval lies wholly above 0.5 and at least 70% of treebanks are above 0.5.
- H2. The mean exceeds the random-direction maximum.
- H3. **Serial verbs on their own** have an interval wholly above 0.5. (Reduplication is close to sorted by definition, two copies of a word being alike, and a pass there alone would mean little.)
- H4. **The Sanskrit excuse, as a prediction.** Across treebanks, the AUC correlates positively with the share of compound pairs in which both members carry morphological features, above the largest correlation in 200 shufflings.

## Verdict

H1, H2 and H3: *it goes inside the word.* H1 and H2 without H3: *it reaches reduplication and no further is shown.* H1 fails: *it stops at the word.*
