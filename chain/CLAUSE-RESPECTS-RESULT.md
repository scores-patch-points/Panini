# CLAUSE-RESPECTS-RESULT (2026-12-21). Marks: CLAUSE-RESPECTS-PREREG.md and its three errata.

DEF is the asker's counted slots, EVA the judge (Penelope `organs/sameness.mjs`). The judge now names the respect that differs: force (possible/actual, asking), frame (inside/outside), many (one/many), or the denial, which is no corner. All sets are English, synthetic, written by a model blind to the code. The first set's key was checked by a second blind labeller (96/96 agree); the keys of the second and third were not.

| mark | FRESH, read once | after later fixes (REUSED) |
|---|---|---|
| R1 force / frame / many named alone | 16/16, 14/16, 15/16 pass | 16, 15, 15 of 16 |
| R2 paraphrase never "not same" | 2/16 FAIL (the asker without the respects does the same) | 2/16 FAIL |
| R3 the asker who counts none unchanged | 95/96 FAIL | 96/96 |
| R4 denial named | 11/16 FAIL | 13/16 |
| R5 a respect not counted is no difference | 2/96 pass | 2/96 |
| N1 denial by a negative word in a role | 17/24 FAIL | 24/24 |
| N2 controls called denied | 1/16 pass | 1/16 |
| M1 denial in any construction | 19/28 FAIL | 19/28 |
| M2 controls called denied | 2/20 FAIL | 2/20 |
| M3 negation-gold, main-clause polarity (REUSED) | 73/80 pass, nothing lost (59 before, 66 with `negators.mjs` alone) | |

Before, on the first set's fresh read, the judge called 8 of 16 questions or modals and 15 of 16 one/many changes "same".

## Found on the way
- The story chain bypassed `negators.mjs`, so "never" and "none" clauses entered the belief log as AFFIRMED. Fixed in the chain. CORRECTED the same day: this said "none of the X" is not repaired in `reader/reading.js`. Probed on six sentences, `rowsOfFor("eng")` there marks "never", "None of the X" and "No one"; it does not mark "no longer", and it marks "not only signed" and "Nobody but X" as plain negatives. The new rules are not wired there.
- `chain/same.mjs` did not run against Penelope 4e47ab5 (nothing handed her JANUS_ALIASES). Fixed.
- "No one" was compared as a being named "one". It is what the denial ranges over; under a denial narrowing runs the other way (no person did, so no nurse did).

## Still wrong
- Denials carried by a word's meaning: "refused to", "failed to", "without paying", "unlocked", "has yet to" (5 of the 9 M1 misses). No giver for them is wired.
- "by no means", "never once" fronted, "not a single" (named with many as well), and "nothing inside the X" where the parse hangs the detail differently on each side.
- "None other than X did it" is called a denial of X; "none of the adults" denies "the children", through a slang dictionary sense, for an asker who takes any dictionary meaning.
- A detail on one side only counts as a difference even when only the parse moved it (both R2 misses are a detail read on one side only).
- "It is" supporting "it may be" is not built.
