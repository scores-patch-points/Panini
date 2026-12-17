# Preregistration: look it up by what it claims; spelling second; the embedder last

Written 16 Dec 2026, before this index has been run on any treebank sentence. What had been seen: Panini's parser and kāraka labels on five sentences typed in chat, and the archive's row 31 (an embedder kept a planted contradiction as the nearest neighbour of its original 1,717 of 1,718 times, exploratory).

## The idea under test

To answer "have we read something like this?", try in order:

1. **claim**: parse the sentence (Panini's parser), label roles (karaka-total), retrieve by shared lemmas, then compare the two readings and say *same claim* or name what differs: polarity, roles, number, or modal.
2. **spelling**: if no claim match, retrieve by character trigrams. It may say *found, not read*. It may never say *same claim*.
3. **embedder**: if neither, `nomic-embed-text` nearest neighbour. It may say *smells like*. It may never say *same claim*.

A tier answers only when its best score exceeds the best score any of 100 calibration sentences that are **not in the index** achieves on that tier (drawn from a null, rule 13; 100 is a typed gap).

This is the smallest form of "similar means it does the same thing to the beliefs": the claim a sentence would admit. It does not yet measure movement against a held belief graph (Zenodotus has `bayes-surprise.js` for that; not wired here, rule 15).

## Material

UD English-EWT raw sentence text of 6 to 25 words. **Practice** = the dev file. **Held-out** = the test file, read once by a committed script. Gold annotation is used only to choose where to plant a change; every reading is from the raw text. Seed 0. Up to 120 queries per condition.

## Queries

- as it is; with two typos
- **not**: "not" inserted after a modal
- **who**: the surface forms of a nominal subject and a nominal object exchanged
- **number**: the first all-digit number changed
- **modal**: may, might, could become will; will becomes might
- unseen: sentences not in the index, for false finds

## Measures, against the embedder alone under the same calibration rule

For typos and as-is: share for which the original is returned. For each planted change: share **called the same claim** (the dangerous error; for the embedder alone, returning the original above its threshold counts, since that is all it can say), and share **caught and named correctly**. For unseen: share falsely found. Median milliseconds per query.

## Predictions that can fail

- H1. The embedder alone returns the original above threshold for most planted changes.
- H2. The cascade calls fewer than half as many planted changes the same claim as the embedder alone does, on **not** and on **who**.
- H3. The cascade returns the original for at least as many typo queries as the embedder alone.
- H4. **who** is caught less often than **not**, because it needs the parse to be right twice.
