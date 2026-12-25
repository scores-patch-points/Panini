# eval/better: the loop that proposes its own moves

**Bottom line.** `scripts/better.mjs` looks at where the reader loses most on select (the part of each treebank set aside for choosing), proposes one change to one table, and hands it to a judge that takes it whole or refuses it. It never pushes. It writes only here.

## Words

- **Select**: per language, the treebank's dev file (at most 300 sentences, drawn by seed); with no dev file, the sentences with index mod 10 = 8.
- **Board**: for every language and measure, the rows read wrong on select.
- **Cell**: one language and one measure of the board.
- **Move**: `withdraw` (an entry of a table is taken out), `fill` (the table's own builder is run for a language with no entry), `plant` (an entry is dealt and offered; it must be refused).
- **Dealt**: the entry's numbers kept, their places shuffled by seed.
- **Tries**: how many moves were judged on select so far. The bar rises with each.

## Run it

Handed in, no defaults: `UD_TREEBANKS` (folders of UD treebanks, joined by `:`), `HL_DOOR` (the dictionary), `--priors` (every set of priors to judge under).

```
node scripts/better.mjs --rounds=3 --seed=20261225 --priors=published=<folder>,local=<folder>
node scripts/better.mjs --record --priors=...                                   # keep HEAD's board; later losses are said to have GROWN against it
node scripts/better.mjs --selftest=plants --rounds=20 --priors=...              # twenty dealt entries: all must be refused
node scripts/better.mjs --selftest=restore --table=tables/word-sorts.json --rounds=12 --priors=...   # twelve entries removed: found, built again, judged
node scripts/better.mjs --rounds=3 --priors=... --gate=eval/scoreboard/gate.mjs  # hand each move to the scoreboard's gate, by its own contract, in place of judge.mjs
node --test eval/better/better.test.mjs
touch eval/better/STOP                                                          # ends the loop before its next round
```

`--full`: every other language is read too before a move is taken. `--tests=all|touching|first|off`: which of the repo's tests a move that passed everything else must not break.

## One round

1. **Measure**: the board (`score.mjs`), under every priors.
2. **Plant**: one entry dealt and offered. If the judge takes it, the loop halts.
3. **Find**: tables that break a rule first; then cells whose loss grew against the board on record; then cells by loss.
4. **Propose**: a table that feeds the cell's measure (`MOVES.tsv`). An entry there: withdraw. None and a builder: fill. A move is tried once.
5. **Judge** (`judge.mjs`, a separate process, or `--judge=<file>`): the gain's lower bound above zero at 0.01 divided by the tries; the dealt entry under a quarter of the gain; no measure shown worse; untouched languages the same bytes; every priors; the same bytes twice; no new failing test; no code changed.
6. **Take**: one commit on local branch `better/gen-<n>`, one patch in `patches/`. The manifest and the reading pin are written again with the move.

## Files

| file | what |
|---|---|
| `MOVES.tsv` | the menu: each table, the measures it feeds, its target, the rule it breaks, its builder |
| `score.mjs` | reads select; per sentence, right and possible for nine measures; no text |
| `judge.mjs` | the judge of one move |
| `lib.mjs` | dealing, table cells, resampling, shared by the two |
| `LEDGER.jsonl` | every move: round, seed, hash, table, language, counts, verdict, commit, patch. No clock |
| `TRIES.tsv` | one line per judged move |
| `patches/` | one patch per taken move |
| `selftest/` | the ledgers and summaries of the selftests |
| `board/BOARD.tsv` | the board on record, once `--record` is run |
| `work/` | scratch, not committed |

## Typed gaps

- The level 0.01, the 1,000 draws, the quarter, the two untouched languages drawn, the cap of 300: typed lines, not measured.
- Not built: the moves `refit`, `pool`, `lend`; the fresh fold; confirm; the lines on the shared log. A taken move is written `confirm: pending`.
- A withdrawal has no dealt control.
- Ranking uses the loss on a table's own measures. It does not yet hand the reader the trees' answer stage by stage.
- The judge here stands in for the scoreboard's gate (`eval/scoreboard/`), built the same day. With `--gate` a withdrawal cannot pass: that gate asks for a dealt control, and a withdrawal has none.
- A table the reading pin record names (`eval/reading-baseline/record.mjs`) cannot be withdrawn whole as a table move: the recorder stops on a file that is gone.

## Found on its first day (2026-12-25, select only)

- 20 of 20 dealt entries refused. Of twelve word-sorts entries removed, 8 were found, 8 built again (7 the same bytes), 1 put back: the others move 1 to 10 words in 300 sentences, which the bar does not show.
- On main, six rounds: nothing taken. The ledger has every move and why.
