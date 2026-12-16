# Prompt: find the signature of every cubical position by embedding ablation, and the evidence for and against every slot

Written 16 Dec 2026 to be pasted into a Claude Code session on a machine that has the models and the treebanks. Nothing in it has been run.
The point of the experiment: a parser is fragile (it fails when the marks fail, and the marks are missing in much of language). An embedding may let us *smell* structure where no mark is written. Panini's rule 12 says what smell is allowed to be: nearness only. It nominates where to look; it never gives a verdict, a yes or no, or a role. So everything below ends in one of two places: a witness closed it (a mark, gold annotation, or a causal test), or it is recorded as "smell only" with the witness it still needs.

Paste everything below the line.

---

You are working in a checkout of `scores-patch-points/Panini`. Read `CLAUDE.md` first and obey it; rules 6, 7, 11, 12, 13, 14 and 15 bear on this task. Work from `origin/main` and say which commit you read.

## What exists

- `tables/marker-translation.json` (read `reading/marker-translation.mjs` for how it is built). Its rows are every marker Universal Dependencies and UniMorph name, with a cube placement where one has been made. Every placement is a **typed gap**: a guess by a person, not a measurement. Each axis on a row is `marked` or `open`. `open` is the base state: an unmarked slot holds every position at once, and a mark only narrows it. A figure typed from no mark can also be `inferred`, with a carrier and a rule (`reading/marker-typing.mjs`).
- The three cubes: the small cube (slots Server (+1), Operand (−1), Pattern (√2)); the middle cube, 2×2×2 over inside/outside, possible/actual, one/many (8 corners); the big cube, 9 operators × 3 grains (27). A holocube position is a place in all three.
- `tables/ud-featctx-*.json.gz`: 38 languages' verbal markers, with the nested tuples (`VerbForm|Mood|Tense|Voice|Aspect`). 322 of 41,580 possible tuples occur; 223 of those in one language only. The attested set is a floor.
- Treebanks and models are handed in, never defaulted: `UD_TREEBANKS` (the folder of UD treebanks), and the model paths by argument. Models already used in this body of work: Qwen2.5-Coder-1.5B, SmolLM2-1.7B, pythia-1.4b. Use at least two with different tokenisers.

## The experiment

Register it first. Write `hypercube/PREREG-EMBEDDING-ABLATION.md` with the hypotheses, the splits (dev, fresh, held-out), the nulls and what would sink each claim, **before any model sees a probe**, commit it, and quote its commit in every result (rules 6 and 7). Never hand-set a threshold: every line is drawn from a null or derived from the material (rule 13). Where one cannot be, declare it a typed gap.

### 1. Probes, from gold and never generated
Build minimal pairs from the UD treebanks and the verbal tables: the same frame with one mark changed (Past against Future, Singular against Plural, Indicative against Conditional, Active against Passive, first against third person, and so on for every mark in the table that has a placement). Match on lemma frequency and sentence length. Include a same-string twin for every pair (the identical sentence under a different label) so a signature cannot be a property of the label.

### 2. The signature of a position
For each axis pole and each of the 8 middle-cube corners: take hidden states at the marked token, and at the clause's head, over many layers. The signature is the difference of means between the poles, found on the dev split. Do the same for the big cube's 27 cells and the three small-cube slots wherever the table places a mark there (few do: say so, and list the cells nothing reaches).

### 3. Evidence for a slot, and evidence against
A position has evidence **for** it only if all of these hold on the held-out split, against nulls (permuted labels, random directions of equal norm, 200 draws, 10 seeds, as this repository does):
1. **Separable**: the signature separates the poles above the null.
2. **Causal**: removing the signature from the hidden states (use Mean Projection or LEACE; not iterative nullspace projection alone, which adds random modifications; see `PRIOR-ART-MARKERS.md`) changes the model's prediction on an axis-specific held-out probe (the logit shift on continuations that depend on the axis) more than removing a random direction of equal norm does. Judge by behaviour: erasing a probe's accuracy can leave behaviour unchanged.
3. **Specific**: ablating the signature of axis X moves axis Y's probe no more than the null does.
4. **Transfers**: the signature found in one language family works in another (name the families; a signature that works only inside one language is that language's, not the cube's).
5. **Survives confounds**: not explained by token frequency, length, position in the sentence, or language identity.

Evidence **against** a slot is as much the deliverable as evidence for: a placement whose signature fails (1) to (5), two axes whose signatures are the same direction (so they are one axis, not two), a corner whose signature is not the sum of its axes (an interaction the cube does not have), a slot nothing in any model distinguishes. Say plainly where the cube or the table is wrong. Report every cell, including the empty ones.

### 4. The unmarked slot
The table claims an unmarked slot holds every position at once. Test it: take forms with the mark absent (the empty tuple `||||` is the most widely shared one, in 22 of the 38 languages; beware that in UD an empty field can mean no annotation, so check each language's paradigm before calling a form unmarked). Does their hidden state lie between the pole signatures, or at one pole? If it sits at a pole, which one, and does that match the default a person would have typed? If it sits at a pole, that is the measured default for that language, and it can be written as an `inferred` value with carrier `paradigm`; if it sits between, the open state is supported.

### 5. Nesting
The markers nest. Test additivity: is the signature of `Fin|Ind|Past` the sum of the signatures of its atoms, or is there an interaction? The table lists 49 of the attested paths whose atoms conflict on an axis (indicative with future, for example). Does the model show interference exactly there? Which atom wins?

### 6. The five carriers
A mark is one carrier of meaning. The others are construction, the paradigm, defaults, words, and omission (`reading/marker-typing.mjs`). For a handful of axes, find the same signature when meaning is carried by a *word* ("apparently") or by *construction* (no mark, role given by the verb) instead of a mark. If the signature carries over, the embedding smells the structure and not the mark. If it does not, say so: that is the case where parsing was the only route.

## What to produce

- `hypercube/PREREG-EMBEDDING-ABLATION.md` (first, committed before the run).
- A script under `hypercube/` that takes every path by argument or environment variable with no default, and writes `hypercube/RESULT-EMBEDDING-ABLATION.json` and `.md`.
- One row per table placement and per cell: signature found or not, effect and its null percentile, languages and families that replicate, the models it holds in, and a verdict: **for**, **against**, or **smell only** (with the witness it still needs). A verdict from the embedding alone is never "for"; it is "smell only" until a mark, gold annotation or causal test closes it.
- The slots the experiment cannot reach, listed.
- A negative result written up with its falsifier. Do not tune the probes after seeing the held-out split.

### 7. Superposed placements
A row in the table may hold several live candidates (`cube.candidates`), and an axis they disagree on is `superposed`. Report per candidate, not per row. Rows with `against` evidence were listed in `FALSIFY-PLACEMENTS.md`: Evident, Person, Clusivity, Imperative, and the four kāraka roles. Test the alternatives as seriously as the originals, including "no placement on this axis". Two alternative explanations to name before the run: a failure of specificity may be interference (features sharing directions, Elhage et al. 2022), not a wrong axis; and independence should be judged under the causal inner product (Park et al. 2023), not the raw one. Register the prediction from Stańczak et al. 2022 that transfer across languages falls as the number of values grows.

Do not edit `CLAUDE.md` or anything generated from the nexus manifest. Do not push, merge or change configuration without the owner's yes (rule 5). Quote every number with its split and its stamp.
