# RESULT — do Ground, Figure and Pattern separate at word, phrase and clause boundaries in a raw-text predictor? (PREREG-PREDICTION-GRAINS.md)

Harness `hypercube/prediction-grains.mjs` (commit 08478bc), one run, 33 qualifying languages (skipped by the preregistered rules: cym, tha, wuu — words not space-delimited; koi, tel — under 200 clause starts). Bar p ≤ 0.0071 (one-sided binomial, family of 7). Disclosure: an aborted smoke run of the same harness (killed at its timeout, no result written) showed me some per-language surprise means before this run; the harness was not changed afterwards.

| Test | Languages separating | Verdict |
|---|---|---|
| H1w Figure at word starts above word-internal characters | 33 of 33 (p 1e-10) | **supported** |
| H1p Figure at phrase starts above word starts | 17 of 33 | not supported |
| H1c Figure at clause starts above word starts | 4 of 33 | not supported |
| H2 surprise rises clause > phrase > word | 1 of 33 | not supported |
| H3w Pattern (next-prediction shift) at word ends above word-internal | 12 of 33 | not supported |
| H3p Pattern at phrase ends | 8 of 33 | not supported |
| H3c Pattern at clause ends | 3 of 33 | not supported |
| H4 F, S and G are not one number | holds in all 33 (|ρ| < 0.9) | holds |

Word gate passed (the instrument sees the easiest boundary). Robustness: order-4 flips the sign in 0 / 2 / 2 languages for the three H1 tests (not fragile).

## Reading
- A raw character predictor sees words (H1w, 33/33) and nothing above them: phrase starts are not more surprising than word starts, and clause starts are *less* surprising than ordinary word starts in most languages (only 4 of 33 higher), the reverse of H2. Pattern shows no boundary effect at any layer.
- So of the three grains, only Figure is visible to the predictor, and only at the word layer. This is evidence against the idea that Ground/Figure/Pattern are recoverable from raw text alone at phrase and clause layers.
- Not tested, only suspected: clause starts begin with common function words (conjunctions, relativisers), which are predictable, so surprisal at the first character may be the wrong carrier for clause boundaries. That is a hypothesis for a new preregistration, not a finding. Ground was reported in the JSON (mean G only) and was not scored.
- Says nothing about the layer count, and nothing about whether Pattern exists in a better-built predictor.
