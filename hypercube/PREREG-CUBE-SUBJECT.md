# Preregistration: is it a cube once the subject is held fixed?

Written 16 Dec 2026, after `RESULT-CUBE-MAP.json` and before anything below has been computed. Seen: that only two diagonally opposite corners were occupied, and that marker coordinates on possible/actual and one/many correlate +0.83.

## Three readings, and what tells them apart

1. Possible and many are one axis.
2. They are two, and *whether the clause has a subject* sits on top of both: a clause with no subject reads as possible and as many for free.
3. One/many is a grain and belongs on the big cube.

Reading 2 predicts that the correlation falls when only clauses with a subject are compared. Readings 1 and 3 predict that it stays. This run does not tell 1 and 3 apart.

## Design

`cube-map.py` unchanged, except that **every clause used, for fitting a signature, for testing one and for placing a marker, must have an overt `nsubj` or `csubj` on its predicate.** Same languages, same files (test files REUSED from the map run), same lines and minimums. Languages that drop their subjects contribute only the clauses where one is written.

## The comparison

Over the single-valued markers (no bundles) with all three coordinates in **both** runs, the correlation between the possible/actual and one/many coordinates, with subject held fixed and in the original map, on the same markers. The difference is bootstrapped over markers, 2,000 draws.

## Predictions that can fail, and the verdict

- H1. All three axes still find their own contrasts in unseen languages above the random-direction maximum. **If an axis fails this, nothing below is read for it.**
- H2. The correlation is lower with the subject held fixed, and the 95% interval of the drop lies wholly above zero.
- H3. More than two corners are occupied.

**Verdict.** H2 holds and the remaining correlation's interval includes zero: *a cube, the subject was faking it.* H2 holds and the remaining correlation is still above zero: *partly the subject, and still not independent.* H2 fails: *the diagonal survives; reading 1 or 3.*
