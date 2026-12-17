# Preregistration: the alignment smell test in eight more languages

Written 16 Dec 2026, after the English and Catalan run (`RESULT-ALIGNMENT-SMELL.json`) and before any embedder has seen a sentence in these eight languages for this test. It reuses that preregistration's question, readings, nulls and verdicts unchanged.

## What is different

- Embedder: `bge-m3` (multilingual) through local Ollama, no prefix. Its numbers are not comparable with the nomic run's.
- UD side, fitted on the train file unless said otherwise: Spanish-AnCora, Portuguese-CINTIL, German-GSD, Russian-Taiga, Latin-ITTB, Ancient_Greek-PROIEL, Arabic-PUD (its test file: it has no other with text), Persian-Seraji.
- UniMorph side: Zenodotus text. es and pt from `24-global-literature`, German from `11-multi-language/gutenberg-non-en` and `german-originals`, Russian from `war-and-peace/ru`, Latin, Greek, Arabic and Persian from their `*-originals` folders. A folder can hold other languages; only forms UniMorph knows are used, and that is the only filter.
- For Latin, Ancient Greek and Arabic, combining marks (macrons, accents, vowel points) are stripped from both the dictionary and the text before lookup. Ancient Greek dictionary forms that carry an article are read as their last word.

## Joins

| language | joins |
|---|---|
| Spanish, Portuguese | verb Tense Pres/Fut, Mood Ind/Cnd, Mood Ind/Sub, verb Number |
| German | noun Number, verb Number, verb Tense Past/Pres |
| Russian, Latin, Ancient Greek | noun Number, noun Case Nom/Acc, noun Case Nom/Gen |
| Arabic | noun Number, noun Definite |
| Persian | verb Number, verb Person 3/1 |

Up to 100 pairs per side. A join with under 8 pairs on either side is **unreached** and reported as such. Arabic's UD side is small and unvocalised text makes its dictionary lookups ambiguous: unreached is a likely outcome there.

## Predictions that can fail

- H1. More than half the reached joins hold in the ablation reading.
- H2. Number holds in more languages than any case contrast does.
- H3. In the hole, fewer than a third of reached joins hold.
