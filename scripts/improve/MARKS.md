# The self-improvement harness: its marks, written before its code (2026-12-25)

Written by the builder, an agent, before any file of the harness exists. Each mark is a yes or a no.
Words: **fit** = the train part of a treebank (trees marked by people); **select** = at most 300 sentences of its dev part, drawn by seed; **confirm** = held-out sentences read once per claim; **vault** = a sealed, seed-drawn third of the held-out sentences nobody has read; **dealt** = the same table entry with its values shuffled by seed; **claim** = one proposed change, named by the hash of what it is.

Typed lines, declared as typed: 95%, 0.01, 1,000 draws, a quarter, ten moves, seed 20261225.

## What the rehearsal must show (two languages, drawn by the stated rule, not by hand-picked words)

1. **A real gain is taken.** The base is main with one table entry of each rehearsal language taken out (a declared wound: the plan's item 2 uses the same test). The loop, with no person in it, finds the cell, proposes the entry again built from fit only, and the judge takes it: the target's gain on select has its lower bound above zero at 0.01 divided by the tries; its dealt control gains under a quarter of it.
2. **A planted bad change is refused.** The same entry dealt by seed is offered as a claim of its own. The judge refuses it. If it is ever taken, the loop writes HALT and stops.
3. **A planted test-split leak is refused.** A table built from a fitting folder that holds test sentences is offered. The judge refuses it before any scoring, by the sentences themselves (their hashes), not by a file name.
4. **Confirm is read once.** The taken claim gets one confirm reading. A second `confirm` for the same claim is refused and reads nothing.
5. **The vault is sealed.** Its checksum is recorded when it is drawn. The fitting composer refuses to give vault, select, confirm or test sentences, and refuses a treebank whose licence is not CC BY, CC BY-SA or CC0. `audit` refuses to run without `VAULT_OPEN=<claim>`; with it, it reports the select gain beside the vault gain.
6. **Same bytes twice.** The same seed and inputs, run twice from nothing: the ledger and the boards are byte for byte the same. No clock is read.
7. **Stop and roll-back.** A STOP file ends a run before the next round. Rolling a taken move back restores the table's bytes; the ledger keeps the move and adds the roll-back.
8. **No other language is touched.** For a move on one language's entry, the other language's readings are the same bytes before and after.

A miss on any of these is a finding and is written down as a miss.

## What is not claimed today

- No gain over main is claimed. The rehearsal shows the machine works; a night of cycles over main is the owner's to start.
- The moves `refit`, `pool` and `lend` are declared in the search space and have no maker yet.
