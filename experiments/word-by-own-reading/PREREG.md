# Does our own reading tell which Hebrew word stands behind an English one? (written before any score, 2026-12-29)
The first test used people's marks of who does what. Here Elinor reads the English herself, through the one full door, and has no Hebrew.

DATA. Berean Standard Bible, Old Testament (public domain). Which English words stand for which Hebrew word: the hand alignment WLCM-BSB (Clear Bible, CC BY 4.0, @c99bd0a).
People's marks: MACULA Hebrew @47db250. Whole books are read, chapters as paragraphs, dictionary on; a book that misses a capacity stops the test.

TASK. Given an English word as written, which Hebrew word is it? One item is one Hebrew noun, verb or adjective joined to English words; the key is the rarest of those English words (counted in the English alone).
Items, keys and answers are the same for every arm. A key is scored if in training it has 2 or more answers met 5 times or more. Candidates: met 3 times or more in training.
Hebrew words without an English word are left out, and so is an English word joined to two or more Hebrew content words (it would have two right answers). An item whose word she did not parse stays in, with no clues.

BOOKS. The 10 books the first test opened go to training. Dev is the first test's dev. Test is 9 of its 23 training books, never scored: first by sha256("own-1:" + book). Test is scored once.

ARMS. 0 commonest answer. W the five written words on each side, no reading at all.
HN / HP company / company and position, by people's marks of the Hebrew. ON / OP the same by her own reading of the English; a pronoun stands for the one she says it points to.
WHP / WOP nearness together with position. OP* is OP with the clues dealt again among the same key's items.
Neighbours are named by English words as written in every arm. Method and settings as in the first test (naive Bayes, nine settings, picked on dev for each arm).
The people's marks are of the Hebrew itself, so HP also holds things the English does not show. It is a mark to measure against, not a rival.

WHAT WOULD SHOW IT. 95% interval from drawing test books again, 2,000 times, seed 1.
 1. Her reading helps: OP - 0 is at least 1 point and its interval is above 0.
 2. Her parts matter, not only company: OP - ON has its interval above 0.
 3. Reading beats nearness: OP - W has its interval above 0. If not, say so plainly: near words do as well without reading.
 4. Reading adds to nearness: WOP - W has its interval above 0.
 5. How much survives: (OP - 0) / (HP - 0), with its interval. 0.75 or more is most of it, 0.4 to 0.75 about half, less is little.
 Control: OP* is not above 0 by more than 0.5 points. If it is, nothing is claimed.
Verbs, nouns and adjectives are reported apart, as a look and not a claim.
