# Result: the CorefUD test (2026-12-02, one run, PREREG-COREFUD.md; rows frozen at sha256 1d8a0271…, harness 12ef25e)

24 CorefUD 1.3 corpora (public release), dev split: 145,010 mentions in 26,309 clusters of two or more mentions. Raw: `RESULT-COREFUD.json`.

| operator (the writer's reading of a coreference phenomenon) | sentence layer | discourse layer | corpora with both |
|---|---|---|---|
| INS: the first mention of a recurring referent | 11,528 | 14,781 | 24 of 24 |
| REC: a referent returning | 29,621 | 46,255 | 24 of 24 |
| DEF: one referent, a different description | 16,628 | 20,222 | 24 of 24 |
| SYN: a chain (a cluster spanning sentences / two mentions in one sentence) | 22,191 | 17,853 | 24 of 24 |
| NUL: a zero mention (zero anaphora) | 7,066 | 4,612 | 10 of 10 (the ten corpora that annotate empty nodes) |

**H1 supported: all ten positions have witnesses. H3: the four discourse cells that were empty (INS, SYN, DEF, REC) are now populated by an annotation that is not the cube's table**, in every corpus.

## What this shows and what it does not
- **It shows** that the four discourse cells are not empty for want of phenomena: coreference annotation gives tens of thousands of witnesses at the discourse layer in 24 corpora and 20-odd languages, from annotators who were not typing cells.
- **It does not show recurrence of the operators.** The "same definition at two layers" is true by construction: coreference links exist inside sentences and across them, so every operator defined as a property of a link has both. H2 (24 of 24, NUL 10 of 10) is a count of corpora in which coreference occurs, not a test of the theory. The discourse share of links (0.40 to 0.61) says how coreference is distributed, not that the operator is recurring.
- **The reading of a phenomenon as an operator is mine** (first mention as INS, return as REC, redescription as DEF, a zero as NUL, a chain as SYN), frozen before the run and not reviewed by the owner. A different reading of the same links would give the same counts under different names.
- **Corpora differ in what they annotate** (only ten annotate zero mentions; singletons and some mention types vary), so cross-corpus comparison is a comparison of schemes as much as of languages.
- **Where it would become a test:** a prediction the theory makes about coreference that could fail (for example that REC at the sentence layer and at the discourse layer differ in a stated way, or that DEF links cluster with a particular grain), preregistered with a null. None is made here.
