# Preregistration: the reread loop

Written 16 Dec 2026, after `RESULT-BELIEF-UPSTREAM.json` and before the loop has been run on anything. Seen beforehand: the three best parses of two sentences, and the note at `ud-parser.js::analyseK` recording that reading under the three best parses lowered an earlier meaning check from 79% to 67% on a fresh set. That note is why extra parses here may only withdraw an accusation.

## The loop (arm R; arm I is the frozen comparison, read once)

1. Read once, with I.
2. **If it says differs**, reread both sentences under their second and third parses. The accusation stands only if every pair of readings still makes one. Otherwise: unsure. No other parse can create an accusation or a *same*.
3. **If it says unsure, look closer.** Cut both texts at sentence punctuation, pair each piece of the second with the piece of the first that shares most words, and run I on each pair. On a piece, one further accusation is allowed: the two pieces are the same words except one, and the two words are not a direct hyperlexicon or learned match (*word*). Any piece that differs makes the whole differ, naming the piece.
4. **If it is still unsure, ask the embedder for a second opinion.** It may answer *probably same* when the cosine of the two texts exceeds the largest cosine among 300 calibration pairs of unrelated verses, and negators, numbers and modals agree. It may not answer *same* or *differs*. `nomic-embed-text`.

## Material

Practice: even surahs, EWT dev. Test, run once by a committed script:
- **same meaning** (600) and **unrelated** (300): Pickthall against Sahih on odd-surah verses, a pair no claim comparison has been given; text REUSED.
- **one word changed** (300): a Pickthall verse against itself with one noun replaced.
- **buried, nothing changed / buried *not* / buried *word*** (200 each): three Pickthall verses joined, against the same three with the first replaced by its Sahih wording and, in the two latter kinds, a *not* inserted after a modal or one noun replaced in the middle verse.
- **planted** *not*, *who*, *number*, *modal*: UD English-PUD, which no belief run has read (fresh), up to 150 each as available.

300, 600, 200, 150 and the three parses are typed gaps.

## Predictions that can fail

- H1. R names at least 99% of the planted changes, pooled over the four kinds.
- H2. R says *differs* on at least 85% of one-word-changed verses. I says it on about none.
- H3. R catches at least 70% of buried *not* and of buried *word*, pointing at the right sentence.
- H4. R says *differs* on at most 3% of same-meaning verses and at most 5% of buried, nothing changed.
- H5. R says *probably same* on at least 30% of same-meaning verses, at most 2% of unrelated pairs, and at most 5% of one-word-changed.
