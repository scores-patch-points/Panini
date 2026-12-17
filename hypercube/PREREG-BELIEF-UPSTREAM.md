# Preregistration: fix each remaining failure at the stage that causes it

Written 16 Dec 2026, after reading every failure of comparison H on the **practice** material (even surahs, EWT dev) with its parse, and before the comparison below has been run on anything. No failure from a test run was read.

## Failures and where each begins

| failure on practice | earliest wrong stage | change in comparison I |
|---|---|---|
| *cannot* carries no negation | tokenizer | *cannot* is read as *can not* |
| *one possessed* is a number | tagger (NUM) | the word *one* is not a number for the number conflict |
| *birds* replaced by *children*, called same | matcher: a shared synonym target joins unrelated senses | for *same*, a hyperlexicon match is one entry or a direct `syn` relation (learned pairs unchanged); a shared target no longer counts |
| exchanged nouns missed (*move*/*future*, *people*/*DM's*) | tokenizer and tagger, on which the exchange check depended | exchange is detected on the raw whitespace words; at least one of the two must be tagged a noun in either reading; conjuncts excluded as before |
| *not* accused across translators | parser attachment, mostly archaic word order | a negation conflict under a shared verb needs a shared argument of that verb and one sentence with no negator of any kind; identical-but-for-negators is unchanged |
| *may* against *might* accused | comparison rule | a modal conflict under a shared verb needs the same non-empty agents and objects; identical-but-for-one-modal is unchanged |
| agent/object crossing accused from one misread word | parser | a crossing needs both halves: one word agent to object and another object to agent |

The parser errors are worked around at the comparison. Retraining the parser is the real upstream fix for those and is not done here; that is a typed gap.

## Test

H and I side by side, one run, committed script. **Same meaning** and **unrelated:** Sahih against Yusuf Ali on odd-surah verses, a pair of wordings no claim comparison has been given (text REUSED). **One word changed:** built from the Yusuf Ali wording, not used by either earlier trap. **Planted:** the next 150 eligible EWT train sentences of each kind after the 600 already used where they exist (fresh).

## Predictions that can fail

- H1. I names at least 99% of planted *who*, *not*, *number* and *modal*, each.
- H2. I calls at most 0.5% of one-word-changed verses *same*, and no planted change or unrelated pair.
- H3. I says *differs* on at most 2.5% of same-meaning verses.
