# Result: do independent breaks in the text follow the syntax, in many languages? (2026-12-02, one run; PREREG-PUNCTUATION.md at 7b1ab9f with the mark table frozen at sha256 7ef1bc28…, harness ce14c57)

38 treebanks (test split, dev when none); the language is **eligible** if it has at least 500 marked gaps in that split (a typed-in minimum named in the preregistration): **22 of 38 are eligible** (25,781 marked gaps among 335,278). Raw: `RESULT-PUNCTUATION.json`. Sign-test bar at p <= 0.0167 for 22 languages: **17 of 22**.

| test | languages passing | verdict |
|---|---|---|
| **H1, alignment:** marks sit at gaps cut by fewer dependency arcs, above both the shuffled and the equal-length null | **21 of 22** (above the shuffle in 21 and above the length null in 21) | **supported** |
| **H2, hierarchy:** weaker marks (comma against colon or dash against full stop) cut at more arcs, above its null | **15 of 22** | **not supported** (bar 17) |
| **H3, the strongest break:** the strongest mark in a sentence is among its cheapest cuts, above random and the middle-gap rule | **20 of 22** | **supported** |

Median effect in H1: marked gaps are cut by **0.81 fewer arcs** than unmarked ones (the shuffle's 98th percentile is -0.04; equal-length placement -0.32). For comparison the Hebrew accents gave +0.85. H2's median rank correlation is +0.09 (Hebrew accents +0.395). The one language that fails H1 is Korean (D = -0.77); H2 fails in Czech, Welsh, Finnish, Armenian, Kazakh, Korean and Slovak (negative in Slovak); H3 fails in Korean and Slovak. Languages not eligible (marks under 500 in the test split): Afrikaans, Scottish Gaelic, Irish, Manx, Haitian, Kyrgyz, Komi, Marathi, Maltese, Naija, Sanskrit (none), Skolt Sami, Telugu (16), Thai (6), Shanghainese, Yiddish.

## Reading it
- **The general claim holds across languages, for the existence of an alignment.** Writers' punctuation, in 21 of 22 languages and across many families (Romance, Slavic, Germanic, Baltic, Finnic, Armenian, Georgian, Kazakh, Indonesian, Wolof, Welsh, Low German), sits at syntactic breaks: far above chance and far above a length rule. Together with the Hebrew accents this supports reading the effect as a property of how texts are broken, not of one tradition.
- **The rank order is the part that is not general.** The Hebrew accents order their breaks by strength in step with the syntax (ρ = +0.395); punctuation does so weakly (median +0.09) and fails the preregistered bar in 7 of 22. That fits the conventions: a comma and a colon are placed by habit and style more than by structure, while the accent hierarchy was designed as a syntactic one.
- **Korean is the one failure on alignment** and also fails the other two; the prediction listed uneven conventions as a risk, and Korean's treebank (word-level eojeol units) cuts differently from the others.
- **A weakness of my own plan.** The 500-mark minimum removed 16 of the 38 languages, mostly small treebanks whose test file is short; the conclusions are for the 22, not the 38. Punctuation is also not independent of the annotators in the way the accents may be (UD annotators see it and attach it by convention), so a pass is weaker evidence of independent segmentation than the accent result.
