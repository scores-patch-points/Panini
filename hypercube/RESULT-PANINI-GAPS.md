# Result: the fifteen remaining gap cells, from Pāṇini's apparatus (2026-12-02, one run, PREREG-PANINI-GAPS.md; rows frozen at sha256 997f4353…, harness da8b231)

38 treebanks, TEST split (dev when none). Raw: `RESULT-PANINI-GAPS.json`. The rows are my reading, not the owner's review (the owner said to keep working); nothing was changed after the run.

## Result
**H1 killed by one position: 12 of the 13 positions have witnesses.** Counting with the first run (34 of 54 operator-by-layer cells) and the EVA run (5 more), **50 of the 54 cells now have a witness.** The four that do not are all at the discourse layer: INS, SYN, DEF (no observable found) and REC (an observable that no treebank here carries).
| position (layer, operator, grain) | witnesses | languages |
|---|---|---|
| morpheme DEF Ground (gender, animacy, noun class on a noun) | 89,732 | 23 |
| morpheme DEF Figure (definiteness on an affixed form) | 20,658 | 18 |
| morpheme REC Figure (doubling: a form made of two equal halves) | 414 | 27 |
| word REC Figure (a compound inside a compound) | 711 | 15 |
| phrase NUL Figure (an `nmod` or `obl` with no case marker) | 46,128 | 38 |
| phrase INS Figure (a nominal phrase with something else standing inside its span) | 1,785 | 36 |
| sentence NUL Figure (a sentence whose root is not a verb) | 9,712 | 38 |
| sentence SIG Ground (the root's mood: imperative, jussive, optative, desiderative, necessitative, conditional) | 1,367 | 28 |
| sentence INS Figure (a parataxis, discourse or vocative token inside the sentence) | 5,222 | 35 |
| sentence DEF Figure (a nominal root with a copula and a nominal subject) | 1,772 | 35 |
| discourse NUL Figure (a one-word sentence) | 695 | 28 |
| discourse CON Figure (a sentence that opens with a connective) | 4,075 | 37 |
| **discourse REC Figure** (relation subtypes containing "speech" or "reported") | **0** | **0** |

## What it does not show
- **The proxies are weak in places.** "A bare `nmod` or `obl`" (46,128) is a zero marker only where a language marks its relations at all; in a language with word-order relations (English noun-noun) it is simply an unmarked modifier. "Gender on a noun" (89,732) is a feature that exists in languages with grammatical gender and not elsewhere. A count says the observable can be seen, not that it measures the operator.
- **Discourse REC is an annotation gap, not a hole in the apparatus:** the subtypes it needs (`parataxis:speech`, `ccomp:reported`) do not occur in the test splits of these 38 treebanks. A treebank with them, or a method that finds quotations, would fill it.
- **Every position is Figure except one.** A Ground or Pattern reading needs a witness that looks across two sentences or two levels; the annotation does not give one, so no Pattern row exists here. The 54-cell picture is now almost full; the 162-position picture (grains) is nowhere near it: EVA has 8 of 15 positions (at three grains), these rows add 13, the first table has none that I stand behind.
- **No null was run** (H1 only), and the rows were not reviewed by the owner.

## The picture after three tables
50 of 54 operator-by-layer cells have a witness. Empty: discourse INS, SYN, DEF, REC. The remaining work on the hypercube is the grains (Ground and Pattern readings for all nine operators) and an independent giver of the cell, not more Figure-only observables.

## Limitation found on review by a second agent (2026-12-02, `opencode.deepseek-v4-pro`, shared pharos `panini.answer` on Q2)
Some observables are the same occurrence counted at two layers: a nominal predicate with a copula is the witness for DEF at the word layer, the clause layer and (in the gap run) the sentence layer; the compound, flat and fixed relations are the witness for SYN at the word layer (seen from the head) and the phrase layer (seen from the dependent). The layers-per-operator counts for DEF and SYN therefore overstate recurrence: they count one set of witnesses more than once. The 54-cell "populated" counts are not wrong as counts of observables, but they are not independent evidence of an operator at several layers for these two operators. A corrected row set with distinct observables per layer is a new preregistration (not done).
