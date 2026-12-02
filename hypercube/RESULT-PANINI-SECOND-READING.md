# Result: a second reading of six gap cells (2026-12-02, one run, PREREG-PANINI-SECOND-READING.md; rows frozen at sha256 d1c46686…, harness c5f2b32)

38 treebanks, TEST split (dev when none). Raw: `RESULT-PANINI-SECOND-READING.json`. The second reading is the other agent's (`opencode.deepseek-v4-pro`, Q2, group (b)), the first mine; both are language models reading Pāṇini from memory.

| cell | first reading | second reading | in both | second ⊂ first | first ⊂ second |
|---|---|---|---|---|---|
| word REC (a repeated word / nested compound) | 711 | 281 | 10 | 3.6% | 1.4% |
| phrase NUL (carried-forward element / bare relation) | 46,128 | 839 | 0 | 0% | 0% |
| phrase INS (a self-correction or aside / a phrase interrupted) | 1,785 | 1,188 | 2 | 0.2% | 0.1% |
| sentence NUL (gapping / a verbless sentence) | 9,712 | 406 | 0 | 0% | 0% |
| sentence INS (an inserted sentence / any inserted element) | 5,222 | 917 | 917 | **100%** | 17.6% |
| sentence SIG (the quotative and particles / the mood of the root) | 1,367 | 3,229 | 0 | 0% | 0% |

## Reading it
- **H1 supported: all six cells are populated under the second reading too.** So none of the six gap fillings depended on one reader's observable: a different reading of the same cell, with a different observable, also finds witnesses in all 38 treebanks' combined test data.
- **The two readings are almost disjoint in five of the six cells** (overlap under 4%): they are different evidence for the same position, not the same evidence twice. The cell is robust to who reads Pāṇini; what fills it is not.
- **Sentence INS is the exception:** the second reading's witnesses are all inside the first's (917 of 917), a narrower version of the same observable (a parataxis in the middle of the sentence).
- **The prediction H3 held:** all 839 phrase-NUL witnesses of the second reading are `orphan` tokens that the clause-layer NUL row also counts, so this phrase cell cannot add an independent layer to NUL (the double-counting audit's rule). The sentence NUL cell uses conj tokens that have an orphan child, a different token of the same elision, and is reported as a count only.
- **Size differences are not evidence of a better reading:** the second reading's observables are narrower (orphan, gapping, reparandum), so their counts are smaller than the first's broad proxies (any caseless modifier, any verbless sentence).

## Not claimed
That agreement is evidence about Pāṇini (two models reading from memory); that either row set is right; that the cells being populated by both says anything about the operator. The result is about the **robustness of the typing to the reader**, which the earlier single-reader results could not show.
