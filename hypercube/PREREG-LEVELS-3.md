# PREREG-LEVELS-3 — level estimation with a corrected recovery check

Amends PREREG-LEVELS-2.md after RESULT-LEVELS-2.md (commit 495beeb). E-null passed there; E-recovery failed, and part of that failure is a defect in the check, not the estimator: the synthetic generator gave true levels in blocks of ceil(L/K) labels, so with 4 labels and K=3 only 2 levels existed. Written before any run of the corrected check.

## Disclosure
The estimates of runs 1 and 2 are unread by rule, but I saw some of them in terminal output (run 1: several punctuation languages at K=2 or 3; run 2: Hebrew accents at K=8). They came from instruments that failed their checks. The rules below are mechanical and do not use them; the predictions (Hebrew K 3–5, punctuation K=2 in at least 12 of 22) were frozen in PREREG-LEVELS.md and are not changed.

## What changes (only the check and the read rule)
1. **Generator.** True level of label i (labels in a fixed arbitrary order, unknown to the estimator) is floor(i·K/L), which gives exactly K non-empty levels whenever L ≥ K. A system with L < K is not tested at that K.
2. **Per-system recovery.** The check is run for every system, at its own N and label set, for every K from 1 to min(6, L): 100 syntheses each, level spacing 1 crossing, within-label noise sd = half the pooled sd of X, counts rounded and floored at 0 as before. The estimator is the PREREG-LEVELS-2 pipeline unchanged (order on one half, fit on the other, cut-choice penalty, K = lower of the two directions).
3. **Read rule (per system).** An estimate K̂ is read only if (a) E-null holds for that system (≥95% of 200 whole-pipeline label permutations give K=1) and (b) recovery ≥ 0.90 at every true K from 1 to min(K̂+1, L). A system whose K̂ fails (b) is reported as "unresolved at K̂", with its recovery table, and is not counted in any prediction. A system failing (a) is reported as failed.
4. **Prediction scoring** uses only systems whose estimate is read: Hebrew accents K in 3..5; punctuation K=2 in at least 12 of the 22 languages — if fewer than 12 punctuation systems are readable the prediction is "not testable", not "not supported".

## Unchanged
Systems, X, labels, tables (accent-ranks.json d039b5f6…, punct-ranks.json 7ef1bc28…), the split by sentence index, the penalty, the bootstrap (200, whole pipeline), E-null form (labels permuted among gaps), scope (levels of break within these two kinds of system; not the whole stack; says nothing for or against six).

Harness `hypercube/levels3.mjs`, committed before the run. Result `RESULT-LEVELS-3.md/.json`. One run; a failure of the read rule is a result, not a reason to rerun.
