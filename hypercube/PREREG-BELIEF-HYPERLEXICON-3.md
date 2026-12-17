# Preregistration: accuse only about something both sentences say

Written 16 Dec 2026, after `RESULT-BELIEF-HYPERLEXICON-2.json` and before the comparison below has been run on anything. Three numbers from that run are the target: planted *who* named 81%, planted changes called *same* 0%, same-meaning verses called *differs* 34%.

## Comparison F

E from the previous preregistration, with the accusations tied to shared material. *Differs* only on:

- **not**: a verb lemma present in both sentences carries a different number of negators; or the two sentences are the same tokens except for inserted negators.
- **modal**: a verb lemma present in both carries modals on both sides and they differ; or the two sentences are the same tokens except for one modal replaced by another.
- **number**: as before.
- **who**: under one verb lemma present in both, one noun is agent in the first and object in the second or the reverse (pronouns do not count, and a hyperlexicon match for the word in its original role dismisses it); or the two sentences are the same tokens with exactly two nouns exchanged, the two not being conjuncts of each other.

*Same* as in E, and additionally never *same* when negator counts, modals or numbers differ at all. Everything else is *unsure*.

## Material

A, E and F side by side. **Practice:** even surahs and EWT dev. **Test:** odd-surah verses from position 1,201 of the same seeded order (not used by either earlier comparison, up to 600), and for each planted kind the next 150 eligible EWT train sentences after the 300 already used. One run, committed script.

## Predictions that can fail

- H1. F calls same-meaning verses *differs* less than half as often as E.
- H2. F names planted *who* at least 88% of the time.
- H3. F calls no planted change *same* more than 1% of the time, for any kind, and no unrelated pair more than 1%.
- H4. F still names at least 95% of planted *not*, *number* and *modal*.

The *who* rule for exchanged nouns has the same shape as the way *who* is planted. A pass on H2 shows that this shape is caught; it does not show that a swap inside a reworded sentence is.
