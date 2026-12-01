# Result: emergence ladder, rungs 1 and 2 (2026-12-01, one registered run, PREREG-EMERGENCE.md amended at ee346cc)

38 commercial-safe treebanks, raw TRAIN text in, UD TEST gold out. Bar for every rung: beat the null in at least 27 of 38 (sign test p = 0.0069, corrected for six tests). Raw numbers per language: `RESULT-EMERGENCE-R1R2.json`. Run on a seed fixed in advance; nothing was changed after the first number was seen (the one change, to rung 2's linkage, was made before the run and is disclosed in Amendment 2).

| test | result | verdict under the preregistered bar |
|---|---|---|
| **R1, method A** (branching entropy) beats its null | 38 of 38 languages; median F1 0.557 against a null 95th percentile of 0.244 | beats the null everywhere |
| **R1, control** (shuffled-letter training must not beat the null) | the control also beat its null in **15 of 38** languages (cat, cym, gla, gle, hrv, kaz, kor, lav, ron, san, slk, slv, tha, wuu, ydd); its median F1 is 0.229, at the null, but in those 15 it reaches about 0.4 to 0.6 of the real F1 | clean (real above null and control not) in **23 of 38**, short of 27: **R1 not supported as written** |
| **R1b, method B** (ants) beats A | B beats A in **4 of 38**; A is better in 34 | **not supported**. The ants are worse than the plain n-gram method, as the climb test also found them no better. B's own control beats its null in 22 of 38 (clean in 16) |
| **R2** (classes from contexts) beats its null and the frequency baseline | null 35 of 38; frequency baseline 35 of 38; both 35; median V-measure 0.473 against null 95th 0.260 and frequency 0.218; the shuffled-word-order control beat the null in 1 of 38 (Lithuanian) | **supported** (35 of 38 against a bar of 27) |

## Reading it
- **Units from letters: the structure is there, the proof is not clean.** A is far above chance in every language, which is not in doubt. But in 15 languages, when the model is trained on letters shuffled inside each sentence it still beats the same null. Something in letter statistics alone (letter frequencies, which letters tend to end words) carries boundary information. So A's F1 is partly "knows how words end in this language", not only "found a boundary from context". The preregistered control is exactly meant to separate those, and it does not in 15 languages. A cleaner control (shuffle letters across sentences, or compare against a unigram-letter model) is a new design and would need its own preregistration.
- **The ants add nothing.** All context orders summed with trails are worse than the single best order in 34 of 38 languages. This is the fourth time an ensemble or ant device has tied or lost to the plain n-gram (climb test, 2026-11-30).
- **Classes from contexts work, and are not an artefact of word order.** V-measure against UPOS of 0.47 at the oracle class count, well above both nulls, with the shuffled-word-order control mostly at the null. The three languages that fail: Kazakh (V 0.69, but its null 95th percentile is 0.76 and the frequency baseline 0.74: a small treebank where nearly any grouping scores high), Komi (a tiny treebank: V 0 against a null 95th of 1.0, degenerate), Sanskrit (V 0.17 against 0.18 and 0.21).
- **Caveats on R2:** the class count is the gold's (an oracle, named in the prereg); only the most frequent types are clustered, so the median share of test tokens scored is 0.46; the "predicted units" second condition was not built and is not run; UPOS is one annotation's idea of a class.

## Not done in this run
Rung 3 (relations from predictability) and rung 4 (the signatures of SEG, CON, SYN at three layers) are not built. Nothing here bears on recurrence across layers; that is rung 4's question.
