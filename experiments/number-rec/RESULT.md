# number-rec RESULT (prereg ee5afce0…, erratum 1 before scoring)

HELD-OUT (20 GUM training documents the habits never learned; read once; per-pronoun measure, CoNLL stand-in not run: no scipy here):
- 119 plural they/them/their with a gold being. Baseline 85 right, arm 85. Made right 0, made wrong 0.
- T (gold chain has a name marked singular): 21 pronouns, baseline 16 right, arm 16. (The prereg counted 23 by a looser count; the script's own count is 21.)
- Others: 98, baseline 69, arm 69. Concessions: none. False RECs: none.
- **Falsifier 1 fired: T arm right <= baseline right. NEGATIVE: no lift on held-out.** No harm (falsifier 2 not fired), no false REC (3), negative-control tests pass (4), truncation test passes (5).
Why: the held-out cases are written text where the parser's singular on a name is mostly already outweighed; no name there is the kind of case the interview is (an institution called "they" many times). The mechanism has nothing to act on.

DEV, REUSED (the one interview, 85 they, gold by the audio session, unchecked by the owner): 20/85 -> 29/85; NES 0/38 -> 8/38; the other 47: 20 -> 21. Conceded: NES (def s44, rec s45). Opened, never conceded: Commission, J.D. This is the case it was built from, so it cannot support the claim.

Ceiling on the interview from number alone: about 8/38. The rest (about 30) is reach, other nouns winning, and chains of "they" that reach no name.
Not tested: a second spoken text where an institution is "they". That is what is needed to claim a lift.
