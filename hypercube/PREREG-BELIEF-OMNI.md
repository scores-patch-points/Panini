# Preregistration: the reread loop in every language Panini can parse here

Written 16 Dec 2026, after `RESULT-BELIEF-REREAD.json` (English) and before the loop has been run on a sentence in any other language. Seen beforehand: which parser models and treebank files are on disk, and their sentence counts. And the loop's own code, which decides what a word character is partly by whether it has a capital form.

## Languages

Every language with a Panini parser model on this machine and a UD test file: Ancient Greek, Arabic, Basque, Bulgarian, English, Estonian, Galician, Hebrew, Hindi, Hungarian, Italian, Latin, Ligurian, Occitan, Polish, Tamil, Ukrainian, Urdu. Eighteen. Ligurian, Occitan and Tamil have very small parsers; they are run and reported like the rest.

## Two arms

- **as is**: the loop as frozen for English, English word lists and all.
- **general**: the same steps and rules with the English taken out. Words are found with the Unicode word segmenter; sentence punctuation includes the Arabic, Urdu, Devanagari and Greek marks; negators are read from the language's UD **train** file (forms annotated `Polarity=Neg` five or more times, verbs excluded); modals are used in English only; the hyperlexicon is asked in the sentence's language; learned pairs are used in English only.

The embedder's *probably same* step is not run: it answers a paraphrase question, and no paraphrase material in these languages is on disk. **Paraphrase is not tested here.**

## Material, from each language's UD test file, raw sentence text of 5 to 30 words, up to 120 per kind, seed 0

Gold annotation chooses where to plant a change; readings are from raw text.

- *identical*: a sentence against itself. *unrelated*: two different sentences.
- *word*: one noun replaced by a noun from another sentence.
- *who*: the forms of a nominal subject and a nominal object exchanged.
- *number*: one digit of the first number changed, in its own script.
- *not*: the language's commonest adverbial negator (from train) inserted beside the main verb, on the side train puts it, in sentences with no negator. Unreached where train annotates no free negator.
- *buried*: three consecutive sentences; the first loses an adverb or adjective; the middle one is left alone (*nothing else*), gets the *not*, or gets the *word* change.

A kind with under 15 cases in a language is reported as unreached there. Practice: UD dev files of English, Arabic, Hindi and Polish. Test: test files, one run, committed script.

## Predictions that can fail

- H1. As is, the loop catches under half of *word* changes in Arabic, Hebrew, Hindi, Urdu and Tamil.
- H2. General catches at least 90% of *word* changes in at least 15 of the 18 languages.
- H3. General catches at least 90% of *number* changes in every language where the kind is reached.
- H4. General catches at least 85% of *not* in at least two thirds of the languages where it is reached.
- H5. General catches at least 80% of *who* in a majority of the languages where it is reached.
- H6. General never says *differs* of an identical sentence, and says it of at most 3% of unrelated pairs in every language.

A language that fails is the finding. Nothing is tuned per language after the test run.

## Added the same day, before any test file has been read by the loop

The owner's requirement: it must deal with capitalisation and with its absence. Caseless scripts are covered above. In the languages whose script has case, five kinds are added:

- *capitals: lower* and *capitals: UPPER*: a sentence against itself in all lower case, and in all upper case.
- *word / who / not, no capitals*: the three changes, with both sentences in all lower case.

The general arm gets two changes for this: two texts whose words are the same ignoring case are *same* before anything is parsed, and a word counts as a noun if the parser calls it one as written **or** in lower case.

- H7. General never says *differs* when only the capitals changed, in any language.
- H8. With no capitals, general catches at least 90% of *word* and at least 80% of *not* in a majority of the languages where each is reached.
