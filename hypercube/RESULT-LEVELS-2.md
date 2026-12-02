# RESULT — repaired level estimation (PREREG-LEVELS-2.md)

Harness `hypercube/levels2.mjs` (commit a3c130a), run once. 23 systems (Hebrew accents + 22 punctuation languages).

## Verdict: E-null passed; E-recovery FAILED. No estimate is read.

- **E-null PASSED.** Minimum share of permutations giving K=1 was 0.985 (bar 0.95), in every system, both directions. The split-half repair removed the finding of levels in noise.
- **E-recovery FAILED** (bar 0.90 at every true K):
  - Hebrew: true K=1,2,3 recovered 1.00 each; K=4 0.00; K=5 0.00.
  - Median punctuation system (bel): K=1,2 1.00; K=3 0.00; K=4 0.97.

Per the preregistration, if either check fails again no estimate is read and no further repair is made under it. The values in `RESULT-LEVELS-2.json` are unread and carry no weight.

## Observation about the check itself (not a repair, not used)
The synthetic generator assigns true levels along the labels in equal blocks of ceil(L/K). With bel's 4 labels, K=3 gives blocks of 2, i.e. only 2 real levels, so a 0.00 "recovery" there is likely a defect of the check, not of the estimator. Hebrew K=5 (16 labels, blocks of 4) likewise yields only 4 levels. Hebrew K=4 failing at 0.00 is not explained by this. A corrected generator would be a new amendment with its own preregistration, run before any estimate is read.
