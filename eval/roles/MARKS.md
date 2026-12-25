# The role board: what is measured, and the marks (written 2026-12-25, before the code)

The reader gives every row one relation from a closed set (`reader/adapters/text/karaka-total.mjs`). Everything downstream binds through these slots. This folder measures how right they are.

## What a score is

- **Gold.** A human role mark mapped to one of the nine kārakas by `maps.json` (declared before scoring). Right: the row's label equals the mapped role. Scored on the reader's own rows (the same word found by its place in the text; a word not found is wrong and counted apart) and, beside it, on the trees' own rows (the roles step alone).
- **Set apart.** The subject of an active verb is never scored. A mark the map does not hold is never scored; how often it is given one of the nine anyway is reported.
- **By role and by head class** (verb; noun, name, pronoun or adjective; other).
- **The ladder.** The same score with the role table cut down by key shape: the rules alone; relation only; relation and marker; every grammar mark and no word; the full table.
- **The dealt control.** The table's counts dealt among keys of the same shape, 200 deals by seed. A table's gain must be above the 97.5th centile of the deals' gains.
- **Checks that need no role gold** (each on the reader's own parse of treebank dev text or library text):
  - voice ("parser plus rule"): a subject the trees mark passive must be done-to, never doer; an agent phrase must be doer; a subject the trees mark plain must stay doer, split by whether its head carries a passive feature;
  - alternation: the same verb lemma and filler lemma in two constructions the trees tell apart (object and passive subject; subject and agent phrase; indirect object and marked oblique) must get the same one of the nine. "Unsettled" on either side is no claim;
  - parallel text: matched participants of matched doings in two languages must hold the same slot; the mark is on the pairs whose surface relations differ;
  - question words: a row the trees mark as an asking adverb carries the slot its language's table gives;
  - slot cover on the library sample: the share of participants given one of the nine, and the route that decided.
- **The library sample.** Every text file under the numbered shelves is the frame (count and checksum printed). Files by seed; language by the reader's own language step; equal windows a language; gaps counted.
- Intervals: sentences resampled 1,000 times, seed 20261225. Held-out files are opened once, after the scoring code is frozen.

## Marks

| change | mark | decided on |
|---|---|---|
| a role table for a language (Spanish, Catalan) | held-out test, once: table minus main, whole 95% interval above zero; no role with its whole interval below zero; gain above the 97.5th centile of 200 same-shape deals. Named a role table only if the full table beats the relation-and-marker rung with the whole interval above zero; otherwise it is the smaller rung, named a marker table | reader's own rows |
| question words before the learned table; the learned table's own-word key not asked for a word the language's question-word table holds | `karaka-wh` tests 3 and 5 pass under no priors, the published and the local priors; English dev rows of such words: role right not lower | tests; reader's own rows |
| the learned table's own-word key not asked for any asking row (test 4) | Spanish dev asking and relative adverbs, with the new table: not lower without the key. If lower, it is left out and the test stays red, unedited | reader's own rows |
| a subject beside any passive-marked child is done-to | Spanish dev subjects beside such a child that is not an auxiliary or a subject: done-to share up, whole interval above zero. Plain subjects called done-to elsewhere: not up | reader's own rows; trees' rows beside |
| duplicates removed | nothing imports what is removed | tests |
| every change | the repo's tests fail only what main fails, under the published and the local priors; the same bytes twice; a language with no table reads the same labels | |

## Added 2026-12-25, before its code: the passive that the parse does not mark

Found on the board (dev text of 24 treebanks, the reader's own rows): of 1,817 subjects the trees mark passive, 670 are labelled the doer. In 644 of them the reader's parse wrote a plain subject and no passive-marked child, so the voice rule never saw a passive. In 316 the reader's own head carried `Voice=Pass`.

The repair is not a rule on that feature (deponents and middles carry it too). It is a table a language: from the reader's own parse of the treebank's fitting sentences, how often a plain subject is one the trees mark passive, given what the reader sees on its head (the head's lemma, its auxiliaries, copula and expletive by lemma, its verb form and voice), backed off from the fullest mark to the language's rate. The subject is done-to where passive is the likelier, and the share rides on the row. A language whose trees mark no passive subject gets no table and reads as before.

| change | mark | decided on |
|---|---|---|
| a subject is done-to where the language's passive table says so | held-out test files of the codecs' treebanks, once, every subject of a verb in a seeded sample of sentences (the natural rate): "the subject's slot agrees with the trees' voice" (trees passive: done-to; trees plain: doer), this change minus before it, pooled: whole 95% interval above zero. No language with its whole interval below zero. The gain above the 97.5th centile of 200 deals of the tables' counts among keys of the same shape. Tests as main, both priors | reader's own rows |

## Erratum (2026-12-25, after the scores)

"Human role mark" above is right for the English marks (Universal PropBank). For Spanish and Catalan the marks are AnCora's `ArgTem`; the treebanks' read-mes do not say who or what made them, and the tables built from them say so. The Spanish and Catalan test files were scored once with the scoring code as frozen (`FREEZE.md` in the work notes); what was added to `score.mjs` and `lib.mjs` after that freeze (the alternation verdict as a function, the `subjects` check, more checkouts read beside) does not touch the gold path.
