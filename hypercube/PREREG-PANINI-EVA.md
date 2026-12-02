# Filling the EVA gaps from Pāṇini's apparatus. Preregistration (2026-12-01, written before any count; the rows are a draft for the owner to correct before they are frozen)

Owner, 2026-12-01: "Start with EVA". `RESULT-PANINI-FIRST.md` left EVA empty at five of six layers (morpheme, word, phrase, sentence, discourse) and filled at the clause only by degree (comparative and superlative). The frozen table of that run is not changed (a change is a new preregistration): this file is that new preregistration, **adding rows for the five EVA gaps and nothing else**. It asks two things in order: does Pāṇini's apparatus have an evaluation category at each gap that the first table missed (this file), and where it has none, is the gap real (then the emergent ladder is pointed there, later).

## What EVA is taken to be here
EVA is the operator that **evaluates**: compares two things on a scale, judges a proposition true or false, asks for a judgement, answers one, or chooses between rules. In Pāṇini's own apparatus I find these, from memory, with the section to check in parentheses where I am fairly sure and none where I am not:
- **The degree affixes** tarap and tamap, comparative and superlative at the level of a suffix (5.3.55 and 5.3.57), and the endings for "as much as" (the tulya group): comparison made by a morpheme.
- **Negation** nañ, which turns a word's truth or meaning (2.2.6 for the compound with nañ): an evaluation of truth carried by a particle or prefix.
- **The mood of potentiality, wish and condition**: the lakāras liṅ (optative and potential), lṛṅ (the conditional, 3.3.139), loṭ: the verb's own evaluation of the action as possible, desired or counterfactual.
- **The question**: kim and its set, and the sentence that asks for a judgement.
- **The rule-level evaluators** (utsarga against apavāda, vipratiṣedha: the later rule wins, 1.4.2; sthānivadbhāva): they choose between rules, not between things in a text; they have no observable in treebank text and are **not** used here.

## The rows (draft; one candidate per gap layer; each observable is a proxy)
| layer | Pāṇinian category | observable in UD gold (a witness is one occurrence) |
|---|---|---|
| morpheme | tarap, tamap, the degree affixes | a token with `Degree` in Cmp, Sup, Equ or Abs whose form differs from its lemma |
| word | nañ, negation | a token with `Polarity=Neg` (a negative particle, prefix-carrying word or pronoun) |
| phrase | upamā, comparison of two things as a unit | a relation `advcl:cmp`, `obl:cmp` or `nmod:cmp` (UD's comparative subtypes), where a treebank uses them |
| sentence | praśna, the sentence that asks for a judgement | a sentence whose text ends in a question mark (`?`, `？`, `؟`, `;` in Greek-script text; a closed set of marks, named here) or that holds a token with `PronType=Int` |
| discourse | the answer that evaluates what was said (yes, no) | a token with UPOS INTJ that has a `Polarity` feature |

The clause cell already has witnesses (degree on `advmod` and `amod`) and is not changed.

## The run (after the owner corrects the rows and they are frozen with a hash, as before)
Same data and counting as `panini-first.mjs`: the 38 treebanks, TEST split (dev when none), each witness counted once.
- **H1 (EVA is not empty at any layer):** the five new cells each have at least one witness. **Killed** for each cell with none; that cell is then either a gap in the apparatus as read here or an observable the treebanks do not carry, and the result says which by listing the treebanks that annotate the feature at all.
- **H2 (EVA recurs):** the number of layers at which EVA has a witness, with and without the new rows (1 before). Reported.
- **Reported:** witnesses per new cell and per language; for each empty cell, whether any treebank carries the annotation it needs.

## What the outcome means
- A cell filled: Pāṇini's apparatus has an evaluation category there and UD can see it; the hypercube position is not a hole under this typing.
- A cell empty because no treebank carries the feature: an annotation gap, not a theory gap; it needs text with the feature, or the emergent ladder.
- A cell empty because the category has no observable (the rule-level evaluators): a place where EVA lives in the apparatus but not in text; flagged, not filled.

## Not claimed
That the five rows are the right ones or the only ones; that negation and the question are evaluations in Pāṇini's sense rather than the writer's reading of the operator; that the section numbers above are right (from memory); that a witness is an instance of EVA.

## Before the run
The owner corrects the five rows. They are written to `panini-typing-eva.json`, its sha256 recorded here, and nothing changes after the first count.

## Amendment 2026-12-01 (the owner asked "are we doing this EVA at a particular grain?"): grain, from the written source
The rows above carry no grain, and the grain column of the frozen table (`panini-typing.json`) was assigned by a rule I took from the header of `kernel/universal-grammar.js` (Ground = clause frame, Figure = argument, Pattern = agreement). **That rule contradicts the repository's written account**, `THE-THREE-MATHEMATICS.md` §III: *grain is the order of difference*. **Ground** is the reference (the constant, the ambient: the void, the field, the atmosphere); **Figure** is the difference from its own ground (the first difference: the entity, the link, the lens); **Pattern** is the difference that figure made to the NEXT ground (the kind, the network, the paradigm; literally a difference equation). The doc reads EVA as "comparison of an accumulation to its bound (the definite integral against a threshold)", so "EVA·Figure ('compare this difference's accumulation to its bound') is almost self-computing"; its terrain row for calculus is Atmosphere (Ground), Lens (Figure), Paradigm (Pattern).
- **Effect on the first run:** none on any verdict (those were on the 54 operator-and-layer cells), but the grain column of `panini-typing.json` and any reading of the 162 positions from it follow the wrong rule and are **withdrawn**. The file's bytes stay (hash unchanged); this paragraph supersedes its grain column.
- **Proposed grain for the EVA rows, by that rule (the owner decides; these are my reading):**
| layer | row | grain by order of difference |
|---|---|---|
| morpheme | degree affixes | Cmp is **Figure** (a difference from the positive reference); the positive and equative are **Ground** (the reference level, the equal bound); Sup is **Pattern** (the extreme that becomes the bound for the next comparison). One row split in three by the value of `Degree` |
| word | negation | `Polarity=Neg` is **Figure** (a difference from affirmation); `Polarity=Pos` stated explicitly is **Ground** |
| phrase | comparison of two things | the standard of comparison (the "than X" phrase, the bound) is **Ground**; the comparative word is the Figure and is the clause's row already |
| sentence | the question | **Figure** (an open difference awaiting its judgement: "a define is a wish until its evaluate clears") |
| discourse | the answer (yes, no) | **Pattern** (it changes what the next utterance starts from, the common ground) |
- The tests then run on **EVA at each of its three grains**, 3 cells at each of the five layers = 15 positions, instead of one cell per layer; a grain with no observable is a gap by construction and is listed. Whether Sup is Pattern and the Ground readings of the positive and equative degrees are right is the owner's call; I have no source for them other than the §III reading above.

## Frozen 2026-12-01
Owner: "Accept, then run". The EVA rows, at the grains proposed above, are committed as `hypercube/panini-typing-eva.json` (schema `PaniniTypingEVA@1`), **sha256 5ec8895318974f4819d879a1b9b6db954a9ec39ec1e5a65ff627610e019f9302**: 15 positions (5 layers x 3 grains), 8 with an observable and 7 without (the 7 are gaps by construction), plus two clause rows that are reported only. A `Degree` value of Abs is counted as unassigned and not used. No row is changed after the first count.
