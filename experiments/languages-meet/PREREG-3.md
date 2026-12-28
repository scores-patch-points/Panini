# Do referents meet across texts that are not translations? (2026-12-28) — written before any score
Texts: Zenodotus 1707f698, 24-global-literature; the eight languages there with a reader and over 1 MB: Spanish, Chinese, Esperanto, Catalan, Tagalog, Japanese, Hebrew, Afrikaans. In each, works drawn by
sha256("20261228"+file), 4,000 tokens from a third of the way in, until 80,000. An author found in more than one of the languages is left out, so no work stands in two of them in translation.
(A translation by an author met in one language only can remain; it has no partner here.) Reading: Panini 68a9891's one door; words taken off by janus `split`.

Known points: the Declaration, read the same way in the same eight languages. A point for a pair of languages is a pair of referents that met there (each the other's best by where they recur,
correlation 0.7 or more, in 3 to 25 paragraphs). No dictionary anywhere in this.
Company of a referent in the books: its positive pointwise mutual information with each point, by shared sentence. Referents: nouns, verbs, adjectives, proper nouns, met 10 times or more in 3 works or more, and NOT a point.
Two referents of two languages are compared by the cosine of their rows over the shared points.

Judge (alias layer only, never used in matching): the pinned Wiktionary; two referents are mates if their English glosses share a content word.
Measure: for each referent with a mate on the other side, the percentile rank of its best mate among all candidates there, less what the number of mates alone would give (expected best of m at random).
Null: the points of one side dealt among themselves, 200 times, seed 20261228. It keeps how common each referent is and breaks only which point is which.

7 MEET WITHOUT TRANSLATION: mean over the 28 pairs above the null's 95th, AND at least half the pairs above their own 95th. PASS / FAIL.
8 NOT ONLY KIN: the same over the pairs that are not both among Spanish, Catalan, Esperanto. PASS / FAIL.
9 ROLES HELP HERE: company counted by role (point joined to the referent by an arc, kept apart by the arc's role and direction, added to the sentence rows) gives a higher mean than the sentence rows alone, in 80% of pairs. PASS / FAIL.
Also printed, no verdict: how often two referents that are each other's best are mates, against the same null.
Undecided if fewer than 30 points or 50 judged referents in more than half the pairs. A failure at this size does not show it cannot be done: this kind of matching usually takes millions of words.
