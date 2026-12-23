# Codec trail against the one-codec vote (2026-12-23, written before any score)

Question: does a language mix that runs through the text, waking languages on demand, say better which language each sentence is in than today's vote (`composed-codec.mjs`)?

Material: UD test files (never counted from): English EWT, French GSD, German GSD, Finnish TDT, Russian SynTagRus. Sentences of 3 words or more. Even-numbered sentences are DEV, odd are HELD-OUT, read once.
- `stream`: 400 sentences in runs of 1 to 5, the language changing unannounced.
- `novel`: 600 English sentences, 1 in 20 followed by one sentence of another language (all English: `plain`).
- `names`: 200 English sentences, each with a name of two or three words put in from another language's sentences (runs of PROPN in its test file). The right answer is English.

Arms: `vote` (today: composeCodec, every held codec); `trail` (codec-trail.mjs, nothing expected at the start). The parsers are not loaded; only the language of each sentence is scored.
Measures: share of sentences given their own language, per condition; languages priced per word.
Kept if, on HELD-OUT, `trail` is right more often than `vote` over all sentences (paired sign test, p < .05) and is not worse in any of the three conditions (same test, p < .05). Otherwise the vote stays.
Nothing in codec-trail.mjs is tuned on HELD-OUT; a change after it is read makes it REUSED.

## Result (2026-12-23)
HELD-OUT, read once at 7211d78 (`held-out.txt`): trail right where the vote was wrong 34, the other way 2, p = 1.9e-8; no condition worse. Kept, and wired into `composed-codec.mjs`.
On *War and Peace* (SEEN, judged by one reader's eye, not gold): 165 sentences changed language, about three in four for the better. Wrong ones are mostly cries that belong to no language
("Ha!", "Hurrah!"), a few short lines beside a foreign one ("said Pétya."), and "Je vous aime!" taken to English. Open: a cry should move no trail; one sentence is still parsed by one grammar.
The held-out score is for the mix choosing among 56 languages with word counts; the vote chose among every held codec.
