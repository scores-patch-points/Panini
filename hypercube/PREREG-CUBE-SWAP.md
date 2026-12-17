# Preregistration: the connector swap

Written 16 Dec 2026, after `RESULT-CUBE-ONE-AXIS.json` (deletion balance separates alongside from within for phrases and compounds and not for clauses whose joining words had been removed). Nothing below has been computed.

## The guess under test

Below the sentence, "within" is in the meaning of the two units. At the sentence, **it is in the connector**. If so, changing only the word between two clauses changes the balance, and putting them back with a subordinator makes them less balanced than with *and*.

## Material

English-EWT, all three splits. Every pair of verb-headed clauses joined by `conj` with the single word *and*, where each clause has its own `nsubj`, is a contiguous run of 3 to 15 words without punctuation, and the two runs are adjacent apart from *and*. The rest of the sentence is discarded. Up to 600 pairs, fixed seed, one per distinct pair of clauses.

## Conditions

`A and B`, `A but B`, `A so B`, `A because B`, `A although B`, `A when B`, `A if B`, and `A B` with nothing. Same words, same order. Deleting a clause leaves the other clause alone, so **the two deleted texts are identical in every condition and only the connector differs.**

Measure (bge-m3), as before: dA, dB = cosine distance from the joined sentence to B alone and to A alone; balance = min/max; weight on A = dA / (dA + dB).

## Predictions that can fail

Paired within clause pair, 95% interval bootstrapped over pairs (5,000 draws), each required wholly above 0.

- H1. The example as first stated: balance(*and*) - balance(*so*) > 0.
- H2. balance(*and*) - mean balance(*because, although, when, if*) > 0.
- H3. **The control.** Any word swap moves an embedding. The H2 gap must exceed the gap for swapping *and* for another coordinator: [H2 gap] - [balance(*and*) - balance(*but*)] > 0.
- H4. **Demotion.** A subordinator on B puts B inside A, so A carries more of the sentence: mean weight on A over the four subordinators - weight on A under *and* > 0.

## Verdict

H2 and H3: *the guess survives: the connector makes the clause inside.* H2 without H3: *the balance moves, but no more than for any swap; not shown.* H2 fails: *the guess is dead.* An interval wholly below 0 is reported as reversed. *so* is kept out of H2 to H4 because it is arguably a coordinator.

English only, and the sentences with a swapped connector are often odd. Both limit what a pass would mean.
