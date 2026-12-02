# PREREG-SCORECARD — one number that must go up: the gap between the cube and a plain description

Origin: a scorecard reported by `opencode.deepseek-v4-pro` (pasted by the owner, 2026-12-02) with three numbers on 21 PUD languages: 0.872 (no-information guess), 0.888 (surface facts), 0.896 (cube). I have not seen its code or method, and the numbers appear nowhere in the repo or the pharos. This preregistration rebuilds the test so that the number has a baseline of zero, a control for the number of features, and an interval. It does not accept or reject the pasted numbers. It is written before any code or run.

## Question
Given the cube-reading of a sentence in language A, how much of the cube-reading of its translation in language B can be predicted beyond what a plain description of the same sentence predicts?

## Data
UD PUD test files for the 21 languages that have them on disk (Bengali, Magahi, Persian, Ukrainian directories are empty and are excluded by that mechanical rule). Sentences are matched by `sent_id` (the same 1000 source sentences in every language; only ids present in both languages of a pair are used). Ordered pairs (A→B), A≠B: 420 pairs. Split by sentence id order: **dev** = first 400 ids (diagnosis and error-finding), **validation** = next 300 (accepting fixes; scored many times, labelled REUSED), **final** = last 300 (read once at the end of a series of fixes; labelled HELD-OUT).

## Readings (two conditions)
- **Gold:** the sentence read from its gold UD annotation. This is the ceiling for the theory.
- **Read:** the sentence read by the canonical reader from its raw `# text` (language's own tokenizer and parser). This is the real pipeline; a language without a held parser is left out of this condition only.
The difference between the two is reader error, the first thing the error-correction loop works on.

## Features
- **Cube C(s):** the sentence's vector of cube counts — the nine kāraka role counts from `karaka-total.mjs` as used in PREREG-PARALLEL (`karakaRows`), plus the gloss-based wh-slot counts (where, when, why, manner...) where the language has a table. (Per-cell operator-by-layer witness counts are added by amendment once a per-sentence extractor exists; this version states exactly what is measured.)
- **Surface S1(s):** token count, and counts of each UPOS.
- **Plain relations S2(s):** S1 plus counts of each UD relation (first part before ':').
- The **target** is C of the translation (every column of the cube vector, columns with no variance in the training part dropped).

## Model and score
Ridge regression (penalty chosen by inner 5-fold on the training sentences, from {0.1, 1, 10, 100}), fit on the training ids of the split and scored on the held ids of that split. Per target column: **R² against the training-mean predictor** (so a no-information guess scores 0 by construction, not 0.87), averaged over columns, then over pairs. Models: M0 mean; M1 = S1; M2 = S2; M3 = C; M4 = S2 + C; M5 = S2 + C shuffled across sentences (the control for adding that many columns).

## Primary quantity
**GAP = R²(M4) − R²(M2)**: what the cube adds beyond plain description, out of sample, in R² points. Secondary: R²(M3) − R²(M1) (cube alone against surface alone), R²(M3) − R²(M2), and the control GAP0 = R²(M5) − R²(M2), which must be ≤ 0 within its interval or the gap is attributed to extra columns, not to the cube.

## Uncertainty
Sentence-level bootstrap (1000 resamples of ids, the same resampled ids in every pair), whole fit repeated; 95% interval on GAP, GAP0 and on GAP − GAP0. Per-language GAP (averaged over the language as source and as target) is also reported with its own interval, so that a gap carried by a few languages is visible.

## Verdicts (no hand-set size threshold: the size is reported, not judged against a number I picked)
- **The cube does work beyond plain relations** if the interval of GAP − GAP0 excludes 0 from above, in the dev split and again in validation.
- **Not supported** otherwise; the number and interval are the starting line either way. The gold and read conditions are reported separately and never merged.
- The pasted figures (0.896 − 0.888 = 0.008) are compared with the gap only as a remark.

## The error-correction loop this scorecard feeds (rules, not runs)
1. On dev, for each cube column and language: the share of target R² lost between gold and read (reader error), and the share of GAP carried by that column. List by size.
2. Find the earliest stage that is wrong for the biggest line (tokenizer, parser, role labelling, wh-slot table, table licence), and fix it there; never patch the cube side to hide a reader error.
3. Each fix is its own commit and its own entry in the shared pharos (`gate.work()`), including refusals. It is accepted only if the validation GAP − GAP0 rises and the paired bootstrap interval of the difference (fix vs. no fix) excludes 0.
4. After a series of accepted fixes, the final split is read once and reported as HELD-OUT. A second reading of final is REUSED and says so.
5. A fix that raises GAP but also raises GAP0, or that adds columns, is not accepted as the cube working better.

## What would count against the project
GAP − GAP0 with an interval containing 0 in validation, in the gold condition: the theory as typed adds nothing measurable beyond plain relations, and no amount of reader repair changes that. If it is positive in gold but not in read, the work is the reader. If it is positive in both, the gap is the thing to raise.

Harness `hypercube/scorecard.mjs`, committed before the run. Result `RESULT-SCORECARD.md/.json`. First run: dev and validation, gold and read, once; final is not read in the first run.

## AMENDMENT 1 (written before any code ran or any number was seen)
Implementation choices that change the text above, all made for cost and none looking at data:
1. **Out-of-sample scoring is exact leave-one-out ridge** (closed form with the hat matrix), not 5-fold. The ridge penalty is chosen per (source language, target language, model, split) from {0.1, 1, 10, 100} by the smallest summed standardised leave-one-out error. Columns are z-scored on the split's sentences (the same for every model).
2. **Sentence set:** only sentence ids readable in every language of the condition are used (so a source's feature matrix does not depend on the pair). Splits are by rank in that sorted common list: dev = first 40%, validation = next 30%, final = last 30% (not read in the first run).
3. **Bootstrap:** 200 resamples (not 1000) of the per-sentence leave-one-out errors, shared across pairs; the model is not refit inside a resample. Intervals are 2.5th and 97.5th percentiles.
4. **Per-language gap** is reported as a point value (mean over pairs where the language is source or target), with the count of languages above 0, not with its own interval.
5. **Cube columns** are the count of each Pāṇini label the role labelling gives a word (`panini`, including the wh-gloss slots where the language has a table) plus one column per wh slot used; the column set is the union over all languages. Plain UD relations are the first part of the relation before ':'.
6. **Read condition:** the language's own held tokenizer and parser (Zenodotus `loadGrammar`) on the raw `# text`; a language without a held parser is out of that condition. Gold and read are never pooled.

## AMENDMENT 2 — repair of the interval method (written after run 1, before run 2)
Run 1 (RESULT-SCORECARD.md): most intervals did not contain their own point estimates. Run 1's point estimates have been seen, so **dev and validation are now REUSED**; the final split stays unread.
1. **Pooled R² per pair:** 1 − (squared leave-one-out errors summed over sentences and all target columns) / (baseline errors summed the same way); then the mean over pairs. No column threshold is introduced. This changes the estimand: columns now weigh by their variance. The ridge penalty is chosen by the same pooled error.
2. **Bootstrap:** 1000 resamples again (pooling makes it cheap); still of leave-one-out errors, no refit.
3. **Two checks that must pass, per condition and split, or no verdict is read.** V1: every reported interval contains its point estimate. V2 (A/A calibration): 20 further independent shuffles of the cube, each compared with the control M5 (true difference zero); at most 3 of the 20 intervals may exclude 0 on either side (at a true 5% rate, 4 or more has probability 0.016).
4. **Verdict rule tightened.** Run 1 showed that GAP − GAP0 alone can be positive while the cube makes prediction worse (read condition), because it only compares the cube with noise columns. "The cube adds beyond plain relations" now needs BOTH the interval of GAP and the interval of GAP − GAP0 to lie above 0, in dev and in validation. This was decided after seeing run 1; it can only make support harder.
Harness `hypercube/scorecard2.mjs`, committed before the run. Result `RESULT-SCORECARD-2.md/.json`.
