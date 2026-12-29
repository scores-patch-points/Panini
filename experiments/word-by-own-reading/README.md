# Which Hebrew word is behind an English one, told by our own reading
Scored once, 2026-12-29, on 9 books never scored before (19,204 words). Rules written first: PREREG.md. Follows ../word-by-position, which used people's marks.

| clues | right |
|---|---|
| none, the commonest answer | 56.30 |
| the five words on each side, no reading | 59.84 |
| people's marks of the Hebrew: company / company and position | 57.95 / 60.65 |
| our own reading of the English: company / company and position | 58.78 / 60.90 |
| nearness with our position / with people's position | 61.73 / 61.45 |
| control: our clues dealt to the wrong places | 54.59 |

1. Our reading helps: +4.61 [2.19, 5.64]. **Held.**
2. Position matters beyond company: +2.12 [1.29, 2.56]. **Held.**
3. Reading beats plain nearness: +1.07 [-0.16, 1.82]. **Not shown.** Near words do about as well without any reading.
4. Reading adds to nearness: +1.89 [0.62, 2.54]. **Held.**
5. Share of the gain from people's marks that ours keeps: 1.06 [0.84, 1.24]: most of it.

A look, not a claim: for verbs people's marks stay ahead (-1.35 [-2.05, -0.66]); our share there is 0.84 [0.73, 0.91].

What it does not show. One English translation, one library (the Hebrew Bible), whole books by the same translators in training and test. The two sets of marks are of different texts, the Hebrew and the English, so "as good as people's marks" is for this task only and says nothing of how well either is parsed. The reader's parser was trained on other English.

Data: Berean Standard Bible (public domain); hand alignment WLCM-BSB (Clear Bible, CC BY 4.0); MACULA Hebrew. No text of theirs is kept here.
To run: text.py, read.mjs per book, `items.py prep`, `items.py build <books>` with LOWFAT set, score.py dev, score.py test. The folder expects the alignment in ../keep/align and the first test's split.
