# Results (DEV reused many times, stories SEEN; nothing here is held-out)

## 1. A name taken for a pronoun: KEPT (amendment 1b)
Stage: the tagger. "Heinz was the husband" is now PROPN, has no pronoun link, and "his friends", "he had", "He told" reach Heinz.
UD dev, 700 sentences a language, learned on one half and scored on the other (links right, LAS): en 80.32 -> 80.55, es 85.06 -> 85.21, fr 88.06 -> 88.49, cs 72.87 -> 75.16, lt 62.88 -> 64.61, ru 77.29 -> 78.17, tr 61.13 -> 61.23, de 76.52 -> 76.78. Sham (dictionary dealt among words): 61.04 to 85.13, no gain but es (+0.07, z 2.0).
DEV, 16 sets: sorts right 123,268 -> 123,815 of 134,432 (z 4.6; sham -983, z -5.1). LINKS 4,222 -> 4,233 of 7,149 (59.1 -> 59.2, z 0.7): no real change. WHO 920 -> 989 of 3,375 (z 1.6, nearly all English). No language falls (lowest Czech z -1.1). ca, hu, ko have no table and do not move.
A MISS inside it: words wrongly called PRON do not fall, 437 -> 453 (z 1.0; English +17, French +7); words that are pronouns and were missed fall 475 -> 417 (z -2.4). The fault named (a name called a pronoun) is counted on its own below.
First form (five witnesses, not seven): 437 -> 472; replaced.
Names called pronouns on DEV: 18 -> 16 (sham 24): the fault of the story is rare in these sets, so DEV can only say the mend does no harm there.

## 2A. The least sure word tried in its second sort: A MISS FOR PRONOUNS, left out of the reader
A real gain for the parse: UD dev, each language scored by a line learned on the other seven, links right +382 (z 6.6; sham -15, z -0.9), no language down (Spanish -4, z -0.1). First form 2A' +254 (z 4.9). It reads "that" rightly in story A (not in story B), and "his wife" then goes through "He" to Heinz.
DEV against section 1: LINKS 4,233 -> 4,206 (z -1.9), WHO 989 -> 981; 2A' 4,233 -> 4,224 (z -0.9), 989 -> 997. The rule asked z > -1 on LINKS. MISSED.
Why, looked at after: no one kind of word falls; ties made later in a chain change, about as many won as lost, and some words newly seen as pointing are then tied where nobody is marked. word-links' weights were learned over the old parses (its table says so), and TARGETS.md had found the same: every sort made right by hand also lowered it (59.1 to 58.3). So this measure, with weights that never saw the better parse, cannot say whether the better parse is worse for pronouns. To settle it the link weights must be learned again over the new parses (training-wheels/ants17.mjs, open sets only) and scored on texts not used here. Not done.
The code, its builder and its line are kept on the local branch claude/pronouns-zola-second-sort. They should not be merged for pronouns; the parse gain is for whoever owns the parser to weigh, at twice the parsing time.

## 2B. Told relations ("Heinz was the husband of the woman" ... "his wife"): NOT SHOWN, not wired
DEV human trees: 209 told relations; a dictionary tie between the told noun and the later thing had speaks 63 times, mostly loose ties (head~heel, kind~father), never husband~wife. Where the told one is marked, the possessive is theirs 8 of 27 times when tied, 113 of 656 when not (z 1.65, bar 2). So DEV gives no weight to learn, and setting one by hand is not allowed. It needs open texts with kin told and then owned.

## 3. Carried through to someone: SHARES GIVEN, the shares' own first choice MISSED the bar
Every link now carries `someone` (each noun or name it comes down to, with its belief), `nobody`, and `named`. WHO on DEV: tie followed back 989, shares 1,072 of 3,375 (29.3 against 31.8, z 1.5, bar 2, nearly all English). So `named` is the tie followed back, and the shares stand beside it.

## 4. Everyone the text names can be asked about: KEPT
`someones`: each noun or name, its places, how often doer or done to, how much pointing lands on it. Whole reads, the first two texts of each of 16 sets (32 texts): of 145 marked beings that have a noun or name and are pointed at, the cast holds 51, `someones` 115. Presence is cheap (4,270 are listed against 846 in the casts), so the second bar matters: `pointed` tells those beings from the other nouns better than counting namings, .73 against .63 (24 texts, z 3.3). 30 of 145 are still absent.
One lemma is one being: two girls in one text are one, and a being called by two nouns (Heinz, husband) is two. No line is drawn between persons and things.
