# Same function roles in different codecs: a test with translation as the giver. Preregistration (2026-12-02, written before any count)

Owner, 2026-12-02: "Preregister it" (the parallel-sentence test proposed after `RESULT-TRANSFER-SLOTS.md`, which had too little power). The question is the owner's: *can this handle every codec being different but having similar function roles?* A translation says the same thing in a different codec. If the kāraka labelling captures **function**, a sentence and its translation should show **the same pattern of roles**, more than two unrelated sentences of the same length do, and more than the plain UD relations alone show.

## Data
UD **PUD** treebanks, TEST file: 25 languages (Arabic, Bengali, Chinese, Czech, English, Finnish, French, Galician, German, Hindi, Icelandic, Indonesian, Italian, Japanese, Korean, Magahi, Persian, Polish, Portuguese, Russian, Spanish, Swedish, Thai, Turkish, Ukrainian), 1,000 sentences each, **the same sentence ids in every language** (checked: the English, Czech and German files start n01001011, n01001013). Gold UD rows; the labeller (`karaka-total.mjs`) is run on the gold parses, so no parser error is in the measure. Marker tables for the language exist for English, German, Italian, Russian, Polish, Swedish, Turkish, Indonesian and Chinese (9 of the 25); for the others the labeller reads the relation and the Case feature only.

## Vectors
For each sentence and language, over the rows the labeller gives one of the nine kāraka labels (kartṛ, karman, karaṇa, sampradāna, apādāna, adhikaraṇa, kāla, hetu, prayojana):
- **K (the roles):** the vector of counts of each kāraka label.
- **U (the plain relations, the baseline):** the vector of counts of the UD base relation of the **same rows** (nsubj, obj, iobj, obl, nmod, advcl, ccomp, xcomp, and so on).
A sentence with an all-zero vector in either language of a pair is left out of that pair.

## Agreement and its null
For a language pair (L1, L2) and a space S in {K, U}: **agreement** = the mean cosine similarity between the S-vectors of each aligned sentence pair. **Null:** the same, with L2's sentences re-paired at random **within bins of equal length** (L1's sentence length in tokens, in deciles), so that agreement above the null cannot be a length effect (longer sentences have more of everything). 200 re-pairings per language pair, seeded. **Margin_S(L1, L2)** = real agreement minus the mean of the null. A language's margin is its mean over its 24 pairs.

## Hypotheses (two tests, so p <= 0.025 each; one run, no tuning)
- **P-roles:** Margin_K(L) is above its null (the 95th percentile of the re-pairings, averaged over the language's pairs) for at least **18 of the 25 languages** (sign test p <= 0.025 over 25: p = 0.0216 at 18; 17 would be 0.054). An earlier line of this file said 22; that was a miswritten number, corrected here before any count.
- **P-function:** Margin_K(L) > Margin_U(L), the roles agree across translations **more than the plain relations do**, for at least 18 of the 25 languages (and for the 9 with a marker table, 8 of 9, p = 0.0195, reported). This is the discriminating test: the UD relations are already near-translation-invariant, so P-roles alone would hold for them too.
- **Reported:** the same for the 9 languages that have a marker table and the 16 that do not (where K and U are nearly the same set of facts, K ≈ U is expected); margin per language and per pair; the roles whose counts agree most and least across translations.

## Prediction made before the run
P-roles supported; **P-function not supported** overall (for languages without a marker table K is almost U), with a possible difference among the 9 that have one. The run can prove this wrong in either direction.

## What each outcome means
- P-function supported: the kāraka labelling carries function across codecs beyond what the UD relation vocabulary already shares: the "similar function roles" half of the owner's question holds on this evidence.
- P-roles supported, P-function not: the roles agree across translations, but no more than the relations they were derived from; no support for function over form.
- Neither: the labelling does not carry across codecs in news text.

## Not claimed
That agreement of counts is agreement of roles (a sentence with the right number of oblique roles and the wrong ones agrees); that news translations are literal (they are professional translations and vary); that the gold UD annotation of each language is equally careful; that these 25 languages stand for others.

## Amendment 2026-12-02, before any count: 21 languages, not 25
Four of the 25 PUD directories (Bengali, Magahi, Persian, Ukrainian) contain no data files on this disk, so the test is **21 languages** (Arabic, Chinese, Czech, English, Finnish, French, Galician, German, Hindi, Icelandic, Indonesian, Italian, Japanese, Korean, Polish, Portuguese, Russian, Spanish, Swedish, Thai, Turkish), 20 partners each. The bar for P-roles and P-function becomes the smallest count with sign-test p <= 0.025 over 21: **16 of 21** (p = 0.0133; 15 would be p = 0.0392). The 9 marker-table languages (English, German, Italian, Russian, Polish, Swedish, Turkish, Indonesian, Chinese) are all among the 21; their bar is 8 of 9 (p = 0.0195). The harness skips a directory with no data and prints the bar it computes; any other statement of 25 above is superseded.
