# Preregistration: one deletion measure, three sizes

Written 16 Dec 2026, after `RESULT-CUBE-DVANDVA.json` (dvandvas more balanced than tatpuruṣas under embedding ablation, stratified AUC 0.571). No clause or phrase has been scored with this measure. The SaCTI train file has never been ablated.

## Question

Is it one thing from the sentence to the inside of a word? The test: the **same measure, in the same direction, with nothing fitted**, separates alongside from within at all three sizes.

## Measure, unchanged from the dvandva run

Embed (bge-m3) the sentence with both units, without unit A, and without unit B. dA, dB are the cosine distances from the first. **Balance** = min(dA, dB) / max(dA, dB). Prediction everywhere: **alongside is more balanced.** Comparison is stratified AUC within ten bins of the units' character-length ratio.

## Material

| Size | Alongside | Within | Source |
|---|---|---|---|
| Sentences | verb + verb `conj` | verb + verb `advcl` or `ccomp` | UD test files |
| Phrases | noun + noun `conj` | noun + noun `nmod` | UD test files |
| Words | dvandva | tatpuruṣa | SaCTI **train** file (the test file is spent) |

- UD languages, fixed now because their test files are on disk: English-EWT, German-GSD, Chinese-GSD, Turkish-BOUN, Hindi-HDTB, Finnish-TDT, Persian-Seraji, Indonesian-GSD, Korean-Kaist.
- Unit B is the dependent's subtree. Unit A is the head's subtree without any `conj`, `advcl`, `ccomp` (sentences) or `conj`, `nmod` (phrases) dependents of the head. **The joining words are removed from all three texts**: `cc`, `mark`, `case` children of either unit's head, and all punctuation, so *and*, *because* and *'s* cannot be read. The rest of the sentence stays as context. Sentences over 60 words are skipped.
- Up to 200 pairs a side per language and size, fixed seed; a language counts for a size with at least 60 a side. Compounds: up to 600 dvandvas and 1,200 tatpuruṣas.
- These UD test files have been read by earlier runs for other measures. This measure has not seen them.

## Predictions that can fail

For sentences and for phrases: mean stratified AUC over languages, 95% interval bootstrapped over languages (2,000 draws), and the largest mean of 1,000 runs with labels shuffled within language and bin. For words: stratified AUC, interval bootstrapped over compounds, same shuffle.

- H1. **Sentences**: interval wholly above 0.5 and mean above the shuffled maximum.
- H2. **Phrases**: the same.
- H3. **Words**, a replication on unused data: the same.

## Verdict

All three: *one measure from the sentence to the inside of the word.* Otherwise the sizes that pass are named and the claim stops there. A size that comes out reliably below 0.5 is reported as reversed. Length ratio alone is printed beside each, as is how many languages are above 0.5.

A pass would not show that the direction in embedding space is the same at each size, only that one measurement separates them.
