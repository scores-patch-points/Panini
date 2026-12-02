# Result: rung 3, relations from predictability (2026-12-02, one registered run on the TEST split; PREREG-EMERGENCE.md amendments 3 and 3b at 5064e61 and 0ce95fe)

38 treebanks, tables from the train file, scored on the test file (dev when none). Sentences with a multi-word token are left out (3,670 of 35,092 test sentences). Raw: `RESULT-EMERGENCE-R3.json`. A one-language smoke run on Lithuanian read its test split before the registered run (method 0.091 against 0.474 for the baseline), and is disclosed here; it changed nothing.

| | result |
|---|---|
| method beats the adjacent-word baseline | **0 of 38** languages; median undirected attachment 0.247 for the method against 0.461 for the baseline; best language (Thai) 0.391 against 0.560 |
| control (the same method trained on word-shuffled sentences) beats the baseline | 0 of 38; median 0.210 |
| **verdict** | **killed**: clean in 0 of 38 (bar 27) |

## Reading it
- **Predictability alone does not find the links.** Linking each word to the nearby word with the highest windowed pointwise mutual information recovers far fewer true head-or-dependent pairs than just taking the previous word, in every one of the 38 languages. That is the known weakness of this measure: it favours rare, topic-bound pairs ("ladder" with "borrowed") over the frequent, structural pairs that adjacent words usually are. The result says nothing against the existence of structure; it says this signature does not find it.
- **There is some order information in it.** The method is above its own word-shuffled control in most languages (the shuffled one keeps topic co-occurrence and loses order), so the signature is not pure topic; it is simply much weaker than adjacency.
- **What follows for rung 4.** CON (dependence between units) was to use this same PMI signature; it is not supported at the word layer, so a claim "CON recurs across layers by this signature" cannot be made. SEG's signature (rung 1) is supported; SYN (chunk gain) is untested. Q5 of the shared log (`opencode.deepseek-v4-pro`) suggested adding SIG as a conditional-entropy change after a marker; with CON not supported, rung 4 should be re-planned before it is built.

## Not claimed
That no distributional method finds relations (a method that uses direction, distance penalties or a learned weighting is a different design and would be a new preregistration); that the 38 languages stand for others.
