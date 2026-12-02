# A prediction the theory makes about coreference, which could fail (2026-12-02, written before any count)

Owner, 2026-12-02: "Write prediction". `RESULT-COREFUD.md` showed that recurrence of the operators in coreference is true by construction and so tests nothing. This asks something that could come out against the theory, taken from `THE-THREE-MATHEMATICS.md` section III: **grain is the order of difference**. Ground is the reference; Figure is a difference from its own ground; Pattern is *the difference that the figure made to the NEXT ground*. The prediction is about what a redescription does to the next mention.

## The prediction (my reading of the theory; the owner has not confirmed it)
In a referent's chain of mentions, a **redescription** (a mention whose head lemma differs from the previous mention's) is a Figure: a difference from the reference in force. The theory says a difference that moves the reference makes a new ground, and that **the higher the layer at which the difference is made, the more it moves the ground**: a redescription made across sentences (the discourse layer) should become the reference for what follows; a redescription made inside one sentence (an apposition, a local aside) is a local figure and should move the ground less.
So, for a redescription followed by another mention (the next mention in the cluster, with a head lemma):
- **P1:** the next mention **keeps the new description** (persists) more often than it **returns to the old one** (reverts).
- **P2 (the discriminating one):** the share that persist is **higher after a discourse-layer redescription than after a sentence-layer one**.
**P2 is the test.** P1 follows from priming (people repeat the last-used expression) as well as from the theory, so passing P1 says little. Priming predicts the **opposite** of P2: within a sentence the next mention is nearer, so the new expression is repeated more, not less, at the sentence layer. P2 can therefore fail, and failing it counts against this reading of the theory.

## Definitions
Data: CorefUD 1.3 on disk, dev split, all 24 corpora; clusters of two or more mentions; mentions in document order; a mention's lemma is the lemma of its head token; zero mentions have none and are skipped as the next mention. A **redescription** is a link (m_{j-1}, m_j), both with a lemma, whose lowercased lemmas differ; its **layer** is sentence when the two mentions are in one sentence and discourse otherwise. Its **outcome** needs a following mention m_{j+1} with a lemma: **persist** if lemma(m_{j+1}) = lemma(m_j); **revert** if lemma(m_{j+1}) = lemma(m_{j-1}); anything else is **other** and is left out of the share. **Share(layer) = persist / (persist + revert).**
## Tests (one run, no tuning)
- **Eligible corpora:** those with at least one persist-or-revert event at both layers.
- **P1:** per corpus, Share at each layer above 0.5; supported at a layer if the corpus count of Share > 0.5 reaches the sign-test bar for n eligible corpora at p <= 0.025 (the 5% split over P1 and P2).
- **P2:** per corpus, Share(discourse) > Share(sentence). Supported if (a) the corpus count reaches the same sign-test bar, **and** (b) the pooled difference in Share (discourse minus sentence) exceeds the 97.5th percentile of the difference when the layer labels of the redescriptions are shuffled within each corpus (1,000 shuffles, seeded).
- **Falsified (P2)** if the pooled difference is not above the shuffle's median, or the corpus count of Share(discourse) > Share(sentence) is at or below half of n.
- **Reported:** the events per layer per corpus; the pooled shares; the shares by corpus.

## What each outcome would mean
- P2 supported: a difference made higher up the text moves the next ground more than one made locally, the stated reading of "pattern is the difference the figure makes to the next ground", and not the priming account.
- P2 falsified (including the sentence layer holding more): the reading of the theory used here is not borne out in coreference; priming (nearness) explains the shares. The grain-by-order-of-difference reading is not refuted as a whole, only this application.
- Neither supported nor falsified: reported as such.

## Not claimed
That head lemmas are the right unit of a description; that a mention is an expression of one description (a name and a common noun differ in more than lemma); that the CorefUD corpora are comparable (they are not fully); that a result here bears on any other domain than coreference; that the theory predicts P2 in exactly this form (it is my derivation).
