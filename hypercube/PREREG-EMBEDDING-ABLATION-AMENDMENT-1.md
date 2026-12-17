# Amendment 1 to PREREG-EMBEDDING-ABLATION.md

Written 16 Dec 2026, **before any model has seen the held-out split** (UD test files). It adds to the preregistration at commit `6f3b1b1`, which is left as it was. Everything that prompted it was seen on the **fresh** split (UD dev files), pythia-1.4b, English and Finnish, exploratory, script uncommitted at the time.

## 1. The registered permutation null fails on strong signals

The preregistration's null for a fitted direction is: swap the dev labels within pairs, refit the difference of means, evaluate on the evaluation split. When the contrast is strong, the pair differences mostly point one way, so a refit under random swaps is that same direction scaled by the excess of unswapped over swapped pairs, plus noise. Any draw with a positive excess rediscovers the signal, and the maximum of 200 such draws approaches the observed AUC however real the signal is.

Seen on fresh, pythia-1.4b:

| cell | observed AUC | best of the flipped refits | best random direction |
|---|---|---|---|
| Finnish number_verb | 0.945 | 0.948 | 0.777 |
| English person_3_1 | 0.995 | 0.995 | 0.878 |
| Finnish person_3_2 | 0.958 | 0.963 | 0.852 |

Run as registered, such cells would be reported as not separable, and could put a placement "against" for a reason that has nothing to do with it.

## 2. The amended null

Wherever the flipped-refit null is used (test 1, test 5 both parts, P and its controls, test 4, the clause-head measure, both carrier tests), a second judgement is computed. The dev direction stays fixed, and the statistic passes when it exceeds **both**

- the maximum of 200 AUCs with the **evaluation** labels permuted (swapped within pairs; shuffled freely for the construction test, whose items are not paired), and
- 0.5 plus the maximum of |AUC - 0.5| over 200 random unit directions on the same evaluation items (the second null test 1 already had).

"Opposite" is the mirror image of both. Test 4's count is compared with the maximum of the same count over 200 joint label permutations, one draw shared by every source applied to a target. 200 draws and 10 seeds are unchanged.

## 3. How it is reported

**Every test and every verdict is reported twice: as registered and as amended.** Neither replaces the other. Where they disagree, both verdicts are printed side by side. The amended null was chosen after seeing that the registered one failed strong cells on fresh, so it is the more permissive choice made with that knowledge, and a reader should weigh an amended "for" accordingly.

## 4. Clarifications of how the verdict is computed

Settled in code before the freeze, where the preregistration was silent or the draft code did not follow it:

- A test passes for a placement in a model when it passes in a **strict majority of that model's tested cells** (languages). The preregistration gave the per-cell tests and not this aggregation.
- "for" requires 1, 2, 3, 4, 5 and P to pass **together in each of at least two models**. A draft of the code could have returned "for" with test 2 passing in one model; that is fixed.
- Test 3 stops at the first other feature it fails on, the cell's outcome being decided. Features after that are not run.

## 5. Unchanged

Probes, contrasts, splits, caps, the signature, the choice of layer, test 2 and its null, the predictions H1 to H7.
