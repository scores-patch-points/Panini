# The scoreboard: every language, one table, and a gate (2026-12-25)

**What it is.** One program reads every codec language's sentences through the reader's own door and counts the reading against the trees. A second program, the gate, takes a change whole or refuses it. Before this there was no score for every language in the repo, and nothing held a change to accuracy.

## Words

- **Codec**: a language's learned word cutter, word-class tagger and parser.
- **Trees**: a Universal Dependencies treebank (sentences marked by people).
- **Priors**: the folder of codecs. There are two: the published one and the owner's local one. Every score is made under both.
- **Dealt**: the same numbers shuffled by seed among their places. A real gain must beat it.
- **Shown worse**: sentences paired with the base and drawn again by seed (1,000 draws, seed 20261225); the whole 95% interval of the difference is below zero.

## The four parts of a treebank (`splits.mjs`, lists in `bank/SPLITS.tsv`)

| part | what | who may read it |
|---|---|---|
| fit | the train file (no dev file: index mod 10 under 8) | builders, through `scripts/fitting-trees.mjs` |
| select | the dev file (no dev file: index mod 10 = 8); at most 300 a language | anyone, as often as they like; the gate judges here |
| confirm-A | the first held-out sample of 2026-12-25, at most 300 a language | SPENT: read by seven claims. Nobody |
| fold-0 … fold-4 | fresh held-out sentences, in five folds (0 and 1 are SPENT) | `confirm.mjs`, once each, whoever asks |
| vault | a seeded third of the fresh held-out sentences (`bank/VAULT.tsv`) | a person, through `audit.mjs`, once |

`USED.tsv` lists (as hashes) held-out sentences that earlier work read; they are in no fold and not in the vault. The list only grows: `splits.mjs --write --used=<list>` refuses a list that drops one, and refuses a cut that would change the vault of a treebank on file. No file here holds a sentence: counts and hashes only.

**A part is read once, not once a claim.** Several changes go into one run. A check that draws its own held-out sentences elsewhere must hand their keys in (`used.mjs --add=<tsv>`), or the folds look whole when they are not. That happened on 2026-12-25: three checks had read 11,700 held-out sentences this list did not hold, 2,078 of them in the vault; a rehearsal of the loop had scored seven more of the vault (Maltese). What is left now: `node eval/scoreboard/used.mjs --left`. The loop in `scripts/improve` shares this one vault, these folds and this list of what is spent.

**How a part is opened.** `takePart` in `splits.mjs` writes the claim in `SPENT.tsv` and gives the run a ticket; the list keeps the ticket's hash. `partOf`, and the loop's own `sentencesOfPart`, give a held-out part only to a run that holds that ticket. The vault, or one language of it (`vault/<stem>`), is given only when a person is named; the door asks this itself, whichever program calls it, and writes who it was in `VAULT-OPENED.tsv`. A part is asked for by its exact name. A name in the environment opens nothing, and no command takes another list (`--spent` is refused). What is fresh, and the folds' sizes, are open as counts and hashes only (`countsOf`). This stops programs that use the doors. The treebanks are public files: a program that opens one by itself is not seen here, and a second checkout has a list of its own.

## Run it

Handed in by environment, with no default: `UD_TREEBANKS` (the folders that hold `UD_*` treebanks, `:` between), `HL_DOOR` (the dictionary), and the rest of a read's environment as the instance gives it. One process; about a minute for one set of priors.

```
node eval/scoreboard/score.mjs --split=select --priors=<dir> --out=<run> [--checkout=<dir>] [--strip=mark,case] [--same=mark|case|off] [--languages=aaa,bbb]
node eval/scoreboard/board.mjs <run> [--base=<run>] [--out=BOARD.tsv]
node eval/scoreboard/gate.mjs --claim=<id> --base=<checkout> --cand=<checkout> --target=<measure> --priors=<published>,<local> [--table=tables/x.json --recipe=<command>] [--touched=aaa,bbb]
node eval/scoreboard/confirm.mjs --claim=<id> --cand=<checkout> --priors=<published>,<local> --out=<dir> [--base-scored=<dir>,<dir>]      # once; refuses a part already in SPENT.tsv, whatever the claim
node eval/scoreboard/confirm.mjs --rehearse ...                                                                                           # the same command on select: reads nothing held-out, spends nothing
node eval/scoreboard/planted.mjs --main=<checkout> --priors=<published>,<local> --out=<dir> --plants=20 --own --compare [--with-recipe]   # the gate tested on what it must refuse
node eval/scoreboard/rules.mjs --against                                                                                                  # the counter of rule breaches may not grow
VAULT_OPEN=<claim> node eval/scoreboard/audit.mjs --claim=<claim> --person=<who> --base=<checkout> --cand=<checkout> --priors=<published>,<local> --out=<dir>   # a person only
node --test eval/scoreboard/scoreboard.test.mjs
```

## The measures

Words are paired by where they stand in the sentence with its spaces taken out. A word cut unlike the trees is wrong in every measure. Punctuation is left out of the word measures.

- **class**: word class. **feats**: every feature the same. **attach**: hangs on the right word. **attach+name**: and the relation is right (subtypes ignored).
- **said-of**: of the trees' subjects, those read as subject of the same word. **doing**: the trees' main predicate is the reader's root.
- **person-1/2**, **person-3**: verbs and helpers the trees mark with that person carry it. **denial**: words the trees mark as denied carry it.
- **cut**: of the trees' words, those the reader also cut out as a word in the same place.
- **same**: of the sentences that have a closing mark or a capital, those that read the same with both gone (the same words, classes, heads and relations). The mark is the trees' last word when the trees class it as punctuation; no list of marks is kept. `--same=mark` or `--same=case` looks at one half alone.
- Shown, not gated: the dealt controls (classes dealt among a sentence's words; a head drawn by lot), subjects given that the trees hold, sentences left without a subject, and **the first stage that fails** in each sentence (cut, then class, then tie, then features).

## The gate's rules

All must hold under both priors, on select. The first that fails is named.

1. **rules**: the counter of rule breaches is not up in any file (`RULES.tsv` is the count on main). Checked first.
2. **recipe** and **guard**: a table is taken only with the makers that give it. For each touched language they are run in a locked box (`scripts/guard/`) that holds the fitting trees and no other sentence, and the entry must come back the same, character for character. The maker must be one somebody has read (`scripts/guard/MAKERS.tsv`), the entry may hold only the fields of the table's stated shape (`SHAPES.json`), the counts must stay the same when every word is swapped for a made-up one and when the sentences come in another order, they must be about what the two halves of the trees give, and empty trees must give nothing. A maker that goes by the order of its trees must say so in the table's shape (`"order": "drawn"`); its trees are then put in a drawn order, so its entry has to be made in the box to be the same. Free numbers (weights, a scale) are only held to bounds and named in the report. What no check sees, a typed number that leans on every count alike or a word found by how it is used, only the reading of the maker can stop. A table with no recipe is refused. `--recipe=none` judges the statistics alone, and the verdict says so. The box is macOS only: elsewhere no maker runs.
3. **twice**: the candidate scored twice gives the same bytes.
4. **untouched**: a language the claim does not touch reads the same bytes as the base.
5. **gain**: the target measure, pooled over the touched languages, has the lower bound of its gain above zero at 0.01 divided by the tries on select so far (`TRIES.tsv`).
6. **control**: each of nine dealt controls gains under a quarter of what the candidate gains.
7. **worse**: no language, and not the pool, is shown worse on any of the eleven measures. `--verdicts=<tsv>` excuses a named cell (who judged, why the new reading is more accurate). `--worse=family` holds the 95% for the whole family of cells instead of each.
8. **same**: "reads the same without mark and capitals" is not lower, pooled.
9. **tests** (when asked): the candidate fails no test the base passes.

The typed lines (0.01, a quarter, nine deals, 95%, 1,000 draws, 200,000 draws for the family) are not measured against a null: typed gaps, declared. The first five come from the plan of 2026-12-25.

## What the gate's own tests found (2026-12-25, select, both priors)

- **A dealt table can be accurate by luck.** Of twenty word-sorts entries with their numbers dealt, the gate as first written refused 19 and took one (Faroese: word class 88.3 to 89.1). A fresh draw of twenty, with nine dealt controls, was refused 20 of 20: 39 of 40 on accuracy alone. The one that got through truly reads Faroese select better than no table, and its nine re-deals do not. No measure of accuracy can refuse it. The recipe rule does: rebuilt from the trees, the entry is not what was offered. Main's own entries, rebuilt by `scripts/build-word-sorts.mjs` from the trees on the machine, came back character for character in 20 of 20 draws (17 languages).
- **"No language shown worse", cell by cell, refuses main's own table.** Taken out and offered again, the whole word-sorts table (54 languages) passed every rule but that one: 3 of 524 cells were shown worse (Chinese said-of, Thai doing, Yiddish attach). With that many cells chance alone shows some. Held over the family of cells, none is shown worse and the table is taken. Which rule the loop runs under is for the owner or the judge: the default here is the plan's (cell by cell).
- **One language at a time, a true entry is often too small to see.** The gate took main's own entry in 5 of 20 single-language draws, with or without the recipe rule; the other 15 were refused at "gain" (a gain of 0.0 to 0.3 points, or a select of a few sentences).

## Limits

- Each sentence is read alone, so the neighbours that help weigh a word's class in a real text are absent.
- Select is small where a treebank has no dev file (Kazakh: 3 sentences), and main's codec was fitted on those sentences. A codec change is compared with main's recipe refit on fit, never with the shipped codec.
- Eighteen languages have under 30 held-out sentences. They will seldom pass or fail anything.
- The rule counter counts matches in source text. It does not judge each one.
- The lists are for the treebank releases on the machine that wrote them. Where another release is on disk, a run's record says `listSame: NO`.
- The gate's ledger lines are printed. Writing them on the instance's shared log is left to whoever runs it.
