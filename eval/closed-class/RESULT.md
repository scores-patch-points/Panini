# Result: NOT ADOPTED (2026-12-22). The code measured is commit 9f1672c; it is taken out again in the commit after it, so score.mjs runs from 9f1672c only
- E1 English EWT dev (2,001 sentences): UPOS +15 words, p .004; LAS +26 words. Met.
- E2 English EWT test (2,077 sentences), read once: UPOS +3 words, p .335; LAS -11 words, p(loss) .177. NOT MET.
- E3, 82 other languages, own test split, first 1,000 sentences: LAS up in 48, down in 29, flat in 5. Losses at p < .05, with no correction for 82 tests: Korean -323, Basque -43, Skolt Sami -40, Italian -15. NOT MET.
Gains worth remembering, not licensed by these marks: Afrikaans +347, Low Saxon +96, Faroese +67, Manx +61. Why some gain and some lose was not looked into.
The older parser's gain from the same rule (english-parser.js) does not carry over to this one, whose tagger already has a dictionary as a feature.
