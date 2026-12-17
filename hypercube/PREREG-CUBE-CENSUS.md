# Preregistration: go and look for the rest of "possible"

Written 16 Dec 2026, after `RESULT-CUBE-EOT.json` and an exploratory look (training files) at which features future and conditional share: subordination, a subordinator, an attached adverbial clause, fewer proper-noun subjects, fewer obliques. Nothing below has been scored.

## The signature

For each language with a tense (Past/Fut) or mood (Ind-Pres/Cnd) direction from its train file, as defined in `PREREG-CUBE-EOT.md`, the direction is oriented so that *possible* is positive and scaled to unit length. The signature is their mean. **It never includes the language being scored**: for English tests no English direction is used, and for the census each language is scored by the mean of the others.

## Part 1: four guesses, made before looking, each against a twin with the same construction

UD English-EWT and English-GUM, all splits (no English is in the signature). Verb lists are typed (a typed gap).

| guess | predicted more possible | twin |
|---|---|---|
| *want to leave* | xcomp under want, hope, wish, plan, intend | xcomp under start, begin, continue, manage, stop |
| *unless it rains* | advcl introduced by unless | advcl introduced by because |
| *to win the vote* | advcl introduced by to | advcl introduced by after |
| *she said he would go* | ccomp under say, tell, think, with auxiliary would | ccomp under say, tell, think, with no modal auxiliary and Tense=Past on it or its auxiliary |

Statistic: AUC of the signature score, guess against twin. A guess is **found** when the AUC exceeds the largest of 200 AUCs with the two labels shuffled. Under 15 tokens on a side is unreached.

The signature is mostly about clause position, so each is also scored **without structure**: with every `rel=`, `headupos=`, `upos=` and `mark` feature removed from the signature.

## Part 2: a check on cells whose answer the table already has

Values placed on possible that played no part in building the signature (Mood=Sub, Pot, Imp, Irr, Aspect=Prosp) should score higher than values placed on actual that played no part (Aspect=Perf, Prog). Score per value: mean over languages of the AUC of verb tokens carrying it against the same language's other verb tokens, UD test files, at least 30 tokens in a language, at least 3 languages for a value.

## Part 3: the census

The same score for every other value of Mood, VerbForm, Aspect, Voice, Polarity and Evident that reaches 3 languages. Reported as a ranking. **No prediction is made and nothing in it is a finding until it is retested**; it is a list of nominations.

## Predictions that can fail

- H1. At least three of the four guesses are found.
- H2. Without structure, at least two of the four are still found.
- H3. In part 2, the mean of the possible values exceeds the mean of the actual values, and every reached actual value is below the median of the reached possible values.

One run, committed script. Practice: dev files for parts 2 and 3, English dev files for part 1.
