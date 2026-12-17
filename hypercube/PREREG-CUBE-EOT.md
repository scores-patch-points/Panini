# Preregistration: the Mendeleev test of the middle cube, in EOT

Written 16 Dec 2026, after `RESULT-CUBE-MENDELEEV.json` (the same claim in `bge-m3`, which failed all three predictions) and before any of the profiles below has been computed.

## Why again, differently

Removing a word from a sentence before embedding it removes the mark and, wherever the mark is a suffix, the verb with it. In EOT the two are already separate. So the mark is hidden and the clause is described by the rest of its reading.

## Design

- **Reading.** UD gold rows, standing in for EOT. This tests the representation and not the parser.
- **Profile of a marked token.** Anchor = the clause predicate (the token, or its head when the token is an auxiliary or copula), so a mark written as a separate word and a mark written as a suffix are described the same way. Features, all language-neutral and binary: the anchor's relation and UPOS, its head's UPOS, the relation:UPOS of each child other than auxiliaries, copulas and punctuation, each child's Polarity, PronType, Person and Number labelled by its relation, the relations of the children's children, and whether the sentence is a question. **No Tense, Mood, Aspect, VerbForm, Voice or Evident value from any token is a feature, and no word form or lemma is.**
- **Contrasts**, same-lemma pairs: tense Past (+) / Fut (-); mood Ind with Tense=Pres (+) / Cnd (-). Controls: verb Number Plur / Sing; verb Person 3 / 1.
- **Direction.** Mean(+) minus mean(-) on the source's train file, each feature divided by its standard deviation there. **Score.** AUC on the target's test file. Only ordered pairs of different languages, both directions.
- **Languages.** Every language in `UD_TREEBANKS` with one treebank having train and test files and, for a contrast, at least 30 pairs in train (as a source) or 15 in test (as a target). The treebank with the most qualifying contrasts is used, ties to the first name. Up to 300 pairs fit and 150 scored. 30, 15, 300, 150 are typed gaps.
- Practice: dev files in place of test files. Test: once, committed script. Test files of Catalan, Italian, Czech, Russian and Latvian were read by the `bge-m3` run (REUSED); the summary is also given over cells whose target is none of those.

## Predictions, the same three as for the embedder

- H1. The sign is the table's in at least 70% of cross-language, cross-category cells.
- H2. The mean oriented AUC exceeds the largest mean from 200 sets of random directions.
- H3. The tense or mood direction beats both control directions from the same source, controls in whichever orientation flatters them, in at least half the cells.

For: all three. Against: H1 and H2 both fail. Anything else is partial.
