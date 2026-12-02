# Result: rung 1's structure, tested with nulls that have no linguistic content (2026-12-01, one registered run, PREREG-EMERGENCE-R1D.md at c4fca14)

38 treebanks; tables from the first 90% of each train file, scored on the last 10%. Method A2 unchanged. Raw numbers: `RESULT-EMERGENCE-R1D.json`.

| test | result | verdict |
|---|---|---|
| **T1'** held-out compression: A2 beats five hash-of-context segmentations and an equal-chunks segmentation of the same density, and the control does not | A2 beats all six nulls in 29 of 38; the control does in 6; clean in **24 of 38** (bar 27) | **not supported** |
| **T3'** boundaries inside words fall on the stem/affix gap more than boundaries placed by position alone, and the control's do not | A2 significant in 30 of 33 languages with such words; control in 5; clean in **25 of 33** (bar 24) | **supported**, one above the bar |

## Reading it
- **T3' is the evidence of real structure.** With the end-of-word bias removed by the position-matched chance, A2's boundaries inside words sit on the lemma-to-form stem gap about 1.5 times as often as the position-matched expectation (median ratio 1.52; the control's is 1.00), and above the control's in 30 of the 33 languages. The gold here (lemma against form) is not a tokenization decision, so this is agreement with something other than the convention A2 was first scored on. The eight languages not clean are mostly cases where the control is also above the expectation (afr, koi, ron, slk, ydd) and small samples (hat, sms); glv is below 1. fao, mlt, tel, tha and wuu have no lemma-form pairs with a stem gap and are not counted.
- **T1' is not supported, and the reason is informative.** Equal-length chunks (a fixed n-gram model in effect) compress held-out text *better than A2's segmentation* in eight languages (cat, ces, eng, hrv, lav, ron, san, slv: e.g. English 4.21 for A2 against 4.18 for chunks). Bits per letter under a unigram "word" model is a measure that rewards short, frequent pieces whatever they are; it does not separate words from n-grams. It does show A2 beats the context-hash null in most languages. The measure is a weak instrument for "real structure"; it is not evidence against it.
- **What stands.** Rung 1 (units from letters) is supported against UD tokens (R1B, 24 of 32) and, for the within-word part, against stem/affix gaps with matched chance (R1D T3', 25 of 33). Not shown: a test of word boundaries that no n-gram model reproduces (T1' failed that); morphemes beyond the one affix point per lemma-form word; replication in a second corpus.
