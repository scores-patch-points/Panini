# second-texts: number-rec and the candidate-class clue, read once on two blind-labelled spoken texts

Branch `feat/second-texts`, off `feat/candidate-class` 8deac29 (which contains `feat/number-rec`). Written before any run on these texts. Not a yes to push or merge.

## Texts (the first true second spoken texts), labelled blind by a frontier model, opened by neither session
- FN: Economist interview with Harari on AI; 597 sentences, 203 "they" (key: 99 AIs, 44 generic people, 20 groups, 18 institutions).
- QV: Hannah-Jones podcast; 715 sentences, 131 "they" (97 groups of people, 18 generic, 12 institutions).
Neither has an institution as "they" many times, so neither is the NES case. They are used ONCE by the other session for its own number change (notional-number); they are clean for everything below. No speaker labels (one placeholder speaker), so nothing speaker-scoped is run.
Copied to ~/Downloads/workspace/panini-they-dev/second/{FN,QV}/ before the run (the scratch folder may be cleaned). Key = parse.json `they`: entity, `also` alternatives; entities and mentions (head words) give the names.

## Arms (same texts, same sentences; per "they" token, right = the held chain reaches a mention whose head is one of the key entity's mention heads, or the `also` entity's; the other session's scorer is used if given, else this definition, fixed here)
- C0 CONTROL: the retrained ranker without the clue (~/Downloads/workspace/panini-habits-agency/control).
- C1 CLUE: the retrained ranker with the candidate-class clue (.../class, WHO_CANDIDATE_CLASS=1).
- N1 NUMBER-REC: C0 plus number-rec (scripts/number-rec.mjs: a name's singular conceded only where the talk keeps saying "they", twice, different sentences).
Paired, per token, exact McNemar, per text and pooled. Both texts are read ONCE per arm.

## Falsifiers (negative if any fires)
1. N1: pooled right(N1) <= right(C0); or more tokens made wrong than right with exact one-sided p < .05 (harm).
2. C1: pooled right(C1) <= right(C0); or harm as above.
3. Any concession by number-rec on a name that the key makes a person or a single thing (a false REC), reported with the name.
## Predictions
N1: no change on either text (neither has an institution as "they" many times; the held-out GUM result was also neutral); a concession would only fire where a name is taken as "they" twice. C1: a small positive or none, as on GUM (85 -> 88 of 119, p .23); no harm.
## Not claimed
No claim for an institution as "they": neither text is the NES case. The other session's notional-number arm is theirs; it is not run or compared here except by reading their numbers.

## ERRATUM 1 (before any run on FN or QV): the scorer and the head rule are fixed here
Scorer: the other session's standalone `score_they.py` (copied unchanged to experiments/second-texts/score_they.py, source: their study folder; read in full before use: no side effects, matches an answer's head to a key mention by exact (sentence, character offset), RIGHT iff the entity is the key's or one of its stated alternatives, STRICT iff the primary only; every target counts, a they my reading never admitted is wrong). Answers are in the key's they-order, positions taken from gold.json.
Head rule, the same for every arm: the nearest written NOUN or PROPN mention along the chain the pointer holds for that they (the mention itself if it is one), at most 80 steps; none = null (wrong). This is `headOf` of the reading harness used on the interview (panini-who.mjs).
Plumbing is validated on the INTERVIEW (dev, reused) before FN/QV are touched: the other session scored my control ranker there as 26/85 (NES 1/35) against its blind key; the runner must reproduce that, else it is fixed first.
