# RESULT — level estimation with the corrected recovery check (PREREG-LEVELS-3.md)

Harness `hypercube/levels3.mjs` (commit a96e6ab), one run. 23 systems.

## Read rule outcome
- **Read: 7. Unresolved: 16. Null-failed: 0.** E-null held in every system (min share 0.975).
- Unresolved means the system's own recovery fell below 0.90 at some level up to K̂+1; their K̂ values are not read.

## Predictions
- **Hebrew accents: not testable.** Recovery was 1.00 at K=1..4 but 0.00 at K=5 and 0.01 at K=6 (16 labels, several rare). Whatever K̂ is, the data cannot resolve K̂+1 levels, so no estimate is reported.
- **Punctuation K=2 in ≥12 of 22: not testable.** Only 7 systems are readable (bar 12), so the prediction is neither supported nor unsupported. Among the 7 readable: K=2 in 4 (bel, eng, kor, wol), K=3 in 2 (lit, slk), K=1 in 1 (ind). Two of the seven (bel, ind) are marked unstable (the two directions disagreed; the lower is reported); the others agree on K or only differ by one in direction (lit, slk: [2,3] bootstrap interval).

## What this does and does not say
- The method now behaves as an instrument: it finds nothing in noise and recovers true levels where the data have the power. It cannot count levels beyond 2–3 in most of these systems because the label sets are small (2–4 labels for punctuation) or lopsided (Hebrew).
- It does not say how many levels any of these systems has beyond what the 7 readable systems show, and it says nothing about whether the whole stack has six layers.
- Per-language values are in `RESULT-LEVELS-3.json`.
