# What was meant by a word, from where it stands (2027-01-02)
`reader/organs/word-fit.mjs`, its table `reader/priors-shipped/word-fit-eng.bin.gz` (`scripts/build-word-fit.mjs`), asked by `reader/organs/second-reading.js` for every word. Run with the dictionary's door and the priors:
`node experiments/meant/slips.mjs <file.conllu>` and `node experiments/meant/roles.mjs <file.conllu>`. The trees' `CorrectForm` says what was meant.

| set | acted on: right, wrong | rightly spelt words changed | meant word believed most, of one-word respellings | roles of the sentence: better, worse |
|---|---|---|---|---|
| EWT dev (practice) | 92, 6 | 9 of 4,890 | 131 of 198 | 44, 5 of 171 |
| GUM train (first fresh reading, then practice) | 24, 11 | 10 of 7,910 | 38 of 179 | 8, 3 of 140 |
| GUM dev + test, GENTLE (fresh, read once) | 20, 4 | 18 of 9,781 | 31 of 77 | 9, 1 of 88 |

Before, on EWT dev: 17 slips of 216 taken right, 128 never asked about, because what was typed is a word.
**Marks.** The first fresh reading missed three of its four marks (any guess 130 of 311, best 38 of 311, roles 5 better and 12 worse); only the harm mark held. What it showed was mended: a word of its own needs .99; the second reading had been made without the
reader's settings (a name used twice in `reading.js`), so its base forms were wrong ("specializ"); a run-together denial ("havent") was read as "have". The second fresh reading met three of four: 3 right for each wrong (5), at most 2 of 1,000 changed (1.8), roles 2 better for each
worse (9); **missed**: best guess on one-word respellings 31 of 77, mark 45 of 100.
**Open.** Only English has a table. Broken-off speech ("th-"), marks and letters used as names ("r", "x", "ac") are changed wrongly on GENTLE. What is grammar and not spelling (are for is) is not offered. An in-word denial whose helper does not agree ("my teacher havent") is left as typed.

## Carried to the answer (2027-01-02, later the same day)
The guesses stood on the log and the replies did not change. Where they were lost, earliest first, each mended where it was: a word the first reading classed a name was never asked ("teh"); which letter was typed cost nothing, so "paintd" was "paid" with two letters
added before "painted" with one dropped; a word the dictionary defines by one word, the same in other letters, was not known as it ("wut", "prolly": `scripts/word-fit-defined.mjs`, run after the table's builder with `--trees`); how a sentence opens under its last mark was not
weighed ("Were is Rome?"); Penelope judged what a sentence is for of what was typed; the rows handed to whoever looks things up were of what was typed (`chain/saying-read.mjs` meantBy). And "tell me who ..." is now read as the question inside it (`reader/organs/asked-within.mjs`).
**End to end, marks written first, 30 questions no run had used, each asked plain and with one slip or slang spelling, read once:** of the 28 answered when well spelt, the slipped twin got the same answer in 21 (the published copy: 9). Well-spelt answers lost: 0 of 28.
Different answers: 2, where the mark allowed 1: **missed**, by its letter (both are the right answer, one without its marks, one with the birthplace beside the date).
On the practice sets (EWT dev, GUM dev and test, GENTLE, LinES, ESLSpok): guesses acted on 113 right, 8 wrong (before 112 and 10); rightly spelt words changed 39 of 36,736 (before 58).
**Open.** A misspelt word that stands like a name and is in no dictionary ("bron" for born) is left as typed: letting near-certain guesses through there would change 87 of 3,050 real names. "Whn" alone is torn between who, why and when. "I want to know ..." and "do you know where ..." are not cut open.
