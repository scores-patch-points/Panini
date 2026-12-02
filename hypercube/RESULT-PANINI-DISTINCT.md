# Result: the double-counting audit (2026-12-02, one run, PREREG-PANINI-DISTINCT.md; canonical-observable table frozen at sha256 b1e4fe95…, harness b2eb0d1 and the next commit)

38 treebanks, TEST split (dev when none), all 51 rows of the three frozen tables, each occurrence counted once per layer as before and now compared across layers within an operator. Raw: `RESULT-PANINI-DISTINCT.json`.

## Result: layers per operator, as counted before and after correcting for shared occurrences
| operator | before | strict (a layer needs a witness no other layer has) | credit-low | credit-high | share of witnesses shared |
|---|---|---|---|---|---|
| NUL | 6 | 6 | 6 | 6 | 2.3% |
| SIG | 6 | 5 | 5 | 6 | 0.3% |
| INS | 5 | 5 | 5 | 5 | 0.0% |
| SEG | 6 | 6 | 6 | 6 | 0.0% |
| CON | 6 | 6 | 6 | 6 | 1.9% |
| SYN | 5 | **4** | 4 | 5 | **15.5%** |
| DEF | 5 | **1** | 2 | 4 | **8.7%** |
| EVA | 6 | 6 | 6 | 6 | 3.1% |
| REC | 5 | 5 | 5 | 5 | 0.0% |

## Reading it
- **The prediction held.** Only CON, DEF, EVA, NUL, SIG and SYN could change and SEG, INS and REC cannot; the changes are in SIG, SYN and, above all, **DEF**.
- **DEF does not recur at five layers.** Its word, phrase, clause and sentence rows are the same witnesses (a nominal predicate with a copula; an apposition): counted once, DEF has a witness of its own at the morpheme layer only (class and definiteness on a form) and, credited to one layer each, between two and four layers depending on which layer is credited. The five-layer figure in `RESULT-PANINI-FIRST.md` and `RESULT-PANINI-GAPS.md` should not be used.
- **SYN loses one layer under strict counting:** all 19,417 phrase-layer witnesses (compound and flat relations) are also word-layer witnesses; the word layer keeps 3,197 of its own (the `fixed` relation). **SIG loses one:** all 1,367 sentence-layer witnesses (the root's mood) are also clause-layer witnesses. **DEF:** word 10,532, phrase 3,657, clause 6,875 and sentence 1,772 witnesses, **none exclusive**; only the morpheme layer's 110,390 are.
- **The rest stand:** NUL, CON, EVA, SEG, INS and REC reach the layers they were reported at, because their rows count different things; the shared share is under 3.5% for each.
- **The largest corrected finding is about what the cube says it should show:** under the corrected count the operators reach 1 to 6 layers (DEF the weakest, 1 to 4), not the 3 to 6 reported before.

## What the audit does not catch
It finds only rows that name the **same** canonical observable. Two different observables that happen to fire on the same tokens (a word with an ending and a word whose form differs from its lemma) are kept apart on purpose, because they are different claims; the audit therefore does not prove the other counts are independent, only that none of them is the identical occurrence counted twice. Whether a layer is evidenced by an occurrence that another layer also evidences is a theory question (layers as views of one thing) the audit does not settle.
