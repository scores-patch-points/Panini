# One, two, both, many: results (2026-12-28)
Rules were written before each score (PREREG.md, PREREG-2.md). Words come from the pinned Wiktionary of 2026-12-27.

| test | outcome | by its rule |
|---|---|---|
| A after both, many | a single word defined "both" in 88 languages, "all three" in 6, "all four" in 3 | PASS |
| B both follows the same noun more than two does | positive in 9 of 16, above the shuffle in 2 | FAIL |
| C two stays two through a text | 6 of 6 languages with a dual (Czech by a hair) | PASS |
| B again, on people's who-is-who labels | positive in 7 of 8, above the shuffle in 6 of 8 (not English, not Russian) | PASS |
| both takes separate beings as one | a split antecedent for 85 of 260 both, 54 of 2042 two | PASS |

Limits: the dictionary is the English one, and English has "both", so A may be helped by its wording. Georgian and Yoruba go on to "all four".
The retest's data had been used before for other questions, and it followed B's failure. An item in no labelled mention counts as not known; two is unlabelled more often than both.
Most split antecedents come from Spanish and Norwegian. C shows that two persists, not that it is the same two. No treebank here marks three or few.
Order to run: scan.mjs, two.mjs, two2.mjs, then a.mjs, bc.py, coref.py (env WIKTIONARY_PACK, TREEBANK_LIST).
