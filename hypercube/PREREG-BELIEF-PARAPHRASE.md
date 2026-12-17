# Preregistration: can the lookup find the same verse in another translator's words?

Written 16 Dec 2026, before the index or the embedder has been run on any of this text. What had been seen: that the three files line up (6,236 verses each) and one verse printed from each. Follows `PREREG-BELIEF-INDEX.md`, which did not test paraphrase.

## Material

Three independent English translations of the Quran from tanzil.net (Sahih International, Pickthall, Yusuf Ali), verse-aligned, handed to the script as a folder. The text is not committed here. **Practice** = verses of even-numbered surahs. **Held-out** = verses of odd-numbered surahs, read once by a committed script. Verses of 8 to 40 words in all three.

## Design

Index 1,500 Sahih verses (seed 0). Ask with the Pickthall wording and, separately, the Yusuf Ali wording of 300 indexed verses each. 300 Pickthall verses whose verse is not in the index are the false-find set; 100 more draw each tier's line, as before. Verses whose Sahih text is identical count as the same verse. 1,500, 300 and 100 are typed gaps.

## Measures

For each of the three lookups on its own (claim, by parsed lemmas; spelling, by character trigrams; `nomic-embed-text`): the share of queries with the right verse ranked first, and in the top five. For the cascade as registered before: the share answered with the right verse, which tier answered, and the false-find rate. For right answers from the claim tier: the share on which it says *differs* although the verse is the same, which is its false-alarm rate on paraphrase.

## Predictions that can fail

- H1. The embedder ranks the right verse first more often than the claim lookup does, with both translators.
- H2. When the claim tier finds the right verse, it says *differs* more than half the time.
- H3. The cascade's line on the claim tier sends most paraphrases past it, to spelling or the embedder.
