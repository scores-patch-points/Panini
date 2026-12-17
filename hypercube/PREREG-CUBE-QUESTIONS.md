# Preregistration: are question words a periodic table of the coordinates?

Written 17 Dec 2026. Seen beforehand: which UD treebanks have single-question-word sentences with an English translation (24 with 30 or more) and their six commonest `PronType=Int` lemmas each. **No lemma has been compared with any translation.**

## The claim

A question holds one coordinate open. If the coordinates are right, (1) each question word asks for one thing, and (2) what it asks for is a coordinate we already have.

## Method: nobody decides what a word means

- Every sentence in every treebank in `UD_TREEBANKS` that has exactly one `PronType=Int` token, an English translation in its comments, and a `?` in that translation.
- The translation is classed by its English question word (rules in `cube-questions.py`): PERSON *who, whom*; POSSESSOR *whose*; THING *what*; KIND *what kind, what sort, what type*; SELECTION *which*; PLACE *where*; TIME *when, what time*; REASON *why, what for, how come*; QUANTITY *how many, how much*; DEGREE *how* + a gradable word (*old, long, far, big, often, tall, late, early*); MANNER any other *how*. A translation with none, or with more than one class, is not used.
- For each (treebank, lemma) with at least 8 usable sentences: its majority class and its **purity** (share of its sentences in that class). Null: the same lemma's count of sentences drawn from the same treebank's classes with labels shuffled, 2,000 times. A lemma is **stable** if its purity exceeds the 99th percentile of its null. These cut-offs (8, 99th) are typed: typed gaps.

## Classes we already have a coordinate for

| Asks for | Coordinate |
|---|---|
| PERSON, THING | a slot on the small cube |
| POSSESSOR | a relation between slots |
| PLACE, TIME | Ground on the big cube |
| REASON | within: what this is inside of |
| KIND, SELECTION | grain: Pattern, Figure |
| QUANTITY | number |

**MANNER and DEGREE are not on this list.** I do not think the cubes as they stand have a place for *how*.

## Predictions that can fail

- Q1. **A question word asks for one thing.** At least 70% of lemmas with enough sentences are stable.
- Q2. **The table is complete.** At least 90% of stable lemmas have a majority class with a coordinate in the table above.
- My guess, on the record: Q1 holds and **Q2 fails, on MANNER.**
- If Q2 fails, the number of treebanks, of those with any stable lemma, that have a stable MANNER lemma is reported. A dedicated *how* in most of them would be evidence of a missing coordinate and not of a stray word.

## Limits, known now

The classes are English's, so a distinction English does not make cannot be found, and two words English merges will look like one. Translations are not always literal. Yes/no questions have no question word and are not tested here. Nothing here tests whether anyone can ask "REC or SYN?".
