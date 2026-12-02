# RESULT — ending-based reader against the learned Greek parser (PREREG-ENDINGS.md + Amendment 1)

Harness `hypercube/endings.mjs` (commit 5a56827). Dev run once as a check (its scores were not printed), test read once. UD_Ancient_Greek-PROIEL test (CC BY-NC-SA; experiment only), 901 sentences, 2,514 nominals under a verb. Parser: `ud-parser-grc-ancient-greek-combined` (confirmed by the loader). Overlap: 46 test sentences also occur word for word in PROIEL train, 0 in Pedalion train; Perseus train not checkable. E is given the gold head verb; its case-to-role rules are hand-written.

| | learned parser L | ending reader E | majority M |
|---|---|---|---|
| all (n 2514) | .804 | .554 | .412 |
| with L's head also right | .716 | | |
| obl (1035) | .827 | .589 | 1 |
| obj (801) | .844 | .722 | 0 |
| nsubj (596) | .821 | .342 | 0 |
| nsubj:pass (82) | .000 | .024 | 0 |
| Herodotus (1053) | .718 | .522 | .404 |
| New Testament (1461) | .866 | .578 | .417 |

## Predictions
- **H1** L − E = +.249 [+.228, +.271]: supported. This rule set loses to the parser.
- **H2** E − M = +.143 [+.117, +.168]: supported. Endings carry role information.
- **H3** on the parser's errors, E − M = +.018 [−.032, +.075]: **not supported.** The endings do not recover the parser's mistakes better than guessing the commonest class.

## Exploratory (not preregistered)
L and E agree on 52% of words. Where they agree the label is right 92.5% of the time; where they disagree L is right 67.4% (E 15.5%). Agreement between two independent readers marks where the parser is likelier to be right. Not compared against the parser's own scores or against class difficulty, so it is a lead, not a result.

## Notes
- Passive subjects: the parser names none of 82. Cause not traced (the Spanish case was a training annotation lag; do not assume the same here).
- The E rules use no word order beyond the preposition rule, no agreement, no valency. A better rule set would be a new preregistration.
