# PREREG-PREDICTION-GRAINS — do Ground, Figure and Pattern separate at word, phrase and clause boundaries in a raw-text predictor?

Source of the idea: `opencode.deepseek-v4-pro`, pharos entries of 2026-12-02 05:05Z and 05:09Z (grains as prior, surprise, posterior of a predictive model; layers open-ended). Written before any code or run. This preregistration tests only the grain claim at three layers. It does not test the layer count (the syllable and paragraph edges are a separate test) and it does not test the nine operators.

## Standing rule kept
The model is an instrument that measures; it does not judge sameness or adopt anything. Boundaries come from the gold treebank annotation. The model nominates nothing; the claims are about whether its numbers move at gold boundaries more than at matched random positions.

## Instrument
A character n-gram predictor, order 6, interpolated absolute discounting (discount 0.75, lower orders back-off, add-one floor over the training alphabet plus one unseen symbol), trained per language on the raw `# text` lines of that treebank's train split, applied to the test split (dev if no test). No tokenisation, no labels. Order 4 is run as robustness (below). Both orders are fixed here and not tuned.

Three numbers per character position t (bits):
- **Ground G_t** = entropy of the predictive distribution before x_t is seen.
- **Figure F_t** = −log2 P(x_t | context).
- **Pattern S_t** = Jensen–Shannon divergence between the next-position distribution P_{t+1} (context includes x_t) and the same model's P⁻_{t+1} with x_t deleted from the context: how much the actual symbol shifted what is predicted next.

## Gold boundaries (from the treebank, aligned to characters through `# text`)
- **word-start:** first character of a word that follows a space (words aligned by offset; a language qualifies only if ≥95% of test words align to a space-delimited unit — this excludes languages that do not mark words by spaces, mechanically).
- **phrase-start:** the first character of the leftmost word of the subtree of any non-root dependent whose subtree has ≥2 words and relation not in {punct, conj, parataxis, ccomp, xcomp, advcl, acl, csubj} (the clause relations belong to the next layer).
- **clause-start:** the first character of the leftmost word of the subtree of a dependent with relation in {ccomp, xcomp, advcl, acl, csubj, parataxis, conj-of-a-verb}. The sentence's first character is excluded from every layer (no context).
- **unit-end:** the last character of a unit of the same kinds, immediately before the boundary.
- A character may belong to several layers; each layer is tested on its own positions against its own control.

## Control (for every layer, every language)
1000 draws of the same number of positions as that layer has, chosen at random among word-start positions (for phrase-start and clause-start) or among all positions after the first (for word-start), preserving the matched class: word-start boundaries are compared with word-internal characters (non-start letters). A layer's per-language statistic is mean(F at layer-start) − mean(F at control), judged against the 1000 draws (one-sided p ≤ 0.025 counts as separating in that language).

## Hypotheses (family of 7; each bar is one-sided binomial p ≤ 0.05/7 ≈ 0.0071 against 0.5 across qualifying languages)
- **H1w, H1p, H1c — Figure.** F at layer-start exceeds the control in a majority of qualifying languages, for word, phrase, clause (three tests).
- **H2 — order.** In a majority of qualifying languages, mean F(clause-start) > mean F(phrase-start) > mean F(word-start) (surprise rises with layer).
- **H3w, H3p, H3c — Pattern.** S at unit-end exceeds the control (unit-internal, non-final word-end characters for word; matched random positions for the others) in a majority of qualifying languages, for the three layers.
- Ground is reported, not scored: G is reported at layer-start and at the control, because the claim that Ground (ambient field) is the quiet side is the one least pinned down; it enters no bar. It is described afterwards as exploratory.
- **H4 — the three numbers are not one number.** Mean Spearman |ρ| between F and S across positions is below 0.9 and between G and F below 0.9, in every qualifying language. Failing H4 voids H3 (Pattern would then be Figure under another name).

A language qualifies if it passes the word-alignment test and has ≥200 clause-start positions in its test split. At least 15 qualifying languages are required for any verdict; fewer is "not testable".

## Robustness (reported, not scored)
The order-4 run: if the sign of H1 (any layer) flips in more than 25% of qualifying languages, H1 is reported as fragile with respect to model order.

## What would count against the idea
H1 not supported at word (the most basic claim: new words are more surprising than word-internal characters) would show the instrument cannot see even the easiest boundary, and the other results are then not read. H1 supported but H3 not: Figure moves at boundaries, Pattern does not, so only one of the three grains is visible to a predictor.

Harness `hypercube/prediction-grains.mjs`, committed before the run. Result `RESULT-PREDICTION-GRAINS.md/.json`. One run.
