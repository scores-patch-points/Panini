# Result: the coreference prediction (2026-12-02, one run; PREREG-COREFUD-PREDICTION.md at 9dfce58, harness 6864732)

24 CorefUD 1.3 corpora, dev split, all eligible; 10,055 redescription events followed by another mention (persist or revert). Sign-test bar 18 of 24 (p <= 0.025). Raw: `RESULT-COREFUD-PREDICTION.json`.

| | result | verdict |
|---|---|---|
| **P1, discourse layer:** after a redescription made across sentences, the next mention keeps the new description more than it returns to the old | above 0.5 in **21 of 24** corpora; pooled share 0.571 | **supported** |
| **P1, sentence layer:** the same after a redescription inside one sentence | above 0.5 in **5 of 24** corpora; pooled share **0.399** | **not supported**: after a local redescription the next mention returns to the old description more often than it keeps the new one |
| **P2, the discriminating test:** the share is higher after a discourse-layer redescription than after a sentence-layer one | higher at the discourse layer in **21 of 24** corpora (bar 18); pooled difference **+0.172** against a shuffle's median -0.004 and 97.5th percentile +0.015 | **supported** |

## Reading it
- **P2 held, in the direction priming does not predict.** Priming (repeat the last-used expression, stronger when mentions are near) would make the sentence layer keep the new description more; it keeps it less. A redescription made across sentences is followed by the new description 57% of the time against the old one's 43%; one made inside a sentence is followed by the old one 60% of the time. This is what the order-of-difference reading predicts, stated before the count, and could have failed.
- **What it does not establish.** The unit of "description" is the head lemma, and **pronouns are not separated from nouns**: a chain "Mary, she, she" or "Mary, she, Mary" counts a pronoun as a different description. A discourse-layer persistence of a pronoun run and a sentence-layer return to a name after an appositive ("Mary, the doctor, ... Mary") would produce this pattern with no change of ground at all. The preregistration named head lemmas as a crude unit and did not exclude pronouns; **so the result may reflect pronoun runs and name returns, not the movement of a ground**. The follow-up that would settle it (a new preregistration): drop mentions whose head is a pronoun, repeat the test, and test the same prediction on the withheld test sets that this public release does not have.
- **Not shown:** that a difference made higher up the text "moves the next ground" as a general fact; the result bears on coreference only, in these 24 corpora, with a reading of the theory that is mine.
