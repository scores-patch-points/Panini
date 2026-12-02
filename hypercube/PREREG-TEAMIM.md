# Do the Masoretic accents segment the text the way the syntax does? Preregistration (2026-12-02, written and frozen before any count)

Owner, 2026-12-02: "Yes, preregister it" (the cantillation test, first of the ancient-tradition ideas; critique in the shared pharos, `panini.answer` to the collab entry). The te'amim are a hierarchical segmentation of the Hebrew Bible made by a tradition, not by annotators of a modern scheme and not by the cube. The treebank `UD_Ancient_Hebrew-PTNK` on this disk carries the accent on each word (`Cantillation=` in MISC) and the gold dependency syntax in the same file. So: **is the accents' segmentation a syntactic one, or is it only chant (length and rhythm)?**

## Data
`UD_Ancient_Hebrew-PTNK`, train, dev and test pooled (5,608 verses; nothing is learned, so no split is needed), **minus Psalms, Proverbs and Job** (the poetic accent system has another hierarchy). A sentence is a verse. A **surface word** is a multi-word token (a word with its prefixed particles) or a token with no such parent; the accent of a surface word is the `Cantillation=` value on any of its tokens (the highest-ranked disjunctive if several). The classification of the 25 accent names in the data into disjunctive ranks 1 to 4 (emperor, king, duke, count) and conjunctive is `hypercube/accent-ranks.json`, **sha256 d039b5f6065cc78e21c8562186e7bc23a8b198a1d81a3f902d57e9e3e5d645a7**: from memory of the standard hierarchy, flagged there as unchecked, and frozen here.

## The measure
The **gap** after surface word j (j = 1 to m-1) has a **crossing count** X(j): the number of dependency arcs (gold UD, between syntactic words, root arc excluded) whose two ends lie in different surface words on the two sides of the gap. A low X is a syntactic break (a phrase or clause edge); a high X cuts through a construction. A gap is **disjunctive** if the word before it carries a disjunctive accent.

## Hypotheses (three tests; the family correction makes the level p <= 0.0167 each)
- **H1 (alignment):** the pooled mean X at non-disjunctive gaps minus the pooled mean X at disjunctive gaps is positive (disjunctive gaps are syntactic breaks) and exceeds both nulls:
  - **null A (shuffle):** which gaps are disjunctive is permuted within each verse, keeping their number (1,000 permutations, seeded);
  - **null B (chant):** the same number of disjunctive gaps placed at equal-length chunk boundaries of the verse (positions round(k m / (c+1)) for k = 1..c), which is what a purely length- or rhythm-driven segmentation would do.
  Supported only if the real difference lies above the 98.3rd percentile of null A **and** above the 98.3rd percentile of null B's difference (real alignment to the syntax is better than a length-driven placement).
- **H2 (hierarchy):** among disjunctive gaps, the Spearman correlation between rank (1 emperor to 4 count) and X is positive (higher ranks cut at lower crossing), above the 98.3rd percentile of the correlation under permutation of the rank labels among the disjunctive gaps of each verse.
- **H3 (the central cut):** in a verse with an Etnahta, the percentile of X at the Etnahta gap among the verse's gaps (0 = the lowest crossing) averages below 0.5 and below the 1.7th percentile of the mean percentile of a randomly chosen gap (1,000 draws); and below the mean percentile of the equal-length rule (the Etnahta placed at the middle gap).
- **Reported, not tested:** the mean X by accent name and by rank; the share of disjunctive gaps that are clause or phrase edges by the stricter criterion X = 0 (a gap no arc crosses); the same for conjunctive gaps; the number of verses used.

## What each outcome means
- All three supported: the accents segment the text the way the syntax does and not just by length: an independent, ancient giver of hierarchical segmentation at phrase, clause and verse level, in the layers' own terms, aligned with the parse.
- H1 supported against shuffle but not against the chant null: the accents follow syntax no better than a length rule would; the claim "ancient accents encode syntax" is not supported beyond rhythm.
- None: the accents are not a segmentation of the syntactic structure this treebank records.

## Not claimed
That the accent is a discourse (higher than clause) segmentation: verse end is the sentence end by construction here; that the hierarchy table is right (it is from memory); that the treebank's syntax was built independently of the accents (its provenance is not checked; if its annotators used the accents to decide attachment, some alignment is built in); anything about languages other than Biblical Hebrew, or about the poetic books.
