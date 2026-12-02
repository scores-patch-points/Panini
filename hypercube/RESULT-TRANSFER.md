# Result: do roles transfer between languages whose surfaces differ? (2026-12-02, one run; PREREG-TRANSFER.md at 6bf44d7, harness 1ecdb8b)

38 languages, up to 300 test sentences each; measure: accuracy over all sentences of whether the reading finds a finite carrier on the main clause's spine, against the gold. Raw: `RESULT-TRANSFER.json`.

| | languages where it beats the comparison | bar | verdict |
|---|---|---|---|
| **T-transfer:** pooled-place table (C) beats no table (A) | **10 of 38** (C is below A in 12) | 26 | **not supported** |
| **T-roles:** pooled-place table (C) beats the permuted control (D) | **14 of 38** | 26 | **not supported** |
| for reference: own place (E) beats none (A) | 15 of 38 | | |
| for reference: the full own table (B) beats none (A) | 15 of 38 | | |
| for reference: C beats the like-for-like own place (E) | 1 of 38 | | |
Mean accuracy: none 0.886; own place 0.894; full own table 0.894; **pooled place 0.874; permuted 0.870.**

## What went against the preregistered prediction
I predicted T-roles would be supported (pooled roles beat a permuted control) and T-transfer would not. **Both failed.** The pooled place preferences beat the permuted ones in only 14 of 38 languages, so this run does not show that the place-to-reading preference carries information across languages at all.

## Reading it
- **The test has little room.** Eight of the 38 languages (hat, ind, kor, mlt, tel, tha, wuu, ydd) have no gold-finite sentence in the sample (UD does not mark finiteness on the spine in them), so all five conditions tie there by construction; in the other 30 the unaided reader is already right 89% of the time on average, and the own-language table itself helps in only 15 of 38 (0.894 against 0.886). A transfer test needs something to transfer: where the own table adds little, a pooled one cannot.
- **Where there is something to recover, the pooled roles recover much of it (exploratory: the preregistration said "reported, not tested").** In the 15 languages where the own place preferences beat no table, the pooled ones recover a **median of 75%** of that gain; in all 30 languages with finiteness they are worse than the unaided reader in 12 and better in 10. The overall effect is a wash and the local effect is mixed.
- **A consequence for the design claim.** "Roles are shared, surfaces are local" is not supported by this mapping at the strength stated. One reading is that the place-to-finiteness preference is itself language-specific (a language's verbs in a given place are finite or participial according to its tense system, which differs: Czech past tense is a participle, English is finite). Another is that place is too coarse (it ignores the surface forms and endings that carry the language's own choice). Neither is tested.
- **Not shown:** that no role transfers (only one mapping and one measure were tried); anything about languages without a treebank (their surfaces must come from somewhere, and none of this run's candidate forms did).
