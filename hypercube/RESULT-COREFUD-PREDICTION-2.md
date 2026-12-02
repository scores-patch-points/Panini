# Result: the coreference prediction with pronouns taken out (2026-12-02, one run; PREREG-COREFUD-PREDICTION-2.md at 3cd2108, harness 981e670)

Same 24 corpora and dev splits as the first run (23 are eligible once pronouns are gone: one corpus no longer has an event at each layer). Built to kill the first result if pronoun runs and name returns explained it. Raw: `RESULT-COREFUD-PREDICTION-2.json`.

| | first run | **primary: pronoun-headed and zero mentions removed from the chain** | secondary: chain kept, events with any pronoun or zero discarded |
|---|---|---|---|
| events | 10,055 | 7,551 | 5,119 |
| **P2:** share kept after a redescription is higher at the discourse layer, corpora | 21 of 24 (bar 18) | **17 of 23 (bar 17)** | **17 of 23 (bar 17)** |
| pooled share, discourse / sentence | 0.571 / 0.399 | 0.555 / 0.337 | 0.552 / 0.341 |
| pooled difference (shuffle's 97.5th percentile) | +0.172 (0.015) | **+0.217 (0.028)** | **+0.211 (0.033)** |
| **P2 verdict** | supported | **supported** | **supported** |
| P1, discourse layer (share above 0.5, corpora) | 21 of 24: supported | 14 of 23 (bar 17): **not supported** | 16 of 23 (bar 17): **not supported** |
| P1, sentence layer | 5 of 24: not supported | 7 of 23: not supported | 7 of 23: not supported |

## Reading it
- **P2 survived the check that was meant to kill it.** With pronouns and zero mentions out, a redescription made across sentences is still followed by the new description far more often than one made inside a sentence (0.555 against 0.337), by a larger pooled margin than before (+0.217) and well above the shuffle's 97.5th percentile (0.028). So the first result was not a pronoun artefact. It reaches the corpus-count bar **exactly** (17 of 17), so the margin there is nil; the pooled difference is the stronger evidence.
- **P1 at the discourse layer did not survive:** without pronouns, the new description is kept in only 14 of 23 corpora (bar 17). The earlier support for "persists more than reverts across sentences" was partly pronoun runs. The sentence layer's reversion (the next mention returns to the old description after a local redescription) stays as before.
- **What this still does not show.** It is the same data, so this is a confound check, not a replication; the withheld CorefUD test sets are not in the public release. Head lemma remains a crude unit (a name versus a common noun is a redescription, as is a synonym; a possessive or demonstrative is not removed). The prediction is my derivation of the order-of-difference reading, not something the owner or the theory's text states in this form. It is a result about coreference.
