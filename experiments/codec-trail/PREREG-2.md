# Cries, and one sentence under several grammars (2026-12-23, written before any score)

## A. Cries belong to no language
Rule: a word the followed language does not know, met again before it has known one, moves the mix no further (said three times, it is said once).
Material: words tagged INTJ in the test files of the 30 languages in UD_DIR (letters only), put between English EWT sentences as sentences of their own, each said 1 to 3 times ("Ha! Ha! Ha!"). 200 cries. Files split even (DEV) / odd (HELD-OUT) sentence as before.
Right = every sentence of the cry AND the English sentence after it is heard as English. Arms: the mix as committed at 19dd364, and with the rule.
Kept if on HELD-OUT cries are right more often (sign test p < .05) and the three conditions of PREREG.md, on DEV, are not worse (their HELD-OUT half has been read; it is REUSED and only reported).

## B. One sentence, several grammars
Every held grammar scores the same steps under the same universal labels. At each step the scores of the grammars are added, each divided by its own size (root mean square), weighted by the share its language has at the two words the step joins. The tag of a word likewise.
Material: UD Turkish-German SAGT (people switching mid-sentence; CC BY-NC-SA, SCORING ONLY, never learned from, not copied here). dev = DEV, test = HELD-OUT, read once. Gold words given.
Arms: `one` (today: the language with the largest share parses all of it), `mixed`. Shares from codec-trail over the running text among every language with a parser; nothing is told that it is Turkish and German.
Measure: labelled attachment (relation without its subtype), punctuation left out; also heads, tags. Paired over sentences.
Kept if on HELD-OUT `mixed` is above `one` by a paired bootstrap whose 95% interval leaves out 0. Sentences whose words are all heard as one language must come out identical (checked, not scored).
