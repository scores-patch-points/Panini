# PREREG-ENDINGS — an ending-based Pāṇinian reader against the learned Greek parser

Asked by the owner, 2026-12-02 ("Yes, preregister it"), after the prior-art note: rules over word endings are the obvious rival to the learned parser and have not been tested here. Written before any harness or run.

## Task
For every gold nominal (NOUN, PROPN, PRON) whose gold head is a verb and whose gold relation base is nsubj, obj, iobj or obl, name the relation: one of {nsubj, nsubj:pass, obj, iobj, obl}. Each reader gets the raw sentence. Data: UD_Ancient_Greek-PROIEL, dev for checking the harness runs, **test read once**. PROIEL is CC BY-NC-SA: experiment only, nothing derived is released.

## Readers
- **L (learned):** the held Greek parser (`ud-parser-grc-ancient-greek-combined`) through the reader's own tokenizer; its relation on the word at the same character offset. Its head choice is not scored. Before the run the harness checks that no test sentence is in the parser's training file if that file is on this machine, and says so if it cannot check.
- **E (endings):** no parser. Case, number and verb voice from `case-marking-grc-classical.json` (endings counted from UD_Ancient_Greek-Perseus train, a different treebank; the most frequent reading of the ending, with no threshold). Prepositions: the word forms tagged ADP in Perseus train. Rules, fixed here:
  1. if the nearest preceding word that is not an article or particle is a listed preposition: obl;
  2. else Nom: nsubj, or nsubj:pass when the head verb's ending reads as passive;
  3. else Acc: obj;  4. else Dat: iobj;  5. else Gen: obl;
  6. ending unseen, or Voc: no answer (counted as wrong, and reported separately).
  E is **given the gold head verb** (it has no way to find it). This favours E, and is stated with every result.
- **M (null):** the most frequent class in PROIEL train, for every word.

**The rules above are hand-written** (a Greek reading of case-to-role; no source licenses them as stated). That is a declared typed gap, not a sourced table. They are not changed after any score is seen; a better rule set is a new preregistration.

## Measures and predictions (test)
Accuracy over eligible words; per class; 95% interval by 1000 sentence resamples of each paired difference.
- **H1:** L − E lies above 0.
- **H2:** E − M lies above 0 (endings carry role information at all).
- **H3:** among words L gets wrong, E is right more often than M is (paired difference above 0): the endings hold information the parser is not using.
Reported without a verdict: agreement of L and E, accuracy where they agree and disagree, accuracy by text (Herodotus, New Testament), E's no-answer share, and L with its head also required to be right.

## What would count against
H2 failing: this ending reader sees nothing, and the comparison says nothing about Pāṇinian reading in general. H1 failing would mean hand rules over counted endings match the learned parser even on its own treebank, which would argue for building the rule reader out. H1 holding says only that THIS rule set loses.

Harness `hypercube/endings.mjs`, committed before the run. Result `RESULT-ENDINGS.md/.json`.

## AMENDMENT 1 (before any harness ran or any score was seen)
1. The Perseus train file the ending prior was counted from is no longer on this machine. The **preposition list** (word forms whose most frequent tag is ADP) and the **skip list** for rule 1 (forms whose most frequent tag is DET, PART, CCONJ or ADV) are therefore counted from **UD_Ancient_Greek-PROIEL train**, same treebank as the test but a different split. The case, number and voice endings still come from the Perseus-derived prior.
2. Endings are matched as the prior's consumer does: accents stripped, lower case, final sigma folded, longest of 3, 2, 1 letters.
3. The learned parser's recorded training is PROIEL train, Perseus train and Pedalion train. The harness reports how many test sentences occur word for word in PROIEL train and Pedalion train; Perseus train cannot be checked here.
