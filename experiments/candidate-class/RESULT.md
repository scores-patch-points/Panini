# candidate-class RESULT (prereg 1bd2b002…, no erratum)

Both rankers retrained from the same 157 GUM documents, same seed, same held-out split; they differ only in the clue. Kept local (CC BY-NC-SA, withheld), at ~/Downloads/workspace/panini-habits-agency/{control,class} (read the class one with WHO_CANDIDATE_CLASS=1; a mismatched clue set is refused).
Retraining alone matters: the old saved ranker scores 20/85 on the interview, the control retrain 23/85. Only control vs clue is a comparison.

HELD-OUT (20 GUM documents never learned from; read once per arm; per pronoun; CoNLL stand-in not run, no scipy):
- (a) 119 plural they/them/their: control 85 right, clue 88. Made right 5, made wrong 2. One-sided exact p = .23: not significant.
- (b) all 513 third-person pronouns: control 332, clue 332. Made right 9, made wrong 9. Singular ones: 247 -> 244 (4 up, 7 down, p = .27).
- Plural pronouns with a singular name in their gold chain (21): 14 -> 15.
No falsifier fired (1: 88 > 85; 2: no net harm; 3: see below; 4: tests pass). The honest reading: a small positive on plural they that this sample cannot distinguish from chance, and no harm.

DEV, REUSED (the audio session's interview, 85 they): control 23/85, clue 24/85; NES 0/38 in both; the other 47: 23 -> 24.
Group A (12 pronouns that went to fund, day, support x4, information x2, will x2, grievance x2): 8 of 12 stop going to those nouns (now member x4, person x3, none x1); 4 stay (fund, information x2, grievance). **None reaches NES.** They move from group A to group B (they go to "people" instead of NES). The prediction in the prereg ("some re-route; only some land on NES") held, with "some" = zero.

So: the clue does what it says (the ranker no longer sends an acting "they" to a thing) and helps slightly in ordinary text, and it does not fix NES. The NES misses need what groups B and C name: topic salience across turns (NES keeps being the subject, people are only nearby) and anchoring chains of "they" to a name beyond the 8-sentence reach.
