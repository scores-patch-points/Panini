# candidate-class: the ranker never sees what kind of thing a candidate is

Branch `feat/candidate-class`, stacked on `feat/number-rec` d0f73a0 (it carries the per-pronoun report). Written before any code. Source: group A of the misses read on the audio session's interview: 12 of the 30 NES "they" that are still wrong with NES plural go to a noun that cannot act: fund, day, support (x4), information (x2), will (x2), grievance (x2). Not a yes to push or merge.

## Earliest stage (traced, not guessed)
- admission, janus's offers and the sieves are not the cause: the right noun and the wrong noun are both offered.
- The ranker (scripts/coref-habit.mjs, `clues`) gives a third-person anaphor no clue about the candidate's kind: `cls` is only noun/PRON, and the candidate's lemma is a clue for noun-to-noun joins only. So "they held us all together" cannot tell *fund* from *board*.
- The shipped WordNet prior (reader/priors-shipped/noun-class-en.json) already separates them: fund thing, day time, support/information/will/grievance abstract; board, council, utility, company, committee person. It is crude (first sense) and wrong in places: the lemma *person* (of "people") is filed "thing"; NES, shutoff are unknown. So it is handed to the ranker as a CLUE and the weights are learned from GUM; it is not a filter, and nothing is typed.

## The change
`habit({..., classOf})`: when `classOf` is handed in, `clues` adds for a third-person anaphor with a written candidate: `C <anaphor type> <number> <role> < <class of b>` and `C <number> <class of b>`, where the class of b is the prior's class for a noun, `name` for a proper noun, `pron` for a pronoun, `carried` for an unwritten subject, `unknown` where the prior has none (any language without a prior: a stated gap, never English by default). Learned like every other clue (AdaGrad, 4 passes, fixed seed): the same training documents, the same held-out split (n % 9 == 4).

## Arms (same script, same documents, same seed; both retrained, so retraining is not confounded with the clue)
- CONTROL: the ranker learned without the clue.
- TREATMENT: the ranker learned with it.
Both in a fresh habits directory; the saved ones are not overwritten. Withheld licence (CC BY-NC-SA): stays local.

## Splits
- DEV, REUSED: the audio session's interview (85 they, gold unchecked by the owner), and its group A (12). Exploratory, seen.
- HELD-OUT: the 20 GUM training documents never learned from. Read once per arm. Per pronoun, right = the held chain reaches a mention of its gold being.
  (a) 119 plural they/them/their; (b) every third-person pronoun with a gold being (he, she, it, they ...), the harm check.

## Falsifiers (any one = negative, recorded)
1. Held-out (a): treatment right <= control right.
2. Held-out (b): more pronouns made wrong than made right, exact one-sided p < .05.
3. Dev: none of group A's 12 leaves its wrong noun, or the other 47 get worse.
4. The unit tests fail (below).

## Predictions
Dev: some of the 12 re-route; only some of those land on NES (group B and C remain: 6 go to "people", 12 are unanchored chains). Net NES gain on the interview of a few, not 12. Held-out: a small positive on plural they, since "they" in GUM is mostly a person or group; harm on he/she/it unlikely. If the held-out gain is not significant, that is the finding.

## Tests (first, failing)
- With `classOf`, the clue strings appear for a third-person anaphor and a written noun candidate, and not for first/second person.
- Without `classOf`, the clue set is identical to today's (nothing changes for the saved habits).
- A class is looked up from the prior; a noun the prior lacks is `unknown`; a proper noun is `name`; a language with no prior yields only `unknown`.
- A tiny training set where "they" goes to a group noun and never to an abstract one: the learned weights prefer the group; with the clue off they cannot.
