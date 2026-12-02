# Do kāraka slots transfer between languages? Preregistration (2026-12-02, written before any count)

Owner, 2026-12-02: "Test kāraka slots". `RESULT-TRANSFER.md` found that the place-to-finiteness preference does not transfer. This tests a role mapping closer to the question: **the slot a question word asks for** (place, time, reason, source, manner: the kāraka slots of `PREREG-PANINI-EVA.md`/the wh tables). Truth for each word: `tables/ud-whslots-<code>.json.gz` (52 question adverbs in 13 languages, slot from the word's own Wiktionary gloss). The method **never sees a gloss**; it sees only how the word's clauses are missing something.

## The signature, built from UD cues that every language shares
For a question word w in language L, over L's **train** file: its clauses are the verbs that have w as a dependent (relation advmod). For each cue class c, the **depletion** is 1 - P(the clause has a c-filler | w present) / P(a clause has a c-filler | no question word), where a c-filler is a dependent of the verb (relation obl, nmod or advmod) whose own `Case` is in the class, or, for time, whose relation subtype is `tmod` or whose Case is Tem:
- place: Loc, Ine, Ade, Sup, Sub, Ill, All, Lat, Ter; source: Abl, Ela, Del; means: Ins; time: Tem or `tmod`.
A dimension is **defined** for w only when it can be measured: the expected number of c-fillers among w's clauses, n(w) x P(c-filler | no question word), is at least 5 (the usual expected-count rule; no number of mine). A language with no Case values has no defined dimension for any of its words.

## The transfer
Leave one language out. From the other languages' words, the class centroid per slot (place, time, reason, source, manner including degree) is the mean depletion over the words of that class, per dimension, over the words for which the dimension is defined. A held-out word is assigned the class whose centroid is nearest (squared distance over **its own defined dimensions** only); a word with no defined dimension is **uncovered** and gets no prediction. Reasons and manner have no cue class, so a word is read as one of them when the cue classes are not depleted: their centroids are near zero by construction.
- **Within-language reference:** the same, leaving one *word* out inside L (centroids from L's other words).

## Hypotheses (one run; pooled, since 52 words in 13 languages leaves little per language)
- **T-slots:** the leave-one-language-out accuracy over the covered words is above the 95th percentile of the accuracy under permuted gold labels (1,000 permutations, seeded) **and** above the majority-class baseline (the most frequent slot among the covered words).
- **Reported, not tested:** coverage (covered words / 52, and which languages); per-language accuracy and the confusion of predicted against gold slots; the within-language reference accuracy; which slots are predicted at all.

## Power and what is expected
Only languages with Case values can produce a signature (Czech, Lithuanian, Latvian, Slovak, Slovene, Armenian, Romanian among the 13), so the covered set is probably under half of the 52 words. With a few dozen covered words, only a large effect can be told from chance. I expect T-slots to be **supported only weakly or not at all**, and any support to come from place and time (the two classes with a cue).

## What each outcome means
- Supported: the way a question word's clause leaves a slot unfilled carries across languages through shared case vocabulary, so slot roles learned in some languages find the slots of question words in others, **for languages that mark case**.
- Not supported: either the cue is too coarse (case marks place in Czech and many things in another language) or the transfer fails; the shared-roles claim is not supported by this mapping either.

## Not claimed
Anything about languages without Case; that depletion identifies a kāraka (it identifies which cue class the clause lacks); that the gloss truth is complete (one giver, one reader of it).
