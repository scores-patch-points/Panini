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
