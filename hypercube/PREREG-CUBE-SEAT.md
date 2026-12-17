# Preregistration: what is in the empty seat?

Written 16 Dec 2026, after `RESULT-CUBE-DOGS.json` (which favours one/many being grain) and before any residual has been computed.

## Question

If possible/actual and inside/outside stay on the middle cube and one/many leaves it, is there a third axis, and what is it?

## Method

- Clause profiles as in `PREREG-CUBE-EOT.md`, one per clause predicate, up to 4,000 per language from the **train** files of the 45 languages. Features describing Number, Person or PronType are dropped. Kept: features present in at least 1% of clauses in at least 5 languages (typed gaps).
- Per language: the number of features a clause has is regressed out (a clause with more in it is not an axis), features are standardised, and the correlation matrix is taken. The possible/actual and inside/outside signatures of `PREREG-CUBE-MAP.md` are projected out of it.
- Languages are split in two by the parity of their position in alphabetical order. In each half the per-language matrices are averaged and the top three eigenvectors taken. **Neither half sees the other.**
- The candidate axis is the top eigenvector of the average over all languages. Its sign is set so that having a direct object is positive.

## The guess, on the record

The third axis is **acting against being**: *she closed the door* against *the door is closed*.

## Predictions that can fail

- H1. **There is a third thing.** The top eigenvector of one half has |cosine| with one of the top three of the other half above the largest such value over 200 runs in which the second half's feature labels are shuffled, in both directions.
- H2. **It is the guessed thing.** Voice is never a feature. On the **test** files, the candidate axis scores verbs marked `Voice=Act` above verbs marked `Voice=Pass` (the acting side higher): the 95% interval, bootstrapped over languages, of the mean per-language AUC lies wholly above 0.5, over languages with at least 30 of each, **and** at least 70% of those languages agree.

## Verdict

- H1 and H2: a third axis, and it is acting/being, to be retested.
- H1 only: **there is something in the seat and it is not what was guessed.** Its loadings are reported as a description.
- H1 fails: nothing that 45 languages agree on. On this evidence it is a square.

Loadings are printed whatever happens. A name given to them after the run is a description and not a result.
