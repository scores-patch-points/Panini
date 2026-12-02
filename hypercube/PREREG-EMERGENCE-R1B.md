# Rung 1 again: units from letters, with a control that isolates structure. Preregistration (2026-12-01, written before the run)

Owner, 2026-12-01: "lets get round 1 working first". `RESULT-EMERGENCE-R1R2.md` showed method A beating its null in 38 of 38 languages but its shuffled-letter control also beating the null in 15, so rung 1 was **not supported as preregistered**, and the ants lost to plain n-grams in 34 of 38. This file replaces rung 1 only. Rung 2 stands as run.

## What went wrong, found on the TRAIN text only
Diagnosis used the first 90% of each train file to build the tables and the last 10% as a held-out slice (English, Catalan, Irish, Croatian); dev and test were not read. Branching entropy after a context depends on how often that context occurred, and a context is more often seen the more frequent its letters are, so "which letters tend to end words" moves the strength even with no context at all. The old tables also gave an unseen context the value 0, which is a letter-frequency effect too.

## The change (the difference that makes a difference)
**Method A2.** The strength of a gap is the **excess** of the branching entropy over what the same context gives in letter-shuffled text: for each context seen in both tables, entropy in the real train text minus entropy in a copy of the train text whose letters were shuffled within each sentence (the baseline). A context missing from either table adds 0. Forward and backward terms are summed; a boundary is a local maximum above 0, at the order K = ceil(log_A N) of the amendment of 2026-12-01 (the order was not changed).
**Method B2 (ants that weigh each other).** One ant per order 1 to K, each with the local maxima of its own excess entropy. Pass 1: every weight is 1. Each pass: the trail at a gap is the sum of the weights of the ants with a boundary there; the consensus is the n gaps with most trail, n being the median of the ants' own boundary counts (derived); each ant's weight then becomes its F1 agreement with the consensus. K passes; the last consensus is the answer. (A first version took a majority of the weight and found almost no boundaries; replaced by the median count during diagnosis, on the train slice only.)
**The control that must fail.** Real tables replaced by tables from a second, independent shuffle of the train letters; the baseline is the first shuffle. Excess over a baseline of the same kind is zero in expectation: this control must not beat the null.

## Data and bar
- Evaluation on the **DEV** split, which no earlier run read, in the **32** treebanks of the 38 that have one (glv, kaz, kir, koi, nds, sms have no dev file and are dropped; the 6 are reported). Training on the train file's raw letters only. Gold: UD token boundaries, as before.
- **Null:** the same number of boundaries placed at random, 1,000 permutations per language, seeded.
- **Bar:** the family correction stays 5% / 6, so the sign test over 32 languages needs **24 of 32** (p = 0.0035; 23 would be p = 0.010, above 0.0083).
- **R1b-A2 supported** if in at least 24 of 32 languages the real score is above the null's 95th percentile **and** the control's is not.
- **R1b-B2 supported** (ants beyond n-grams) if B2's F1 is above A2's in at least 24 of 32 languages. Expected, on the diagnosis, **not**: B2 scored 0.06 to 0.32 against A2's 0.33 to 0.66 on the train slice. It is run because the earlier claim about ants was never confirmed or killed cleanly.
- Reported, not tested: F1 per language for A2, B2, the old A on the same dev text, the control; the old A's control on dev.

## Not claimed
That A2 finds *morphological* units rather than words (the gold is token boundaries); that the shuffle baseline removes every non-structural effect (it removes letter frequency, not, say, orthography conventions such as word-final forms); anything about languages outside these 32.
