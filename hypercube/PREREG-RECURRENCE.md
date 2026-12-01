# Does each of the 27 phaseposts recur at each of the 6 layers? Preregistration (2026-12-01, written before any count was run)

Owner, 2026-12-01: "Build recurrence test. This needs to be in Panini." The grammatical hypercube (hypercube-canon `native/docs/THE-GRAMMATICAL-HYPERCUBE.md`, amendment 2026-12-01) declares six layers, part to whole: **morpheme, word, phrase, clause, sentence, discourse**, so 6 x 27 = **162 positions**, and Law 1: the 27 recur at every level. The document's Open 4 says this is untested and needs positions at more than one level "typed independently of the table under test". This is the first test that can be run, and it is a weaker one than that; the weakness is stated here, not discovered later.

## What can and cannot be tested now
- **Independent:** the *layer* of an observation, taken from the structure the treebank's annotators gave (a feature on a word, a word's class, a relation inside a phrase, a relation inside a clause, a relation between clauses, a relation of discourse). Not from the cube.
- **Not independent:** the *cell* of an observation. The only typing of grammatical categories into the 27 is `kernel/universal-grammar.js` (`addressOfFeature`, `addressOfUpos`, `addressOfRelation`), a table declared by the writers of the theory. So a full result would show that **the table covers the positions**, not that the world has them. A hole is informative (the theory names a position nothing in the only typing reaches); a filled position is not independent evidence. No claim beyond that will be made from this run.

## Observations and their layer (the writer's design, fixed here, not tuned afterwards)
| layer | an observation is | typed by |
|---|---|---|
| morpheme | one feature value on a token (what a bound morpheme marks), form features excluded | `addressOfFeature` |
| word | one token's UPOS | `addressOfUpos` |
| phrase | a token's relation to its head when the relation is a modifier inside a nominal or adpositional phrase: det, amod, nummod, case, nmod, compound, flat, fixed, appos, clf, acl (without a finite verb is not separated here) | `addressOfRelation` |
| clause | a token's relation to its head when the relation is a participant or an auxiliary of the predicate: nsubj, csubj, obj, iobj, obl, advmod, aux, cop, mark, expl, xcomp | `addressOfRelation` |
| sentence | a relation that joins clauses or heads the sentence: root, conj, advcl, ccomp, parataxis, acl:relcl, cc | `addressOfRelation` |
| discourse | a relation of discourse: discourse, vocative, dislocated, list, orphan, reparandum, and the sentence-final punctuation relation `punct` where head is root | `addressOfRelation` |

A relation outside these lists is not counted at any layer (reported). A category the table does not place (null) is reported, not counted.

## Data
The 38 UD treebanks behind the Panini feature tables (all CC BY or CC BY-SA, commercial-safe), TEST split (dev when there is no test). Every sentence. One run, one pass, no tuning of the lists above.

## Hypotheses and what would kill them
- **H1 (the claim, Law 1):** all 162 positions have at least one witness. **Killed** if any position has none; the empty positions are named.
- **H2 (is the typing doing anything):** the number of populated positions is above what a shuffled table gives. Null: the same observations with each category's cell reassigned at random (categories permuted among the 27 cells, 1,000 permutations, seeded), layers kept. **Supported** only if the real count lies above the 95th percentile of the null; **killed** if at or below the median.
- **H3 (recurrence per cell):** every cell is populated at two or more layers. **Killed** for each cell populated at one layer or none (named).
- **Reported, not tested:** the 6 x 27 matrix of witness counts, per layer and overall; observations unplaced; per language the number of populated positions.

## Not claimed
That any populated position is a true instance of the cell (that needs an independent giver of the cell: a gold with roles); that the six layers are the right ones (declared by the owner); anything about languages without a treebank here.
