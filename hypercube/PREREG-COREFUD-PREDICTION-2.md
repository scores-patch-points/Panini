# The coreference prediction again, with pronouns taken out (2026-12-02, written before the run)

Owner, 2026-12-02: "Yes, run it". `RESULT-COREFUD-PREDICTION.md` supported P2 (a redescription made across sentences is followed by the new description more than one made inside a sentence; 21 of 24 corpora, pooled difference +0.172) and named a confound it did not exclude: **pronouns counted as descriptions**, so pronoun runs ("Mary, she, she") and returns to a name after an appositive ("Mary, the doctor, ... Mary") could give the pattern with no change of ground. This run is built to **kill** the earlier result if the confound explains it.

## Change from the first preregistration (nothing else changes)
- **Primary variant (the verdict):** a mention whose head token has UPOS **PRON**, or that is a zero mention (an empty node), is **removed from the chain** before any event is formed. Events are then formed over the remaining mentions in order, exactly as before: a redescription is two consecutive remaining mentions with different head lemmas; its layer is sentence when they are in one sentence, discourse otherwise; its outcome is read on the next remaining mention (persist if it repeats the new lemma, revert if it repeats the old, other otherwise, which is left out). Clusters with fewer than three remaining mentions give no event.
- **Secondary variant (reported, not the verdict):** the chain is kept whole, and every event in which any of the three mentions is pronoun-headed or zero is discarded.
- **Tests, bars and null:** as in `PREREG-COREFUD-PREDICTION.md`: eligible corpora have an event at each layer; sign-test bar at p <= 0.025 for n eligible corpora; P2 supported only if the corpus count reaches the bar and the pooled difference (discourse minus sentence share) exceeds the 97.5th percentile of 1,000 within-corpus shuffles of the layer labels; **falsified** if the pooled difference is at or below the shuffle median or the corpus count is at or below n/2.
- **Data:** the same dev splits as the first run. **This is a check of a confound on the same data, not an independent replication**; the withheld CorefUD test sets are not in the public release.

## What each outcome means
- P2 still supported with pronouns removed: the pattern is not a pronoun artefact; the reading survives this check (and stays unreplicated on new data).
- P2 falsified or not supported: the first result was largely a pronoun effect (pronoun runs across sentences, name returns inside them), and the reading is not supported by coreference.

## Not claimed
That UPOS PRON captures every pronominal expression (demonstratives, possessives and null subjects are partly out of scope here); that removing mentions leaves the chain unbiased (it shortens clusters, which the secondary variant addresses differently); anything beyond coreference in these corpora.
