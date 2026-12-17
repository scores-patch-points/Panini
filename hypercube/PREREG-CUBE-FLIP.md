# Preregistration: the flip

Written 16 Dec 2026, after `RESULT-CUBE-SWAP.json` (with a subordinator on the second clause, the first clause carries more of the sentence: +0.031, 79% of 294 pairs). Nothing below has been computed.

## Question

Does the weight follow the word, or is it an effect of position?

## Design

The same 294 English-EWT clause pairs (A, B), extracted by the code of `cube-swap.py`, lowercased. The connector goes at the front, followed by the clause wearing it, a comma, and the other clause. Every subordinator sentence is compared with the *and* sentence of **identical shape**, so position, order and comma are held fixed and only the word's identity differs.

- **Second clause wears it, moved to the front:** `because b, a` against `and b, a`. A is unworn and now on the right.
- **First clause wears it:** `because a, b` against `and a, b`. A is worn and on the left.

Likewise for *although, when, if*; *but* is printed. Weight on A = dA / (dA + dB), as before (bge-m3).

## Predictions that can fail

Mean over the four subordinators minus *and*, paired, 95% interval over pairs (5,000 draws).

- H1. In `conn b, a`, the difference is **above 0**: weight follows the unworn clause to the right.
- H2. In `conn a, b`, the difference is **below 0**: weight leaves the worn clause even though it is on the left.

A position effect (these words boost whatever is on the left, as in the first run) predicts the opposite of H1 and fails it while passing nothing.

## Verdict

H1 and H2: *it follows the word.* Neither, with both reversed: *it was position.* Anything else: *partial*, and said so.

English only. The same pairs as the run that suggested it, in new sentences.
