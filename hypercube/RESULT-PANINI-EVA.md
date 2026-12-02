# Result: EVA at three grains over the five gap layers (2026-12-01, one run, PREREG-PANINI-EVA.md; rows frozen at sha256 5ec88953…, harness f98c38e)

38 treebanks, TEST split (dev when none). Raw: `RESULT-PANINI-EVA.json`. Rows and grains as the owner accepted them (grain by order of difference, `THE-THREE-MATHEMATICS.md` §III); nothing changed after the run.

## Result
**H1 supported: all 8 positions that have an observable have witnesses.** EVA is now at **all six layers** (it was at one, the clause), against the preregistered count of "layers with EVA".
| position (layer, grain) | witnesses | languages |
|---|---|---|
| morpheme, Ground (Degree Pos or Equ with a form unlike its lemma) | 15,365 | 18 |
| morpheme, Figure (Degree Cmp, affixed) | 1,206 | 24 |
| morpheme, Pattern (Degree Sup, affixed) | 761 | 20 |
| word, Ground (Polarity Pos stated) | 17,234 | 9 |
| word, Figure (Polarity Neg) | 4,058 | 23 |
| phrase, Ground (the comparative subtypes `advcl:cmp`, `obl:cmp`, `nmod:cmp`) | **2** | **1** |
| sentence, Figure (a question mark, or a PronType=Int token) | 3,092 | 36 |
| discourse, Pattern (INTJ with a Polarity feature) | **30** | **3** |
Reported, not part of the 15: clause, Figure (Cmp on an `advmod` or `amod`) 1,138 in 25 languages; clause, Pattern (Sup) 638 in 22. The `Degree=Abs` value never occurred with an affix (0).

## What it does not show
- **Seven of the fifteen positions are gaps by construction** (no observable): word Pattern; phrase Figure and Pattern; sentence Ground and Pattern; discourse Ground and Figure. They are now the EVA targets for the emergent ladder, at the grain they were found.
- **Two of the filled positions are thin.** The phrase (comparison) cell has 2 witnesses in one language: the comparative subtypes are almost never used by the treebanks, so this is an annotation gap, not evidence about the apparatus. The discourse (answer) cell has 30 witnesses in 3 languages, so it holds only where INTJs carry a Polarity feature.
- **The morpheme Ground count is inflated by a weak proxy.** "Degree Pos or Equ and the form differs from the lemma" also counts ordinary inflection of an adjective (gender, number, case), not only a degree affix; it says the observable can be seen, not that 15,365 are degree affixes. The same caution applies to the positive-polarity cell (word Ground, 17,234 in 9 languages: a feature some treebanks mark and others never do).
- A witness is a proxy; that the negation, question and answer are EVA in Pāṇini's sense, and that the superlative is the Pattern, are the writer's reading, accepted by the owner.
- No null was run for this test (the preregistration fixed H1 only), so nothing is said about chance.
