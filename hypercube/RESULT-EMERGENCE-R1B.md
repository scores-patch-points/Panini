# Result: rung 1 again (2026-12-01, one registered run on the DEV split, PREREG-EMERGENCE-R1B.md at e84b980)

32 treebanks with a dev split (glv, kaz, kir, koi, nds, sms have none and are dropped). Bar: 24 of 32 (sign test p = 0.0035, corrected for six tests). Raw numbers: `RESULT-EMERGENCE-R1B.json`. Nothing was changed after the first number was seen.

| test | result | verdict |
|---|---|---|
| **A2** (excess entropy over a shuffled baseline) beats its null | **32 of 32**; median F1 0.498 against a null 95th percentile of 0.197 | beats the null everywhere |
| **A2 control** (a second shuffle in place of the real text) must not beat the null | beat the null in 8 of 32 (gla, hrv, lav, pcm, san, slk, slv, wuu); median control F1 0.219 | **clean in 24 of 32: A2 supported, exactly at the bar** |
| **B2** (ants that weigh each other) beats A2 | B2 better in **1 of 32** (wuu); median B2 F1 0.127 against A2's 0.498 | **not supported**: the ants are worse than the plain method, again |

## Reading it
- **The fix worked, narrowly.** In the first run the control beat the null in 15 of 38; with the excess measure, 8 of 32, and in seven of those eight the control's F1 sits within about 0.01 of the null's 95th percentile (hrv 0.2208 against 0.2162; gla 0.2575 against 0.2556). Only Shanghainese is clearly above (0.277 against 0.243). With a 95th-percentile null, about 1.6 of 32 languages would exceed it by chance alone, so 8 is more than chance but the residual effect is small and not proven to be structure-free. The verdict is the preregistered one, not a claim that the control is perfectly clean.
- **What it costs.** Median F1 falls from 0.562 (the old method on the same dev text) to 0.498: some of what the old method used is a real property of how words end in a language, and it is removed with the letter-frequency effect. Removing it is the point of the control, not a loss of structure found.
- **Ants:** three separate designs (summed orders, trail passes, agreement-weighted consensus) have now lost to the single best order. No version of the ant idea has beaten plain branching entropy at this task. The reason given by the data: the orders below K add noisy boundaries and nothing the best order does not already hold.
- **Not shown:** that these boundaries are morphemes rather than words; that the result holds outside these 32 languages (a convenience sample, many Indo-European).
