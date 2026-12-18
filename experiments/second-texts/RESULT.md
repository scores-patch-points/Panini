# second-texts RESULT (prereg e522312a…, erratum 1 before any run on FN or QV; plumbing validated first: the interview control reproduced 26/85)

Split: HELD-OUT for these arms (two blind-labelled spoken texts, neither opened by me, read once per arm; the other session read them once for its own number fix, not for mine). The key is a frontier model's labelling, not checked by the owner. Scorer: score_they.py (the other session's, read in full before use). Head rule fixed in the prereg. Answers and per-token results kept in ~/Downloads/workspace/panini-they-dev/second/results/.

Right per token (lenient), of 203 (FN) and 131 (QV):
| arm | FN | QV | pooled (334) |
|---|---|---|---|
| C0 control ranker | 77 | 62 | 139 |
| N1 control + number-rec | **105** | 60 | **165** |
| C1 candidate-class clue | 79 | 64 | 143 |

Paired against C0 (made right / made wrong, exact two-sided p):
- N1: FN 28 / 0 (p < .001); QV 0 / 2 (p = .50); pooled 28 / 2 (p < .001).
- C1: FN 4 / 2 (p = .69); QV 3 / 1 (p = .63); pooled 7 / 3 (p = .34): not distinguishable from chance.

Falsifiers: 1 (N1 pooled <= C0, or net harm at p < .05) did not fire. 2 (C1 pooled <= C0 or harm) did not fire; its gain is not significant. 3 (a false REC on a name the key makes a person or single thing): not as worded, but ONE CONCESSION IS A MISTAKE: QV "Yeah" (the parser tags an interjection as a singular proper noun; it is no referent in the key) was conceded, and QV lost 2 tokens (0 up, 2 down). The FN concessions: "AIs" and "AIS" (the key's plural group "AIs / AI models"; the parser tags the plural as a singular name), "US" (key: "the US and China / their governments", an institution), "Anthropic" (key: institution). So number-rec earned them from the talk, by itself.

Against the other session's hard rule on the SAME texts and the SAME control (their notional-number change, from their message: FN 77 -> 97, QV 62 -> 60): the earned version does at least as well on both (FN 105 vs 97; QV 60 vs 60). The two arms are different interventions on a shared control; only the pooled difference between each and the control is paired here, not N1 against the hard rule; no claim of a difference between them.

What this does and does not show. FN's gain (+28, no losses) comes mostly from the parser tagging the plural "AIs" as a singular name: number-rec concedes it after the talk keeps saying "they" of it, with no list of group nouns or person names. That is the mechanism working as designed, on text it was not built from. It is NOT the NES case (neither text has an institution as "they" many times), and one false concession on an interjection cost two tokens on QV. Neither text changes the finding that the clue (C1) is small. Not claimed: any result for an institution as "they"; any difference between number-rec and the hard rule.
