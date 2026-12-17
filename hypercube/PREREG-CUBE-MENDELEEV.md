# Preregistration: does the middle cube predict a cell it was not shown?

Written 16 Dec 2026, before any of the transfers below has been computed. Seen beforehand: within-language smell results for English, Catalan and eight more languages (`RESULT-ALIGNMENT-SMELL*.json`), in which Spanish and Portuguese future and conditional contrasts scored high on each other. Those comparisons were within one language and shared the present indicative as a pole; they motivate this test and do not count toward it.

## The claim

`tables/marker-translation.json` places Tense=Past on *actual* and Tense=Fut on *possible*, and, separately, Mood=Ind on *actual* and Mood=Cnd on *possible*. If possible/actual is one axis, a direction learned only from **tense** in one language should sort **mood** in another, with the sign already given by the table, and vice versa.

## Design

- Languages: Catalan-AnCora, Italian-ISDT, Czech-CAC, Russian-Taiga, Latvian-LVTB.
- Contrasts, same-lemma pairs from UD: **tense**, Past (+) against Fut (-); **mood**, Ind restricted to Tense=Pres (+) against Cnd (-). No pole is shared between the two. **Controls:** verb Number, Plur against Sing; verb Person, 3 against 1.
- Vector for a token: `bge-m3` of the sentence minus `bge-m3` of the sentence without the word. Direction: mean of (+ minus -) over pairs from the **train** file of the source language. Scored by AUC on pairs from the **test** file of the target language, run once. Up to 100 pairs per cell; under 8 is unreached.
- Only ordered pairs of **different** languages are scored, in both directions (tense to mood, mood to tense).

## Predictions that can fail

- H1. The sign is the table's (oriented AUC above 0.5) in at least 70% of cross-language, cross-category cells. Chance is 50%.
- H2. The mean oriented AUC over those cells exceeds the largest mean obtained from 200 sets of random directions of the same shape.
- H3. The tense or mood direction separates the target better than **both** control directions from the same source language (controls taken in whichever orientation flatters them) in at least half the cells.

For: all three. Against: H1 and H2 both fail. Anything else is reported as partial. This is smell (rule 12): a pass nominates that the axis is real and does not close it.
