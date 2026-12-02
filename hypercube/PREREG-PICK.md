# PREREG-PICK — pick the translation without a dictionary: UD, EOT cube positions, and the three mathematics with grain

Asked by the owner, 2026-12-02 ("Yes, preregister it"). Written before any harness or run. The owner's framing, recorded: "i'm not convinced we are using it all right yet, but i think it gives us a way to put all the pieces together." **This tests one use only** (carrying structure across languages with no words in common). A failure here does not test, either way, whether the cube is the right frame for joining the system's pieces.

## Task
UD PUD, the 21 languages with files, gold annotation, passed through `toEot` (Zenodotus cd980f61; kernel/eot-rich.js 9a930b49…, universal-grammar.js 7f7bf636…, cube.js 6cd6d102…). For a source sentence in language A, 100 candidates in language B: its translation and the 99 other sentences nearest to the translation in word count (ties by fixed seed), so length cannot pick it. Every ordered pair (420). Sentence ids: the first 700 of the shared list (**REUSED**: the scorecard scored them); the last 300 stay unread.

## Representations (counts per sentence; nodes and head→dependent edges, built the same way in all)
- **A, UD:** nodes: part of speech and each feature name=value; edges: (head part of speech, relation base, dependent part of speech).
- **B, cube positions:** nodes: the cell (operator·grain) EOT gives the part of speech and each feature; edges: (head cell, dependent cell), no relation names.
- **A+B.**
- **C, mathematics × grain:** B with each cell reduced to (domain of its operator, grain): Existence = arithmetic, Structure = geometry, Interpretation = calculus.
Words, lemmas and written forms enter none of them. Items EOT gives no cell are dropped from B and C and counted.

## Matching (the same for all, nothing trained)
Each column is z-scored within each language over the 700 sentences; similarity is the cosine over the union of columns (a column a language never has is zero). Score: mean reciprocal rank of the true translation (chance with 100 candidates ≈ .052); top-1 reported.

## Predictions (three, each at one-sided p ≤ .05/3)
- **H1, the cube adds:** MRR(A+B) − MRR(A) lies above 0 (interval from 1000 resamples of sentence ids, 98.33%).
- **H2, the three mathematics:** among **all 280 ways** of splitting the nine operators into three unnamed groups of three, the Existence / Structure / Interpretation split gives C an MRR in the top 4 (exact null; no random draws).
- **H3, grain:** C with the true grain of each cell ranks in the top 3 of 201 against 200 shufflings of the grain labels among cells (each grain keeping its number of cells).
Reported without a verdict: B alone against A; the rank of the Differentiate / Relate / Generate (mode) split among the 280; per-language and per-family results; the share of items without a cell.

## Stated limits, before the run
- EOT assigns cells from the UD tags and features, so **B holds no information A lacks**. B can win only if its grouping matches across languages better than UD's own names. H1 is therefore hard, and its failure would say the grouping adds nothing here, not that EOT is useless.
- C merges the three operators of a domain, so it is coarser than B; H2 asks only whether the canonical grouping is better than other groupings of the same coarseness.
- Gold annotation: this is a ceiling for the theory, with no reader error. A read-from-text run is a later amendment.

Harness `hypercube/pick.mjs`, committed before the run. Result `RESULT-PICK.md/.json`. One run.
