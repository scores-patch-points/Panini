# RESULT — scorecard, run 2 (PREREG-SCORECARD.md + Amendments 1–2)

Harness `hypercube/scorecard2.mjs` (commit d2a5b13), one run, gold and read. **Dev and validation are REUSED** (run 1 saw them). Final split unread. Same 1000 ids; gold 21 languages (420 pairs), read 16 (240 pairs).

## Checks: all pass
V1 (every interval contains its point) and V2 (20 A/A shuffles, 0 of 20 intervals excluding 0) pass in all four condition-splits.

## Pooled out-of-sample R² (no-information = 0)
| | M1 surface | M2 plain UD relations | M3 cube alone | M4 relations + cube | M5 relations + shuffled cube |
|---|---|---|---|---|---|
| gold, dev | .4077 | .4352 | .4129 | .4361 | .4205 |
| gold, validation | .4112 | .4394 | .4178 | .4414 | .4230 |
| read, dev | .3510 | .3499 | .3318 | .3444 | .3324 |
| read, validation | .3507 | .3495 | .3300 | .3428 | .3292 |

## Gap (what the cube adds on top of UD relations), 95% intervals
| | GAP = M4 − M2 | GAP − control | languages with GAP > 0 |
|---|---|---|---|
| gold, dev | +0.0009 [−0.0001, +0.0018] | +0.0155 [+0.0134, +0.0178] | 13 of 21 |
| gold, validation | +0.0019 [+0.0001, +0.0039] | +0.0184 [+0.0153, +0.0216] | 16 of 21 |
| read, dev | −0.0055 [−0.0064, −0.0047] | +0.0120 [+0.0100, +0.0139] | 0 of 16 |
| read, validation | −0.0066 [−0.0079, −0.0055] | +0.0136 [+0.0108, +0.0167] | 0 of 16 |

## Verdict by the preregistered rule: not supported
Support needs both GAP and GAP − control above 0 in dev and validation. Gold passes validation only (dev interval of GAP reaches −0.0001). Read fails both: the cube makes prediction worse.

## What this says
- UD relations carry nearly all of it: they predict R² ≈ .44 of a translation's cube counts from gold annotation, and the cube adds at most about 0.002 on top.
- The cube alone is worse than UD relations alone (M3 − M2 ≈ −0.022 gold, −0.019 read). The cube's labels are derived from the UD tree, so they lose information that the relations keep.
- The cube carries real signal against noise columns (GAP − control > 0 everywhere), but mostly signal UD relations already hold.
- From raw text the cube hurts, and the whole level drops (M2 .44 → .35); reader error is far bigger than any cube gain.
- Pooled R² differs in level from run 1's per-column mean (0.24 → 0.44): a change of estimand, not an improvement. Do not compare the two.
- This measures count prediction across translations only. It says nothing about the cube's use for question answering or beliefs.
