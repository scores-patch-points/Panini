# PREREG-LEVELS-2 — repaired estimation of the number of levels of break

Amends PREREG-LEVELS.md after RESULT-LEVELS.md (commit a321647): the first instrument failed E-null and E-recovery, so none of its estimates were read. Written before any run of the repaired instrument. Nothing below was chosen after looking at its estimates; the earlier estimates were not used.

## What changes (only this)
1. **Order and fit on different sentences.** Sentences are split by index: even = half A, odd = half B (within each system, in file order). The label order (by mean X) is computed on one half; the contiguous-group fit and BIC are computed on the other. Both directions are run: A→B and B→A.
2. **Penalty counts the choice of cuts.** BIC(K) = N_fit·ln(SSE_K/N_fit) + (K+1)·ln N_fit + 2·ln C(L−1, K−1), where L is the number of labels with data in the fit half and N_fit the number of gaps in it. The last term is the cost of choosing which K−1 of the L−1 boundaries to cut.
3. **Reported K per system.** K_AB and K_BA. The system's K is the common value if they agree; if they differ, K is the lower one and the system is marked "unstable".

## What does not change
Systems (Hebrew accents; punctuation in the 22 eligible languages), measure (crossing count X per gap), labels, group means reported on the fit half, the bootstrap (200 resamplings of sentences, whole pipeline including the split redone on each resample), the seeds scheme, the frozen tables (accent-ranks.json d039b5f6…, punct-ranks.json 7ef1bc28…), and the predictions: Hebrew K between 3 and 5; punctuation K = 2 in most languages (most = at least 12 of 22).

## Checks that must pass first (same bars as before, run on the repaired instrument)
- **E-null:** with labels permuted among gaps (200 permutations, whole pipeline), K=1 in ≥95% of permutations, in every system, for both directions.
- **E-recovery:** synthetic systems with true K = 1..5 (Hebrew's N and label set) and K = 1..4 (the median-sized punctuation system), within-label noise sd = half the pooled sd of X, true levels assigned along the labels in a fixed arbitrary order unknown to the estimator; ≥90% of 100 syntheses recover the true K, for each K.

If either check fails again, no estimate is read, and no further repair is made under this preregistration. Any later repair is a new amendment. If both pass, estimates and intervals are read as preregistered, with the instability marks reported.

## Scope
Same as before: this estimates levels of break within these two kinds of system. It does not estimate the whole stack, and it does not say there are or are not six.

Harness: `hypercube/levels2.mjs`, committed before the run. Result: `RESULT-LEVELS-2.md/.json`.
