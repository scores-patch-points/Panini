# Rung 1: is the structure REAL? Two tests that do not depend on the tokenizer's conventions. Preregistration (2026-12-01, written before the run)

Owner, 2026-12-01: "can we make it pass more, refine it?" then "and we should be finding REAL structure that is there". An F1 against UD token boundaries measures agreement with one annotation's convention. `RESULT-EMERGENCE-R1B.md` (A2 supported at the bar, 24 of 32) does not say whether the boundaries are real regularities of the language. This asks that directly, with the same method A2, unchanged.

## What was learned first, on the TRAIN file only (first 90% builds, last 10% held out; English, Catalan, Croatian, Irish, Finnish; no dev, no test)
- A compression-chosen cut (the order and the strength threshold that minimise a description length) was tried as a refinement (A3) and **dropped**: it equalled A2 in three languages and chose almost no boundaries in two (Irish F1 0.000, Finnish 0.013). Not run again.
- A2's boundaries *inside* gold words sat on the stem/affix gap that the treebank's lemma and form give (the common-prefix point where a form leaves its lemma) well above chance: English 1,034 hits against 428 expected, Catalan 989/535, Croatian 1,771/1,234, Irish 76/30, Finnish 141/111. The held-out text also compressed far better under A2's segmentation than under random boundaries of the same density (bits per letter, English 4.21 against 6.34; Catalan 5.02/6.68; Croatian 4.82/6.56; Irish 5.67/6.55; Finnish 7.63/7.85), though not as well as under gold tokens (English 3.02).
These two measures are now the tests, so they are run once, on a split not used to find them.

## Data
All **38** treebanks, TEST split (dev when none), training on the train file's raw letters only. (The first registered run read test for the old method A; A2 and these two measures were never run on test.)

## Test T1: the boundaries compress held-out text
- For method A2 (excess entropy over a shuffled baseline, order K = ceil(log_A N), local maxima above 0; the control is a second independent shuffle in place of the real text): segment the train text and the held-out text with the method; learn a unigram word model on the train segmentation; code the held-out text (a word seen costs -log2 of its relative frequency; an unseen word costs its letters plus an escape); report bits per letter.
- **Null:** random boundaries of the same density (the method's count over all gaps) in both train and test, 20 draws per language, seeded; the real segmentation must give fewer bits than **every** one of the 20.
- **A language is clean for T1** if real beats all 20 null draws and the control does not.
- **Reported:** gold-token bits per letter, and the ratio of A2's bits to gold's.

## Test T3: the boundaries inside words are at real morpheme boundaries
- For each held-out gold word whose lemma differs from its form, the **stem gap** is the position after the longest common prefix of form and lemma, taken when that prefix is at least two letters and shorter than the form (the point where an affix begins). A word without such a gap is not used.
- An A2 boundary inside a used word is a **hit** if it falls on that word's stem gap. Under chance a boundary falls on it with probability 1 / (letters - 1); the expected hits are the sum of these, the variance the sum of p(1-p).
- **A language is clean for T3** if hits exceed expectation by more than 1.645 standard deviations (one-sided 5%) **and** the control's boundaries do not.
- **Reported:** the enrichment (hits / expected) per language.

## Bar
Each of T1 and T3 is **supported** if the language is clean in at least **27 of 38** (sign test p = 0.0069, the correction of 5% / 6 kept). If T1 or T3 is not supported, the other is still reported. T3 is the test that goes beyond the tokenizer: its gold (lemma against form) is not a tokenization decision.

## Not claimed
That every boundary is a morpheme boundary (the stem gap is one affix point per word, for lemma-form pairs only, so it undercounts: compounds, prefixes, stem changes); that a hit proves the method knows what a morpheme is; that these tests, with one annotation's lemmas as gold, are the final word on reality. A second corpus of the same language (replication) is the next test, not this one.
