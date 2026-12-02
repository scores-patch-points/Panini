# Result: is rung 1's structure real? (2026-12-01, one registered run on the TEST split, PREREG-EMERGENCE-R1C.md at e56e874)

38 treebanks, method A2 unchanged. Bar 27 of 38 (p = 0.0069). Raw numbers: `RESULT-EMERGENCE-R1C.json`.

| test | result | verdict |
|---|---|---|
| **T1** held-out compression beats random boundaries of the same density, and the control does not | A2 beat all 20 random draws in 38 of 38 (median 5.39 bits per letter against 6.74; gold tokens 3.87; A2 / gold median 1.33). **The control beat them too in 38 of 38** | clean in **0 of 38**: **not supported** |
| **T3** boundaries inside words fall on the stem/affix gap above chance, and the control's do not | A2 significant in 30 of 38; the control also significant in 14; clean in **17 of 38** | **not supported** as preregistered |

## What the controls show (the point of having them)
- **T1 was a weak test, and the control said so.** Random boundaries make a word model learn nothing; any *deterministic* function of the letters (the shuffled-trained control is one) repeats its segments, so it compresses better than random whether or not there is structure in it. A2 compressing better than random is therefore not evidence of structure. The null should have been a deterministic segmentation without linguistic content (every k letters; boundaries decided by a hash of the preceding letters, at the same density). That null was not run, so T1 says nothing either way.
- **T3's chance model was too weak.** I took a boundary inside a word to hit a stem gap with probability 1 / (letters - 1), uniform. Stem gaps are not uniform: an affix begins near the word's end, so any boundary rule that leans toward word ends will hit more than the uniform expectation, structure or not. With thousands of words the small excess is "significant" (the control reaches z of 10.8 in Kazakh). That is why 14 controls pass and the verdict is not supported.

## An exploratory comparison, not a verdict (not preregistered; read as such)
Where words with a stem gap exist (33 of 38; fao, mlt, tel, tha, wuu have none), A2's enrichment (hits over uniform expectation) is above the control's in **32 of 33**; A2's lies between 1.01 and 2.73 (median 1.54) and is never below 1; the control's maximum is 1.38 and its median 1.00. So the two are different in the direction structure predicts, which the preregistered test (A2 against uniform chance, control against uniform chance) could not show. This is a hypothesis to test properly, not a result.

## Next test, to be preregistered before it is run
- **T1':** the null is a deterministic segmentation with no linguistic content (a hash of the preceding k letters decides each boundary, same density; and equal-length chunks); A2 must beat both in 27 of 38.
- **T3':** compare A2 with its control *directly* (paired, per language: A2's hit rate above the control's, with the position of each boundary relative to the word's end matched), and require the control to stay at its own chance rate.
- **Data:** the last 10% of each train file (held out from the tables), which no run has scored except in five languages for diagnosis, since dev and test have been read.
