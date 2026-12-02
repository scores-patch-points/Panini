# How many levels of break does a text or a tradition show? An estimate, with a null (2026-12-02, written and frozen before any count)

Owner, 2026-12-02: "lets not assume how many layers there are", then "Write the estimation". The earlier tests used a working list of six layers (morpheme to discourse). That number was declared, not found. This asks the question in the one place where we now hold an **independent hierarchy of breaks** and the syntax to measure it against: **how many separable levels does the data show?** It does **not** estimate the whole stack (morpheme to discourse) and cannot say there are or are not six: it estimates the number of levels of **break between words and the end of a verse or sentence** in each system we hold. It is a first, partial answer to the owner's question, and a method that other data (prosody, line breaks, cantillation of other traditions, discourse treebanks) could be given later.

## Systems
- **S1: the Hebrew accents** (`UD_Ancient_Hebrew-PTNK`, as in `PREREG-TEAMIM.md`; the rank table is **not used**: each accent name is a label, and gaps after a conjunctive accent or none form one label "none").
- **S2..: punctuation, one system per eligible language** of `PREREG-PUNCTUATION.md` (22 languages): labels strong, medium, weak, and "unmarked" (the table `punct-ranks.json`).
The measure of a gap is its **crossing count** X, as before (gold dependency arcs between words that span the gap).

## The estimate
Within a system, order the labels by their mean X. The **levels** are the contiguous groups of this ordering that a model can tell apart: for K = 1 to the number of labels, the labels are split into K contiguous groups by dynamic programming so that the sum of squared deviations of X from its group mean is least; the estimate is the **K that minimises the Bayesian information criterion**, BIC(K) = N ln(SSE_K / N) + (K + 1) ln N, N the number of gaps. No threshold is typed in; K is whatever the data support. The estimate is reported with its **bootstrap interval** (200 resamplings of whole sentences, seeded; the 2.5th and 97.5th percentiles of K and the modal K).

## Two checks that must pass before any estimate is read (the procedure's own validity)
- **E-null (it must not invent levels):** with the labels permuted among the gaps of each sentence (200 permutations), the estimate must be K = 1 in at least 95% of permutations in **every** system. If not, the procedure finds levels in noise and the estimates are void.
- **E-recovery (it must find levels that are there):** on synthetic systems with a known number of levels (1 to 5; the mean of X stepping up by one arc per level; per-gap noise taken from the real spread of X in that system; the real label counts and sentence lengths), the procedure must return the true K in at least 90% of 100 syntheses per K, at the real N of **S1** and of a median-sized punctuation system. If not, the estimates are void for the sizes at which it fails.

## What is reported (no hypothesis about "six"; predictions made before the run)
- For S1 and for each S2..: the estimate K, its interval, the number of labels, the group each label falls in, and the mean X of each group.
- **Predictions:** S1: the data will not support all four disjunctive ranks plus the base as five separate levels; K between 3 and 5. Punctuation: K = 2 (marked against unmarked) in most languages, 3 or 4 in a few; none above the number of labels (4).
- Across systems: the distribution of K (median, range), and how many languages have K equal to the number of labels punctuation offers (4).
- **Not tested, not claimed:** that these levels are the layers of the hypercube; that K is the number of layers of the text (a within-sentence estimate is one slice of the stack); that a system where K equals its number of labels has "that many levels" (a mere ordering of labels cannot be told from levels by this procedure: the permutation null shows it does not invent them, it does not show the ordering is hierarchical); that a language not eligible lacks levels.

## What each outcome means
- E-null and E-recovery pass; S1's K is above punctuation's: the ancient tradition shows more distinguishable levels of break than modern writing conventions in these treebanks, as a count with an interval, with no assumption of how many.
- K is the same in S1 and in most languages: break levels are about the structure, not the tradition.
- Either check fails: no estimate is read, and the failing sizes are named.

## Next, not here
Estimating levels **above** the sentence (needs a discourse treebank or CorefUD-based units), and below the word (morpheme boundaries); and a label-free estimate, from the distribution of X alone, with a null from random trees.
