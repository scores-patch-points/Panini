# Preregistration: embedding ablation with an embedding model

Written 16 Dec 2026, before the embedder has seen any treebank sentence.

## Why this exists

The pitch was embedding ablation: take something out of a sentence, embed it with and without, and see whether what moved smells of a slot. It has to be fast enough to run on demand. The prompt that `PREREG-EMBEDDING-ABLATION.md` answered specified hidden states of 1.4 to 1.7B language models, which is a different and much slower experiment. The owner stopped that line on 16 Dec. It reached a rehearsal on the fresh split only and never read held-out.

## Material

- Embedder: `nomic-embed-text` through local Ollama, prefix `classification: `. It is mostly English; anything outside English is weaker evidence for a negative.
- First run: UD English-EWT and UD Catalan-AnCora (Catalan marks both future and conditional). Splits are UD's: dev = train, fresh = dev, held-out = test, read once by a committed script.
- Contrasts and pairing are those of `embedding-ablation.py` (same lemma and UPOS, one + token and one - token). Up to 100 pairs per cell per split, seed 0 (100 is typed in: a typed gap, chosen for runtime). Unreached below 8 pairs.

## Four readings of every item

1. **ablation**: e(sentence) - e(sentence with the marked word taken out). This is the pitch.
2. **hole**: e(sentence with the marked word taken out). This is the harder claim: the mark is gone, so anything found is smelled from what is left.
3. **sentence**: e(sentence), untouched. A baseline.
4. **word**: e(the marked word alone). The boring explanation. The 29 Nov ablation on roles found most of the delta was the removed words' own content.

## Test

Per language, contrast and reading: direction = mean(+) - mean(-) on dev, scored by AUC on the evaluation split. It is a **smell** when the AUC exceeds both the maximum of 200 AUCs with evaluation labels swapped within pairs and 0.5 plus the maximum |AUC - 0.5| of 200 random directions. 200 is a typed gap.

## The cube question

In Catalan, both directions of transfer between `tense_past_fut` and `mood_ind_cnd` (both placed on possible/actual, + = actual), and from `tense_pres_fut` to `mood_ind_cnd`, per reading. **For** the shared axis: the oriented AUC is a smell by the rule above and is further above 0.5 than the same target scored by the directions of `number_verb` and `person_3_2` in either orientation. **Against**: it was run and is not.

## Verdicts

Per cell: **smell in the hole**, **smell only with the word present**, **no smell**, **unreached**. None of these is more than smell (rule 12): an embedding nominates and a mark or gold annotation closes.

## Predictions that can fail

- H1. Number smells in the ablation reading in English.
- H2. For most cells the word alone does as well as the ablation reading or better.
- H3. Fewer than half the reached cells smell in the hole.
- H4. The cube question comes back against in the hole.
