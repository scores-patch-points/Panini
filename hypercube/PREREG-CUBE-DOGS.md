# Preregistration: three dogs and dogs

Written 16 Dec 2026, after `RESULT-CUBE-SUBJECT.json` and before any clause has been scored by the kind of plural its subject is.

## The question

As measured, possible/actual and one/many correlate 0.82 to 0.84 over markers. Two readings are left:

1. **One axis.** Then *three dogs bit the mailman* and *dogs bite mailmen* are equally possible: plural is plural.
3. **One/many is a grain.** A counted plural is a Figure with a count, a bare plural is how a kind (Pattern) is usually said. Then the clause with the bare plural is more possible than the clause with the counted one.

## Design

- Clauses whose `nsubj` is a NOUN with `Number=Plur`, in one of three kinds: **counted** (a `nummod` child, no determiner), **bare** (no `det`, no `nummod`, no `nmod:poss` child), **definite** (a `det` child with `Definite=Def`, no `nummod`).
- Each clause is scored by the possible/actual signature of `PREREG-CUBE-MAP.md`, built from the train files of **other** languages, on its predicate's profile. **Every feature describing what hangs off the subject is removed**, so the numeral or article cannot be read.
- The 45 languages of the earlier runs, all splits of the scored language's treebank (none of it enters that language's signature). A comparison counts in a language with at least 30 clauses on each side; 30 is a typed gap.
- Per language: AUC of the possible score, bare against counted. Summary: the mean over languages, with a 95% interval bootstrapped over languages (2,000 draws).

## Predictions that can fail

- H1. Bare is more possible than counted: the interval of the mean AUC lies wholly above 0.5.
- H2. That holds in the direction predicted in at least 70% of the reached languages.
- H3. Bare is more possible than **definite** (*the dogs*), by the same statistic: interval wholly above 0.5.

## Verdict

- H1 holds: **they split.** Reading 3 over reading 1.
- The interval includes 0.5: **no split found.** Reading 1 is not contradicted.
- The interval lies wholly below 0.5: **the reverse of the prediction.**

In languages without articles a bare plural can also mean *the dogs*, which works against H1. That is not corrected for.
