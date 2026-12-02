# RESULT — scorecard: what the cube adds beyond plain UD relations (PREREG-SCORECARD.md + Amendment 1)

Harness `hypercube/scorecard.mjs` (commit c7fd7c7). First run: dev and validation only, gold and read, once each. The final split was not read. 1000 common sentence ids; dev 400, validation 300. Gold: 21 languages (420 pairs). Read: 16 languages (Arabic, Galician, Hindi, Polish, Portuguese have no held parser; 240 pairs).

## Out-of-sample R² (against the training mean, so a no-information guess is 0)
| | M1 surface | M2 plain relations | M3 cube alone | M4 relations + cube | M5 relations + shuffled cube |
|---|---|---|---|---|---|
| gold, dev | 0.217 | 0.238 | 0.236 | 0.243 | 0.219 |
| gold, validation | 0.234 | 0.264 | 0.258 | 0.268 | 0.242 |
| read, dev | 0.191 | 0.182 | 0.180 | 0.175 | 0.159 |
| read, validation | 0.192 | 0.182 | 0.179 | 0.172 | 0.157 |

## The gap
- **Gold:** GAP = M4 − M2 = +0.0047 (dev), +0.0044 (validation). The shuffled-cube control is negative (−0.019, −0.021), so the cube beats the control by +0.024 and +0.026 points. 16 of 21 languages have a positive gap. The largest are English (+0.015) and German (+0.010).
- **Read:** GAP = −0.0067 (dev), −0.0097 (validation); 0 of 16 languages positive. The cube hurts when the sentence is read from raw text; the control hurts more (−0.022, −0.025).

## Verdict by the preregistered rule: not supported
The rule needs the interval of GAP − GAP0 to exclude 0 in both dev and validation. Gold passes validation only; read passes dev only; neither passes both. 

## The intervals cannot be trusted
Most of the reported 95% intervals do not contain their own point estimates (for example gold dev GAP = +0.0047 with interval [−0.918, −0.0045]). The per-column R² is averaged over columns that are nonzero in only a few sentences, so a resample that misses those sentences gives huge negative values. The two "supported in one split" flags above come from these unstable intervals and carry no weight. The point estimates are what the run shows; the interval method failed on its own terms. A repair (for example pooling squared errors over columns before dividing, or dropping columns with fewer than a stated number of nonzero sentences) is an amendment with its own preregistration, run on the same dev and validation ids, with the final split still unread.

## What this says
- Plain UD relation counts predict about a quarter of the variation in a translation's cube counts (gold R² ≈ 0.24–0.26). The cube adds about 0.005 R² points on top, positive in 16 of 21 languages, which is the same size as the +0.008 in the pasted opencode figure. It is not distinguishable from zero by the rule as preregistered.
- From raw text, the gain disappears (0 of 16 languages); reader error is larger than the cube's contribution, so reader repair is the first lever, as the error-correction rules say.
- No claim about the final split; it is unread.
