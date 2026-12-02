# A second, independent reading of six gap cells (2026-12-02, written and frozen before any count)

Owner, 2026-12-02: "Yes, preregister it". In the shared pharos, `opencode.deepseek-v4-pro` answered Q2 (the gaps) with its own readings of Pāṇini's categories for six cells where I had written rows (`panini-typing-gaps.json`). Two readers of the same apparatus, with different observables for the same cells, is a test that no single reading gives: does the cell stay populated, and are the witnesses the same ones?

## Rows
`hypercube/panini-typing-b.json` (schema `PaniniTypingB@1`), **sha256 d1c46686d3082d60297f5864fbf8e4c489060aa4c9490984dbfc80f491238139**: word REC, phrase NUL, phrase INS, sentence NUL, sentence INS, sentence SIG, each with the other agent's category and my wording of its observable (the observables are the agent's, taken from its answer; where it gave two, both count). Grain Figure throughout, as in the first gap table, for the same reason (the annotation gives no Ground or Pattern witness). Not reviewed by the owner.

## What is counted
Same data as the earlier runs: 38 treebanks, TEST split (dev when none), each witness counted once. The harness also recomputes the **first reading's** witnesses for the same six cells (the rows of `panini-typing-gaps.json`) so the two can be compared token by token.

## Hypotheses (reported; no bar, since nothing about agreement was preregistered before)
- **H1:** each of the six cells has at least one witness under the second reading. **Killed** for any with none.
- **H2 (agreement):** per cell, the share of the second reading's witnesses that are also the first reading's (same treebank, sentence and token), and the share of the first's that are also the second's. A cell where the two readings give a large, mostly disjoint set of witnesses is a cell whose population depends on who reads Pāṇini.
- **H3 (double-counting, predicted before the run):** two of the second reading's rows are subsets of observables already counted elsewhere: phrase NUL and sentence NUL both use the `orphan` relation that clause NUL already counts. They cannot add an independent layer to NUL (`PREREG-PANINI-DISTINCT.md`: a shared occurrence is counted once). The run reports how many of the NUL witnesses at the phrase and sentence layers are also clause-layer orphans (predicted: all of them).

## What the outcome means
- Both readings populate a cell and share few witnesses: the position is robust to the reader, and the two give different evidence for it.
- Both populate and share most: the two readings are one observable under two names.
- The second leaves a cell empty that the first filled: the first's filling depended on its observable, not on Pāṇini.

## Not claimed
That the second reading is better; that agreement of two readers is evidence about Pāṇini (both are language models reading from memory); that the observables are the agent's own wording (I turned its prose into rules).
