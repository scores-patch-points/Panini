# Preregistration: the hyperlexicon may clear an accusation and may not make one

Written 16 Dec 2026, after `RESULT-BELIEF-HYPERLEXICON.json` and before any of the comparisons below has been run.

## What the last run showed

A conflicts-only comparison cut false *differs* on same-meaning verses from 98% to 31%. Adding hyperlexicon matches raised it to 36%, because a match was also allowed to establish that a word had crossed from agent to object. It also let through 10% of planted *not* and 11 to 13% of planted *who* as *same*.

## Comparisons

A, B, C as before, unchanged, and:

- **D, clear only.** As B, except that an agent/object crossing is dropped when the other sentence has a hyperlexicon match for the word in its original role. The crossing itself still has to be established by the same lemma. Hyperlexicon matches also count toward *same*. By construction D never says *differs* where B does not.
- **E, D with three repairs.** (1) Negations are counted, so a second *not* in a sentence that already had one is a conflict. (2) Two sentences with exactly the same words but different role assignments conflict on *who*. (3) *Same* is never said of two sentences made of the same tokens in a different order; that is *unsure*.

## Material

As before, one slice further on in the same seeded order. **Practice:** even surahs, EWT dev. **Test:** verses 601 to 1,200 of the odd-surah order (the last run used 1 to 600; some were read by the paraphrase experiment, so verses are REUSED text, unseen by this comparison), and for each planted kind the next 150 eligible EWT train sentences after the 150 the last run used (**fresh**). One run, committed script.

## Predictions that can fail

- H1. D says *differs* on same-meaning verses less often than B, and so less often than C.
- H2. E calls no more than 5% of planted *not* and of planted *who* the same.
- H3. E names the change for at least 90% of *not*, 95% of *number* and of *modal*, and more of *who* than B does.
- H4. E says *differs* on same-meaning verses less than 40% of the time.
- H5. No arm from B onward calls more than 2% of unrelated pairs *same*.
