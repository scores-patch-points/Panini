# Preregistration: do the UD and UniMorph alignments smell the same?

Written 16 Dec 2026, before the embedder has seen any sentence selected by UniMorph or any Zenodotus sentence. What had been seen: the fresh-split run of `PREREG-EMBEDDING-SMELL.md` (English and Catalan, UD sentences, UD labels), and the format and tag inventory of the two UniMorph files.

## Question

`tables/marker-translation.json` joins 71 UD values to UniMorph tags. For a join to be right, the difference a UD label makes to a sentence should be the difference its UniMorph tag makes, in other text, labelled by the other source.

## Material

- **UD side:** UD train sentences, labelled by UD (English-EWT, Catalan-AnCora). Same-lemma pairs, as in the earlier experiment.
- **UniMorph side:** sentences from Zenodotus, labelled only by UniMorph lookup of the word form (unimorph/eng at 66e0e9e8, unimorph/cat at 5fe904e0). Text: `01-literature-books` for English, `24-global-literature/ca` for Catalan. A form is used only if every UniMorph analysis of it gives the same value of the feature. Pairs share a UniMorph lemma.
- Sentences are cut at sentence punctuation and kept at 6 to 40 words (typed gap: no reader is run over this text). Up to 100 pairs per contrast per side, seed 0.
- Both folders and the UniMorph folder are handed to the script by argument.

## The joins tested in this run

| language | UD contrast | UniMorph contrast the table implies |
|---|---|---|
| Catalan | Tense Past / Fut | V;IND PST / FUT |
| Catalan | Tense Pres / Fut | V;IND PRS / FUT |
| Catalan | Mood Ind / Cnd | V;IND;PRS / V;COND |
| Catalan | Mood Ind / Sub | V;IND;PRS / V;SBJV;PRS |
| Catalan | verb Number Plur / Sing | V PL / SG |
| Catalan | verb Person 3 / 1 | V 3 / 1 |
| English | noun Number Plur / Sing | N;PL / N;SG |
| English | verb Tense Past / Pres | V;PST / V;PRS;3;SG |

Other languages are later runs of the same code and are reported as added.

## Test

Three readings: **ablation** (sentence minus sentence-without-the-word), **hole** (sentence without the word), and **spelling** (hashed character trigrams of the word alone, no embedder), which is there to say how much of any match letters could explain.

For each UniMorph contrast, the direction of every UD contrast of that language (mean + minus mean -, fit on the UD side) is scored on it by AUC. A join, per reading,
- **holds** if its own UD direction beats 200 within-pair label swaps and 200 random directions, and scores higher than every other UD direction of that language;
- **smells of something else** if its own direction beats both nulls but another UD direction scores as high or higher (that direction is named);
- **no smell** if its own direction does not beat both nulls;
- **unreached** under 8 pairs on either side.

English has two UD contrasts in this run, so "higher than every other" is a weak bar there and is reported as such.

Beside it, with no embedder: for UD-labelled tokens whose form UniMorph labels unambiguously, the share on which the two labels agree. A join can be right as dictionaries and have no smell, or the reverse.

## Predictions that can fail

- H1. Most Catalan joins hold in the ablation reading.
- H2. Ind/Cnd is the likeliest to smell of something else, namely a future contrast, because the Catalan conditional is built like the future.
- H3. Fewer joins hold in the hole than in the ablation reading.
- H4. Dictionary agreement is above 90% for every join tested.

All of this is smell (rule 12). "Holds" nominates that a join is right; it does not close it.
