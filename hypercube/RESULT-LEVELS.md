# RESULT — estimating the number of levels of break (PREREG-LEVELS.md)

Harness `hypercube/levels.mjs` (commit b763f34), run once. Systems: Hebrew accents + 22 punctuation languages.

## Verdict: the instrument failed both validity checks. No estimate is read.

PREREG-LEVELS says estimates are not to be read if either check fails. They are not.

- **E-null FAILED.** With labels permuted, K=1 was recovered in ≥95% of 200 permutations in **0 of 23** systems that passed that bar (the minimum share was 0 for Hebrew accents; the punctuation languages ranged from 0.4 up). A method that finds levels in noise cannot be used to count levels.
- **E-recovery FAILED.** Hebrew: K=1 0.83, K=2 0.94, K=3 0.91, K=4 0.32, K=5 0.09 (bar 0.90). Median punctuation system (bel): K=3 recovered 0.00.

## Diagnosis (not a fix)
The preregistered procedure orders the labels by their own mean X and then fits groups to that order. Choosing the order from the same data that is then scored inflates the fit under any null, and BIC's penalty (k+1)·ln N does not cover that selection. This is a flaw in the frozen design, not in the data.

## What this does and does not say
- It does not say there are or are not any particular number of levels in accents or punctuation.
- Any repair (for example, order labels on one half of the sentences and fit on the other half, or order by an independent ranking) is an amendment with its own preregistration, frozen before it is run. The numbers in `RESULT-LEVELS.json` were produced by the failed instrument and carry no weight.
