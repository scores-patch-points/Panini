# Result: do translations show the same pattern of roles? (2026-12-02, one run; PREREG-PARALLEL.md amended before any count, harness 0f8f32c)

21 UD PUD languages with data (Bengali, Magahi, Persian and Ukrainian are empty here), 1,000 aligned sentences each, gold UD rows labelled by the kāraka labeller. Agreement = mean cosine of the per-sentence role vectors of a sentence and its translation; null = the same with sentences re-paired at random within equal-length deciles (200 re-pairings per pair). Raw: `RESULT-PARALLEL.json`.

| | result | bar | verdict |
|---|---|---|---|
| **P-roles:** a sentence and its translation agree on the pattern of kāraka roles above the length-matched null | **21 of 21** languages (and 99.3% of the 420 language pairs, on average per language) | 16 of 21 | **supported** |
| **P-function:** the roles agree **more** than the plain UD relations of the same rows do | **0 of 21** languages; mean margin 0.064 for the roles against **0.092** for the relations | 16 of 21 | **not supported** |
| the 9 languages with a marker table | roles above null 9 of 9; roles beat relations **0 of 9** | 8 of 9 | not supported |
| the 12 without | roles above null 12 of 12; roles beat relations 0 of 12 | | |

Per language the margin of the roles ranges from 0.037 (Hindi) to 0.086 (Portuguese), with Thai and Japanese near the bottom and Romance languages at the top; the margin of the relations from 0.058 to 0.123.

## Reading it
- **My prediction held:** P-roles supported, P-function not.
- **The roles are translation-invariant.** Across 21 languages of very different codecs (Romance, Slavic, Germanic, Finnic, Semitic, Sinitic, Japanese, Korean, Thai, Hindi, Turkish, Indonesian, Icelandic), a sentence and its translation show the same pattern of kāraka roles far above chance for sentences of the same length: this is the strongest cross-language evidence in the work so far that the roles are about function and not about form. It is also true of the plain relations, which is the point of P-function.
- **The roles are no more translation-invariant than the relations they are read from.** Even the 9 languages that have a marker table (where the labeller adds the adposition's contribution) do not beat their relations. The comparison is not tidy: the roles are a coarser vector (nine dimensions; several UD relations collapse into one role) than the relations (about 15), so the roles lose information the relations carry, which lowers the margin; this run cannot say how much of the gap is that and how much is the labelling. It does say there is no evidence here that the labelling adds function beyond the vocabulary UD already shares across languages.
- **For the owner's question** ("every codec different, similar function roles"): on this evidence yes for the roles as such, in 21 codecs; but the claim that the kāraka labelling is what captures it is not supported over plain UD relations.
- **Not shown:** that agreement of counts is agreement of roles (a sentence with the right number of oblique roles and the wrong ones agrees); that news translation is literal; that results for the missing four languages would match; that gold UD annotation is equally careful across languages (the margin ranking may partly reflect annotation style: the Romance treebanks are annotated alike).
