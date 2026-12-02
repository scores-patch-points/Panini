# Rung 1, the two tests done properly. Preregistration (2026-12-01, written before the run)

Owner, 2026-12-01: "Yes, write and run", after `RESULT-EMERGENCE-R1C.md` showed both real-structure tests were too weak: the compression null (random boundaries) is beaten by any deterministic segmentation, and the stem-gap chance model (uniform inside a word) ignores that affixes sit near word ends. Method A2 is unchanged. Only the nulls and the data change.

## Data
All 38 treebanks. The tables (real, baseline shuffle, control shuffle) are built from the **first 90%** of the train file's sentences (raw letters, no annotation); everything is scored on the **last 10%** of the same file, which the tables never saw. No run has scored that slice except as a development check in five languages (English, Catalan, Croatian, Irish, Finnish) for the earlier methods; dev and test have been read by earlier runs and are not used here.

## T1': does A2 compress held-out text better than a segmentation with no linguistic content?
Bits per letter on the held-out slice, a unigram word model learned on the same method's segmentation of the first 90% (an unseen word costs its letters plus an escape), as in R1C. Nulls, both deterministic, both at A2's own boundary density (taken on the first 90% for the training segmentation and on the held-out slice for the scored one):
- **Hash null:** a boundary after a gap if a hash of the K letters before it (K = the order A2 uses) falls below a threshold that gives the density. Five different salts; **A2 must beat all five**.
- **Chunk null:** equal chunks of round(1 / density) letters from the start of each sentence.
A language is **clean for T1'** if A2 beats the hash null (all five) and the chunk null **and** the control (A2 with a second independent shuffle in place of the real text) does **not** beat all of them. (A control that is itself a deterministic function of the context should sit with the nulls.)

## T3': do the boundaries inside words land on the stem gap more often than boundaries placed by position alone?
- Words and the **stem gap** as in R1C: a held-out gold word whose lemma differs from its form; the gap after the longest common prefix when that is at least two letters and shorter than the form.
- **Position-matched chance:** for each distance e from the word's end (in gaps), p_e = (used words whose stem gap lies at distance e) / (used words that have a gap at distance e), estimated on the held-out used words of that language. The expected hits of a set of inside boundaries are the sum of p_e over them; the variance the sum of p_e(1 - p_e). This removes the end-of-word bias that made R1C's chance model too weak.
- A language is **clean for T3'** if A2's hits exceed this expectation by more than 1.645 standard deviations (one-sided 5%) **and** the control's do not. A language with no used words is excluded from the count and listed.
- **Paired, reported:** in how many languages A2's hits over position-matched expectation are above the control's.

## Bar
T1': clean in at least **27 of 38** (p = 0.0069 at the corrected 5% / 6). T3': clean in at least the smallest k with sign-test p <= 0.0083 for the N languages that have used words (computed in the run and reported with N; for N = 33 that is 24, for 34 it is 25). Each is judged on its own.

## What each outcome would mean
- Both supported: A2's boundaries are better than any context-hash or equal-length segmentation at compressing new text, and their within-word members sit at the stem/affix gap more than position alone predicts: structure beyond the tokenizer, in these languages.
- T1' supported and T3' not (or the reverse): the supported part stands alone; the other is a limit (T3' needs lemma-form pairs and counts one affix point per word).
- Neither: rung 1's score against UD tokens (R1B) is real as agreement with the convention, and nothing more is claimed about the structure.

## Not claimed
That a hit is a morpheme (one affix point per lemma-form word, an undercount); that the hash and chunk nulls are the only linguistically empty segmentations; anything outside these 38 treebank languages.
