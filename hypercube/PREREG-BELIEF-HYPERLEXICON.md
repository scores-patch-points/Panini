# Preregistration: does the hyperlexicon stop EOT calling a paraphrase "different"?

Written 16 Dec 2026. What had been seen: `RESULT-BELIEF-PARAPHRASE.json` (the claim comparison said *differs* on 93 to 96% of verses that were the same), and the local hyperlexicon's answers on 13 word pairs typed in chat. The comparison below has not been run on anything.

## Three comparisons of the same two readings

- **A, as built before.** *Differs* if negation, numbers, modals or the set of role:lemma pairs are not identical. Otherwise *same*.
- **B, conflicts only, no hyperlexicon.** Three answers. *Differs*, with a name, only on a positive conflict: negation on one side only; numbers on both sides and unequal; modals on both sides and unequal; a word that is agent in one and object in the other. *Same* if there is no conflict and every role-bearing word on each side has a match on the other. Otherwise *unsure*. A match is the same lemma.
- **C, conflicts only, with the hyperlexicon.** As B, and two lemmas also match if HyperlexiconBin@2 gives them one entry, a `syn` relation in either direction, or a shared `syn` target. No other relation counts.

B is there so that whatever the new rule does by itself is not credited to the hyperlexicon.

## Material

Both sentences of each pair are given; nothing is retrieved. Readings are Panini's parser and kāraka labels on raw text.

- **Same meaning:** 600 verses, Pickthall against Yusuf Ali, 8 to 40 words in both. Practice: even-numbered surahs. Test: odd-numbered surahs. **These verses were read by the paraphrase experiment and are REUSED**, though this pair of translators was not compared there.
- **One thing changed:** up to 150 each of *not*, *who*, *number*, *modal*, planted as in `PREREG-BELIEF-INDEX.md`, original against altered. Practice: UD English-EWT dev. Test: UD English-EWT **train**, which no belief-index run has read.
- **Unrelated:** 300 pairs of different verses, as a floor for *same*.

Seed 0. The test run is made once, by a committed script. 600, 150 and 300 are typed gaps.

## Predictions that can fail

- H1. On same-meaning verses A says *differs* at least 90% of the time and C less than half as often.
- H2. On same-meaning verses C says *differs* less often than B: the hyperlexicon itself does some of the work.
- H3. On planted changes C still says *differs* with the right name for at least three quarters of *not* and of *number*.
- H4. C calls no more than 2% of unrelated pairs *same*, and no more than 5% of any planted kind *same*.
