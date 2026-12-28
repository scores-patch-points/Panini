# Do languages meet with the words taken off? (2026-12-28) — written before any score
Text: the Universal Declaration, at Zenodotus 1707f6989a13f52664adea78c4444c97d274dfac. Units: the 50 article paragraphs (named by place, never by words; the preamble has no agreed paragraphs).
Languages: every code with both a full reader here and an edition cut into exactly the 50 paragraphs; 20 drawn by sha256("20261228"+code). No swap for a poor parser. A language whose read fails is reported, not replaced.
Reading: Panini 6a6195b's one door (readDocument), each article whole, in its own language's reader. Positions: clausePositions at Panini 3bdb42b.
Wordless: every sentence's meaning goes through janus `split`; only the claim (addresses, roles, parts of speech, positions) is scored. Checked on every sentence: aliasesOff is true and join gives the meaning back.
Addresses are commit:path:byte, so every referent points back to the exact place in the pinned text.

Features, counted per paragraph from the claim only:
  R  roles: each kāraka arc (its role; and parent role > child role)
  P  R + positions: modality, place, number, asked, standpoint, part/whole values (unsaid not counted)
  W  part-of-speech counts (a baseline: does R know more than how many nouns and verbs?)
Each feature: log(1+count), then what length predicts (log tokens, linear, within the language) is taken out, then z within the language. A feature must occur in 5 paragraphs or more.
Similarity of two paragraphs in two languages: correlation over the features both languages have. Measure: percentile rank of the true paragraph among the 50 (0.5 = chance), both directions, averaged.
Null: paragraph labels shuffled inside blocks of 5 of like length (median tokens over languages), per language, 1000 times, seed 20261228. So length alone cannot win.

1 MEETS (R): the overall mean is above the null's 95th, AND at least half the languages are above their own 95th. PASS / FAIL.
2 POSITIONS ADD (the 2^3/3^3 question): mean(P) - mean(R) > 0 overall AND in 80% of the languages. PASS / FAIL.
3 ROLES KNOW MORE THAN PARTS OF SPEECH: mean(R) > mean(W). Reported with the size, PASS / FAIL.
Fewer than 12 languages read: undecided. This shows that structures meet, not that two referents are one. All readers learned from treebanks in one annotation scheme, and all editions descend from the same text.
