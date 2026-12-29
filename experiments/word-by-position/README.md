# Which word of another language is it? Position tells, for verbs

The question is the owner's: one English word stands for several Hebrew words; are the positions it is met in most like those of one of them?
Rules written and hashed before any score: `PREREG.md`. 23 books to learn from, 6 to choose settings, 10 never seen, scored once.

| on the 10 unseen books | commonest answer | company only | company and position | gain over commonest (95%) | gain of position over company (95%) |
|---|---|---|---|---|---|
| English word to Hebrew word, 24,346 words | 73.08 | 74.62 | 75.99 | 2.91 (2.24 to 3.54) | 1.38 (0.77 to 1.99) |
| Hebrew word to the Septuagint's Greek word, 25,525 words | 67.71 | 69.67 | 71.32 | 3.61 (1.85 to 5.24) | 1.65 (0.61 to 2.67) |

With the clues dealt again among the same words, both fall below the commonest answer (71.28, 66.15). All three conditions hold.

**Looked at afterwards, on books already opened (exploratory).** Within one word class (`WITHIN-ONE-CLASS.txt`), position over company:
- verbs: +0.85 and +2.58, both intervals above 0. Who does it and to whom says which verb it is.
- nouns: +0.01 (nothing) and +0.64. For a noun, the words beside it are nearly enough.
- adjectives: large, but few keys (17 and 24), and "this, these" are among them: the Greek numbers there are forms of one word, so much of it is grammar.

**Not shown.** The gain is small: about one error in nine is mended. One pair of languages and one book collection. The Greek numbers count some forms of one verb (was, will be; say, said) as different words, which helps the Greek column.
The marks of who does what are people's, not our reader's; with our own reading in their place it may be less.

Run: `LOWFAT=<MACULA Hebrew>/WLC/lowfat python3 t.py`, `python3 score.py dev`, `python3 score.py test`. `frozen.sha256` is of the scripts as run; the copies here differ only in where they look for files. MACULA Hebrew: CC BY 4.0, Clear Bible, at 47db250.
