# Preregistration: can it learn which words go together from three translators?

Written 16 Dec 2026, after `RESULT-BELIEF-HYPERLEXICON-3.json` and before any link has been learned from this text.

## Learning

From even-numbered surahs only, verses of 8 to 40 words in all three translations. For each verse and each pair of translators, take the role-bearing lemmas and verbs that appear on one side only; where at most three are left on each side, every cross pair is witnessed once by that verse. A pair of lemmas is **learned** if the number of distinct verses witnessing it exceeds the largest number any pair reaches in 20 runs with the second side's leftovers shuffled across verses (the line comes from the null; 3 and 20 are typed gaps). Pairs HyperlexiconBin@2 gives as antonyms are dropped. Nothing is written into the hyperlexicon; learned pairs go in the result file with their witness verses.

## Comparison

F as frozen in `belief-hyperlexicon-3.mjs`, against G: the same, with a learned pair also counting as a match. A match can clear an accusation or count toward *same* and cannot make an accusation.

## Material

- **Same meaning:** the 600 odd-surah verse pairs of the previous test (REUSED; the comparison between F and G is paired on them). No link is learned from odd surahs.
- **Unrelated:** 300 pairs of different verses.
- **One word changed**, the new trap: 300 odd-surah Pickthall verses against themselves with one noun replaced by a noun from another verse. This is where learned links could do harm.
- **Planted** *not*, *who*, *number*, *modal* as before, EWT train, the next 150 of each after the 450 already used where they exist.

One run, committed script. There is no separate practice split for the comparison; the script is checked for running on even surahs first.

## Measures and predictions that can fail

Share called *same*, *differs*, *unsure*; and the mean share of the first sentence's content words that find a match in the second.

- H1. The line leaves at least 50 learned pairs.
- H2. On same-meaning verses, G matches a larger share of words than F, and the gain is larger than G's gain on unrelated pairs.
- H3. On same-meaning verses, G says *same* more often than F.
- H4. G calls no more than 2% of one-word-changed verses *same*, and no more than 1% of any planted kind or of unrelated pairs.

## Amendment, same day, before the test half was read

Run on the even (learning) surahs, the line as written came out at 23 verses and left 2 pairs: a few very common lemmas co-occur with everything, and they set the maximum of a raw-count null. The learning statistic is changed to one that accounts for how common each lemma is: a pair's score is the log-likelihood ratio (G squared) of its co-occurrence among the leftover sets, counted only for pairs witnessed by at least two verses and occurring more often than independence predicts, and the line is the largest score any pair reaches in the same 20 shuffled runs. Nothing else is changed.
