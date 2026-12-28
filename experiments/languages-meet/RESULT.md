# Do languages meet with the words taken off? (2026-12-28)
The Universal Declaration at Zenodotus 1707f698, read by Panini 6a6195b, words taken off by janus `split`, positions by clausePositions at 3bdb42b. 20 languages drawn by seed; 17 read
(the dictionary did not answer for Tagalog, Yue and Sinhala, so they were refused; the first two are mended since and are not in these numbers).
All 1,046 sentences: changing every word leaves the claim unchanged, and joining the words again gives the meaning back. Read twice, all 17 snapshots are the same (snapshots.json).
Rules before scores: PREREG.md, PREREG-2.md. Percentile of the true paragraph among 50 (0.5 = chance), against a shuffle among paragraphs of like length.

| what is known of a paragraph | mean | first of 50, against the other languages' shared shape (chance 2%) | by its rule |
|---|---|---|---|
| R who does what (roles) | 0.578 | 11.6% | 1 MEETS: PASS, 16 of 17 languages |
| P roles and cube positions | 0.583 | 13.6% | 2 POSITIONS ADD: FAIL, up in 11 of 17 |
| W parts of speech, counted | 0.631 | 19.1% | 3 ROLES OVER THIS: FAIL |
| R+K roles, and what each referent does elsewhere | 0.647 | 24.6% | 4 KINDS: PASS, up in 14 of 17 |
| G where each referent recurs, and with what | 0.844 | 64.9% | 5 COMPANY: PASS, 17 of 17 |

6 REFERENTS MEET: PASS. Paired across languages only by where they recur, 999 pairs could be checked in Wiktionary, which had no part in the pairing: 57.7% share a meaning word, 15.1% when dealt again.
Among strong matches (0.7 or more) about 78%. Some counted wrong are right (Russian and Thai words for marriage).
Control (leak.py): with each language's words dealt among its own paragraphs, company falls to 0.498 and 2.1%.

Limits. These are translations of one text, whose paragraphs are known to correspond: finding words by where they occur in such text is an old idea, and nothing here shows that two referents
are one across texts that are not translations. Company uses the known places of the other 48 paragraphs. The tests of PREREG-2 reuse the data of PREREG. Pairs of languages are not independent.
Languages with small dictionaries could hardly be checked (Bambara 2 of 19, K'iche' 0 of 17, Swiss German 0 of 4). Gloss agreement is by a shared content word, a rough judge.
Env: PARTS (the installed parts), PANINI_MAIN, PANINI_READER, WIKTIONARY_PACK, KHORA_PRIORS_DIR, PHAROS_LIB, HL_DOOR. Order: pick, read, score, read2, gloss, score2, leak.
