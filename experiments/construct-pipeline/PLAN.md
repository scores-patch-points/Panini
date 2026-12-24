# Construction pipeline: measure the realizer by stage, then a strict check (2026-12-24)

Written before any result. Exploratory; nothing pushed, merged or installed. `elinor-whole` is only read.

## What exists (read, not rerun, unless said)
- Panini `reader/kernel/eot-realize.js` + `eot-rich.js` (`linearize`, `measureOrder`, `measurePairs`, `learnForms`): meaning to English, three moves (order, form, marker words). Punctuation other than the last mark is not written. Called by `reader/scripts/train-ud-language.mjs` (which scores it), by Penelope `say-eot.mjs` and `derive-say.mjs`, by Zenodotus `claim-realize.js`.
- Scores on record: the installed English grammar (`data/priors/ud-grammar-eng.json.gz`, UD English-EWT) carries order tau 0.76 and form-table hit 82.4% on 300 held-out EWT sentences. REGISTER 2026-12-03 (GUM, 2,992 sentences): word for word 26.8%, words returned 96.9%, in order 79.4%. The "84% / 0.78" in our notes is close to these and I did not find it written anywhere.
- Voice run today (`~/nexus/voice-third`): a three-token gate (function words as written, content words as their kind) learned from a few read books was already tried; it did not catch "Harry was so not fortunate". Faults by hand: "a hour", "an hawk", misplaced commas and dashes, "from" turned to "off", broken orders. The parser reads the same claim out of broken English.

## Material
- The real reader's saved readings in `~/nexus/elinor-whole/data/reads/523d6eb01756d482` (14,246 books at the time of writing; read only). A row has form, lemma, kind (upos), features, head, relation.
- Left out of everything learned here: the voice run's books (`fresh-books.js`, `source-books.js`), the Part 1 sample books, the held-out books, the dialect and early-modern books.
- Seed for every draw: the string `construct-1` through a small seeded generator (mulberry32 of its hash).

## Part 1: the realizer, stage by stage (a measurement, no pass mark)
600 sentences, 5 to 40 words, with one root: 200 each from fiction (`01-literature-books`, `15-western-canon`), first-person accounts (`20-first-person-voices`), and papers and law (`05-academic-papers`, `06-government-legal`); at most 4 a book. Each is taken from its saved rows to meaning (`toEot`), realized by the installed code with the installed grammar, and compared with what was written.
Stages counted: word choice (the realizer keeps the lemma, so expected none: counted to confirm), inflection and agreement (a content word's written form differs), function words (a marker's form differs: articles, prepositions, auxiliaries), a/an (one article form for the other), order (words not in the written order), punctuation and capitals, dropped or added words.
Loss per stage is measured by handing the realizer the right answer for that stage alone and for all but that stage, and counting sentences that come back exactly (case and punctuation aside, and with them).
By hand: 60 realized sentences, drawn by seed, shown to me alone without the original or the stage, marked good English or not. These are my readings.

## Part 2: the strict check (not the parser)
**What is learned.** From the saved rows of the training books: (1) runs of N neighbouring tokens, where a token of a closed kind (the parse's own DET, ADP, CCONJ, SCONJ, PRON, AUX, PART, PUNCT) is the written word itself if seen at least MINW times, and any other token is its kind with its form features (number, verb form, tense, degree); (2) the form of a closed-kind lemma that has more than one written form, given the next word (this is what settles a/an, with no rule about letters or sounds); (3) around each head, neighbouring pairs in the row of its dependents (relation, and the word itself for closed kinds). A sentence is refused if a run, a form-before-word or a neighbour pair was seen fewer than C times; the check names which and where. (3) needs the tree, which construction always has (it comes from the meaning); text with no tree is judged on (1) and (2) only, with kinds from the reader's tagging, and that is said wherever it happens.
**Choices made on development books only** (100 books, never the held-out ones): N (3 or 4), MINW, C, and whether frequent adverbs are kept as words. Chosen to give the most refusals of corrupted sentences while accepting at least 96% of real development sentences. Then frozen.
**Pass marks (held-out books, run once after freezing):**
- A. Real held-out sentences accepted: at least 95%.
- B. One seeded corruption of a real held-out sentence refused: two neighbouring words swapped at least 70%; a/an swapped at least 90%; a function word replaced by another of its kind at least 50%; a comma moved at least 40%. (Some swaps and replacements give good English, so these cannot reach 100.)
- C. The voice run's reworded sentences (`try5-pairs.json`, `try6-pairs.json`): I mark 80 by seed as good or bad English before running the check on them. Of those I mark bad, at least 60% refused; of those I mark good, at most 15% refused. Kinds come from the reader's tagging here.
- D. Dialect speech and early modern English (books named in the result, held out of training): accepted no more than 10 points below ordinary held-out prose. If it fails, say so and what would fix it.
- E. The learned table: size on disk compressed, build time, peak memory, and whether it fits the smallest install (aim: under 50 MB, usable within the 90 s start).

## Part 3: cheapest fixes (only what Part 1 shows matters)
- a/an from table (2). Pass: at least 80% of Part 1's a/an faults gone, none added.
- Order from the library's own readings (order and pair tables measured on the training books instead of EWT; then candidates re-ranked by the check). Pass: sentences in the written order rise by at least 5 points on the Part 1 sample.
- End to end on a fresh seeded sample of 300 (same three kinds, other books): realize, check, fall to the next candidate when refused, read back with the real reader. 60 by hand before and 60 after, mixed and unlabeled when I read them. Pass: good English up by at least 15 points; and the share of refused-with-no-candidate reported.

## Where code goes
A local clone of Panini at the installed commit, branch `claude/construct-pipeline`, in a new top folder `construct/`. Not under `reader/`: Tekne names the saved readings by the content of `reader/kernel` and its neighbours, so a file added there would orphan 3 GB of readings.

## Errata and amendments
(added below with the time, before the run they affect)

**Amendment 1, 24 Dec, after the first development run and before any held-out run.** "Refused if seen fewer than C times" cannot be used: on development books, with 1,000 training books, even the loosest setting (three-token runs, seen once) accepts only 85.7% of real sentences, and four-token runs 57%. A real sentence of 25 words nearly always holds some run nobody wrote in these books. Kept as a reading in `tune-output-1.txt`. Changed rule, same three tables: a run (or a neighbour pair around a head) is held against a sentence only when it is *missing where it would be expected*: its two overlapping halves are each common, so by their counts it should have been seen E times, and it was seen far fewer. The measure is expected / (seen + 0.5); a sentence is refused when its worst run or pair passes a threshold. Thresholds, the window (3, 4 or both) and the adverb variant are still chosen on development books only, to the same rule (most corruptions refused with at least 96% of real development sentences accepted), then frozen. Pass marks unchanged.

**Amendment 2, 24 Dec, still development books only, before any held-out run.** The first "missing where expected" measure (a run against its two overlapping halves) did not tell corrupted from real (`tune-output-2.txt`): when two words are swapped the fault is already inside the halves. The measures now used, all from the three-token table and the dependents table (`tune-output-3.txt`, `tune-output-4-*.txt`): two neighbours against how common each is alone (pair); a word against the two words either side of it (mid); a run of three against a pair and the single beside it (side); a neighbour pair around a head against how common each is in that place (order). The four-token table is dropped (it added nothing on development books). The forms table gets a second step: when the next word has been seen fewer than 5 times after that lemma, the first letter of the next word is consulted instead (learned counts, no rule about vowels or sounds). The variant (adverbs as words or not) and the four thresholds are chosen on development books with the full training table, then frozen in `frozen.json`.

**Amendment 3, 24 Dec, after Part 1 and the smoke test, before the held-out run and Part 3.**
- The papers-and-law shelf holds charters in many languages, and the read-ahead kept some of their sentences. 11 of my 60 hand-read Part 1 sentences were not English or were scanning noise. Part 1 stays as drawn and is reported twice: all 600, and those that pass a learned test of being English (at least a quarter of the words are among the closed-kind words kept in `vocab.json`; no list of ours). The Part 3 fresh sample is drawn with that test. The check's development and held-out sets are left as planned (no test), so pass mark A is the harder one.
- The library form table is relearned without the first word of each sentence (the smoke test wrote "See" inside a sentence because imperatives mostly start one).
- Pass mark C uses 80 voice-run sentences marked by me before the check saw them (`voice-80-marks.json`): 35 good, 45 bad.

**Erratum, at landing.** The code went under `experiments/construct-pipeline/`, not a new top folder `construct/`: the repo already keeps experiments there. The scripts now take the instance, its saved readings and the voice run as handed-in variables with no default (`INSTANCE_ENV`, `READS_DIR`, `VOICE_RUN_DIR`), as the repo's independence rule asks; nothing else in them changed since the runs.
