# Preregistration: signatures of the cubical positions by embedding ablation

Written 16 Dec 2026, before any model has seen any probe. Task: `PROMPT-EMBEDDING-ABLATION.md`. Code read at `origin/main` `07ddb59`; table under test `tables/marker-translation.json`, sha256 `82003fc96addff59cc9931a0369700ccefee8d7881654a7127c9449e0fcff658` (it includes the candidate placements merged in #28).

What had been looked at when this was written: label counts per treebank and split (no model), the table, `FALSIFY-PLACEMENTS.md`, the archive index and its two earlier embedding reports on roles. No hidden state, no logit.

## 0. A limit of the task as posed, and what is added for it

Tests 1 to 5 of the prompt (separable, causal, specific, transfers, survives confounds) ask whether *a contrast between two UD values* has a signature. Any real grammatical feature can pass them, including `Voice`, which has no placement on any axis. **Passing 1 to 5 is therefore evidence that the mark is represented, and no evidence that it sits on the axis the table puts it on.** So a sixth test, **P (placement)**, is registered, and no placement can be "for" without it. The unplaced contrasts are run through 1 to 5 as positive controls of this point.

## 1. Material

- Models, handed in by path: Qwen2.5-Coder-1.5B, SmolLM2-1.7B, pythia-1.4b (three tokenisers). Tests 1, 4, 5, P in all three; tests 2, 3 (causal) in Qwen2.5-Coder-1.5B and pythia-1.4b.
- Treebanks, from `UD_TREEBANKS`: English-EWT, German-GSD (Germanic); Catalan-AnCora (Romance); Polish-PDB, Russian-Taiga, Slovenian-SSJ (Slavic); Latvian-LVTB (Baltic); Finnish-TDT, Estonian-EDT (Finnic); Turkish-Kenet (Turkic). **Family** for test 4 means Indo-European, Uralic or Turkic. Branch-to-branch transfer inside Indo-European is reported and does not satisfy test 4.
- Splits are UD's own. **dev** = UD train files (signatures and every fitted quantity). **fresh** = UD dev files (choice of layer, shake-out of the code). **held-out** = UD test files (every verdict; run once, after the code is frozen in a commit). UD text may be in the models' training data; that exposure is not controlled.
- File hashes of every conllu file read are written into the result.

## 2. Contrasts (positive pole first)

| id | UPOS | + | − | what it bears on |
|---|---|---|---|---|
| tense_past_fut | VERB, AUX | Tense=Past | Tense=Fut | possible/actual |
| tense_pres_fut | VERB, AUX | Tense=Pres | Tense=Fut | possible/actual |
| mood_ind_cnd | VERB, AUX | Mood=Ind | Mood=Cnd | possible/actual |
| mood_ind_sub | VERB, AUX | Mood=Ind | Mood=Sub | possible/actual |
| mood_ind_imp | VERB, AUX | Mood=Ind | Mood=Imp | possible/actual, or no axis (two candidates) |
| mood_ind_pot | VERB, AUX | Mood=Ind | Mood=Pot | possible/actual |
| aspect_perf_prosp | VERB, AUX | Aspect=Perf | Aspect=Prosp | possible/actual |
| aspect_hab_perf | VERB, AUX | Aspect=Hab | Aspect=Perf | one/many (Hab), Pattern grain |
| number_verb | VERB, AUX | Number=Plur | Number=Sing | one/many |
| number_noun | NOUN | Number=Plur | Number=Sing | one/many |
| person_3_1 | VERB, AUX, PRON | Person=3 | Person=1 | inside/outside, or no axis |
| evident_nfh_fh | VERB, AUX | Evident=Nfh | Evident=Fh | inside/outside, or possible/actual (Fh actual) |
| clusivity_ex_in | any | Clusivity=Ex | Clusivity=In | inside/outside; expected unreachable |
| case_nom_acc | NOUN | Case=Nom | Case=Acc | agent against object: small-cube Server/Operand; middle-cube (+,+)/(−,−), or slot only |
| case_dat_nom | NOUN | Case=Dat | Case=Nom | recipient: big cube CON×Figure; middle (outside, possible), or slot only |
| case_abl_nom | NOUN | Case=Abl | Case=Nom | source: big cube SEG×Figure |
| case_ins_nom | NOUN | Case=Ins | Case=Nom | instrument: operator CON; middle (outside, actual), or slot only |
| case_loc_nom | NOUN | Case=Loc | Case=Nom | locus: no placement |
| voice_pass_act | VERB, AUX | Voice=Pass | Voice=Act | **unplaced control** |
| polarity_neg_pos | VERB, AUX | Polarity=Neg | Polarity=Pos | **unplaced control** |
| definite_def_ind | NOUN, DET | Definite=Def | Definite=Ind | **unplaced control** |
| person_3_2 | VERB, AUX, PRON | Person=3 | Person=2 | **unplaced control** (Person=2 is open) |
| number_dual_sing | NOUN, VERB, AUX | Number=Dual | Number=Sing | **unplaced control** (Dual is open) |

The case-to-role step is itself unmeasured (rules cited from memory in `marker-layers.mjs`), so a role result is at most "smell only" for the role.

## 3. Probes

For a contrast, language and split: tokens with the UPOS and either value. A **pair** is one + token and one − token with the same lemma and UPOS; among the candidates, identical remaining FEATS is preferred, then nearest sentence length. Same lemma fixes lemma frequency. No token is used twice. At most 300 pairs on dev, 150 on fresh and on held-out, drawn with seed 0. The share of pairs with identical remaining FEATS is reported. No sentence is generated or edited.

A cell (contrast × language) is **unreached** below 8 pairs on dev or on held-out: 8 is the smallest n with 2^n above the 200 null draws, so below it the permutation null cannot resolve the registered percentile.

**Same-string twin.** Every pair's sentences are also entered under the opposite label. A frozen model never sees the label, so the twin states must be identical and the twin AUC exactly 0.5. This checks the pipeline for label leakage and nothing more; a failure voids the run.

## 4. Signature

Hidden state at the last subword of the marked token, at nine depths (0, 1/8, …, 1 of the layer count; 0 is the embedding output and is never eligible for selection). Also at the last subword of the clause head, **only for items whose head is at or after the marked token**: these are causal models, and a head that precedes its mark cannot contain it. Signature = mean(+) − mean(−) on dev. The layer is the one with the highest AUC on fresh (on a 5-fold split of dev when fresh has under 8 pairs), per model and cell, fixed before held-out.

## 5. Tests and what sinks each

Lines are drawn from nulls: a statistic **passes** when it exceeds the maximum of its 200 null draws. 200 draws and 10 seeds are the task's numbers; they are a typed gap, not a derivation.

1. **Separable.** Held-out AUC of the projection on the dev signature, against (a) 200 refits with dev labels swapped within pairs and (b) |AUC − 0.5| of 200 random directions. Run under 10 seeds (bootstrap of dev pairs, fresh null draws). Sunk if any seed fails to exceed either null.
2. **Causal.** Probe: a carrier token i with value v and a later token j in the same gold sentence with the same feature and value, linked by one dependency arc in either direction, where a same-lemma, same-UPOS form differing only in that feature is attested in UD train. Margin = log p(gold form of j) − log p(other form), given the true prefix. Intervention: mean projection of the signature out of the selected layer's output, at every position from i up to j (not past it). Effect = mean drop in margin over probes. Null: 200 random unit directions (20 per seed, 10 seeds), each rescaled at every position to remove the same norm the signature removed. Sunk if any draw reaches the observed effect (the run may stop there, the outcome being decided). Plain random projection is reported beside it, without a verdict. No probe set of 8 or more: **untested**, not failed. At most 32 probes per cell.
3. **Specific.** For each cell that passes 2, the same ablation on the probe sets of the same language's *other features*. Sunk if |shift| on any of them exceeds the maximum |shift| of 200 norm-matched random directions on that set. A failure has a registered alternative explanation: two features sharing directions in superposition (Elhage et al. 2022, known here from a summary) rather than one axis.
4. **Transfers.** The dev signature of the same contrast and model from a language of another family, both sides centred on their own language's dev mean, at the source's selected depth. Passes if the number of cross-family ordered pairs beating their own permutation null exceeds the maximum of that count over 200 joint label permutations. No partner in another family: **untested**.
5. **Survives confounds.** (a) Regress log form frequency (UD train), sentence length, relative position and subword count out of the states (coefficients from dev), refit, held-out AUC against the permutation null; (b) held-out AUC on pairs where neither surface form occurs in the dev pairs, against the same null, when 8 such pairs exist. Sunk if (a) fails or if (b) is available and fails. Language identity cannot drive a within-language contrast; for transfer it is removed by the centring.

**P. Placement.** For a contrast c placed on axis A with sign s, and every other contrast c′ *of a different UD feature* placed on A, in the same language and model: held-out AUC of c's dev signature on c′'s poles, oriented so that the table predicts above 0.5, against c's permutation null. Reported per candidate placement, not per row.
- **for**: at least one c′ tested, the oriented AUC passes in the majority of tested (c′, language) cells, and that count exceeds the count reached by the unplaced control signatures applied to the same c′ sets (maximum over the controls, as a rate).
- **against**: tested and not for. An oriented AUC below the null minimum (the opposite sign) is reported as such.
- **untested**: no c′ exists in any language.
- "No axis" and "slot only" candidates predict that P fails for every axis they could be tried on; they are reported as *consistent* or *inconsistent* with that, never as for.
- Person and Evident are placed on the same axis, so they are each other's only c′ for inside/outside, and they co-occur only in Turkish and Latvian here.

**Same direction.** For every pair of contrasts of different features in a language: |cosine| of their dev signatures under the raw inner product and under the causal inner product (Park et al. 2023: whitened by the covariance of the unembedding rows, known here from a summary). "Indistinguishable" if it reaches the 2.5th percentile of the split-half self-cosine (200 halvings) of both contrasts.

## 6. Verdicts

Per placement candidate and per model, then overall:
- **for**: 1, 2, 3, 4, 5 and P pass, in at least two models with different tokenisers.
- **against**: any of 1, 2, 3, 5 or P was run with enough material and failed in both causal models (for 1, 5, P: in at least two models), or 4 was tested and failed. The failing test is named.
- **smell only**: separable, nothing run has sunk it, and at least one test is untested. The missing witness is named.
- **unreached**: no cell had the material.

## 7. The other questions

- **Eight corners.** Verbs with Person ∈ {1,3} × Number ∈ {Sing,Plur} × {Mood=Ind,Tense=Pres | Mood=Cnd}, in each language with 8 dev and 8 held-out tokens in every corner. Statistic: reduction in held-out squared error of the eight-mean model over the additive three-axis model (both fit on dev). Null: 200 Freedman-Lane permutations of the additive residuals on dev. Passing = an interaction the cube does not have.
- **Nesting.** 2×2 designs over two slots, same statistic (saturated against additive). Conflicting: {Mood=Ind, Mood=Cnd or Sub} × {Tense=Pres, Tense=Past} where the minus mood is attested in both tenses. Non-conflicting: {Ind} with {Tense Pres/Past} × {Number Sing/Plur}. Which atom wins in `Ind|Fut`: position t of the held-out Ind-Fut mean on the dev axis Cnd (t=0) to Ind-Pres (t=1), with a 200-draw bootstrap interval; wholly above 0.5 = mood wins, wholly below = tense wins, straddling = neither.
- **The unmarked slot.** VERB tokens with no Tense and no Mood value, reported separately by VerbForm (and the empty tuple where 8 occur), after printing each language's FEATS distribution for them as the paradigm check. Position t on each possible/actual signature (0 = − pole, 1 = + pole), bootstrap interval. **Control: NOUN tokens on the same axis**, for which tense and mood do not arise. "Between" counts for the open state only if the unmarked interval lies inside (0,1) *and* does not overlap the noun control's interval; otherwise "between" is what an irrelevant token does and supports nothing. At a pole = the interval contains 0 or 1 and excludes 0.5. Smell only either way.
- **Carriers.** (a) Word: Mood=Ind verbs with an `advmod` child whose gold lemma means "perhaps" in that language, against same-lemma Mood=Ind verbs without, measured at the sentence's last token, on the same language's mood_ind_cnd signature (fit at the last token on dev), against 200 label permutations; a control adverb list of matched train frequency is run identically. The lemma lists are typed by hand and are a typed gap (rule 14). (b) Construction: English nouns, which carry no case. The case_nom_acc signature from Finnish, Estonian, Polish, Russian and Turkish applied, centred, to nsubj against obj, and then to nsubj against nsubj:pass. The second is the test: a passive subject keeps the subject's position and takes the object's role. Carrying over on the first and not the second is position, not role. (c) Default and omission are not reached by this design.

## 8. Predictions that can fail

- H1. number_verb and number_noun pass test 1 in most reached cells, in all three models.
- H2. P **fails** for person_3_1 as inside/outside and for evident_nfh_fh as inside/outside. (The table's author names these the weakest.)
- H3. P **fails** for case_nom_acc on both middle-cube axes (roles are slots).
- H4. P for mood_ind_imp as possible/actual does worse than P for mood_ind_cnd.
- H5. P **passes** between tense_past_fut and mood_ind_cnd. This is the cube's best chance; if it fails, possible/actual as one axis shared by tense and mood is sunk in these models.
- H6. Unplaced controls pass test 1 at about the rate the placed contrasts do (the point of section 0).
- H7. Cross-language transfer AUC falls as the number of values the feature takes in UD grows (Stańczak et al. 2022, known here from a summary). Reported as a rank correlation against 200 permutations; descriptive, no verdict depends on it.

## 9. Changes after this commit

Code bugs found on dev or fresh are fixed and listed in the result under "Deviations". A change to a contrast, a probe rule, a test or a line after held-out has been read is not made; a follow-up gets a new preregistration.
