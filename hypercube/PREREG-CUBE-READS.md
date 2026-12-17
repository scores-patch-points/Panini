# Preregistration: can bge-m3 read the Turkish words?

Written 16 Dec 2026, after `RESULT-CUBE-TURKISH-WORDS.json` (no demotion, pooled over *eğer, madem, gerçi*). **Seen beforehand, and the source of R3:** that result split by word, post hoc, means only: *eğer* moved in the predicted direction in all three positions (+0.5, +1.6, -1.7 points), *madem* and *gerçi* in the opposite direction in all three. No reading score has been computed.

Also known from reference sources: Turkish *eğer* is optional and does not replace the conditional suffix *-sA*, so the *eğer* sentences in that run were ungrammatical; *gerçi* usually expects *ama* "but" in the following clause.

## Test

24 pairs of simple clauses, written for this test in English, Turkish, Indonesian and Persian (not checked by native speakers; they are in `cube-reads.py`). For a subordinator w and item i, with English options "W a, b" and "a and b":

> m = sim(L_w, en_w) - sim(L_w, en_and); c = sim(L_and, en_w) - sim(L_and, en_and)

The item is **read** if m > c: saying w instead of *and* in language L moves the sentence toward the English that says W. A preference for one English sentence cancels. Chance is 50%. 95% interval bootstrapped over the 24 items.

## Predictions that can fail

- R1. The control. Indonesian (*jika, karena, meskipun*, pooled), where demotion was found: interval wholly above 50%.
- R2. Persian (*اگر, چون, اگرچه*, pooled): the same.
- R3. **Reading tracks demotion inside Turkish.** *eğer*, bare as it was used in the run, is read more often than *madem* and more often than *gerçi*.

## Reading it

- R1 holds and Turkish words are read about as often as Indonesian ones: the Turkish miss is not explained by the model failing to read.
- A Turkish word is not read (interval includes 50%): for that word, Turkish was never tested.
- *eğer* with *-sA*, the grammatical form, is printed separately.

24 items is small. Differences between words of less than about 20 points will not be distinguishable.
