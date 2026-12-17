# Preregistration: demotion in Indonesian, Persian, Chinese and Turkish

Written 16 Dec 2026, after `RESULT-CUBE-FLIP.json` (in English a subordinator takes weight from the clause that wears it, on either side). Seen beforehand: the number of clause pairs `cube-four-pairs.py` finds per language and a few printed pairs, used to fix the extraction and the Turkish stem rule. Nothing has been embedded.

## Measure, unchanged

bge-m3. For clauses A and B, dA and dB are the cosine distances from the joined sentence to B alone and to A alone. Weight on A = dA / (dA + dB). The two deleted texts are the same in every condition; only the connector or suffix differs. Up to 400 pairs a language, fixed seed. Paired differences, 95% interval over pairs (5,000 draws), "held" only if wholly on the predicted side.

## Predictions

**Indonesian** (pairs joined by *dan*; subordinators *karena, meskipun, ketika, jika*), **Persian** (pairs joined by *و*; subordinators *چون, اگرچه, وقتی, اگر*), **Chinese** (pairs juxtaposed with a comma; subordinators *因為, 雖然, 如果*; the coordinator compared against is *而且*). In each, the mean over the subordinators minus the coordinator **in a sentence of identical shape**:

- H1. `a S b`: weight on A **up**. (B wears it, on the right.)
- H2. `S b, a`: weight on A **up**. (B wears it, on the left.)
- H3. `S a, b`: weight on A **down**. (A wears it, on the left.)

**Chinese, both clauses marked**, secondary:

- H4. `因為a，所以b` against `因為a，而且b`: weight on A **down**. The second marker says B is the main clause.

**Turkish.** There is no word. A is a clause whose verb ends in the converb suffix *-(y)Ip* "and". The suffix is replaced, on the same stem, by *-(y)IncA* "when", *-sA* "if" or *-(y)AlI* "since". The stem comes from the treebank lemma. Deleting B leaves A with the bare stem. A is always first.

- T1. Mean over the three subordinating suffixes minus *-Ip*: weight on A **down**.
- T2. *-sA* alone minus *-Ip*: weight on A **down**. (*-sA* and *-Ip* are the same length, so this one cannot be an effect of adding material.)

## Verdict per language

All of H1 to H3 (Turkish: T1 and T2): *it replicates.* Some: *partial*, naming which. None: *it does not replicate.* Anything reliably on the wrong side is reported as reversed. H4 does not enter the verdict.

*If Turkish replicates, the effect is not a fact about words like "because".* One embedder, trained on all four languages, and many of the altered sentences will be odd.
