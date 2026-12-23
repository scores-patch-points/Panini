# Pāṇini

**Pāṇini is the reader:** the pipeline that reads natural language into who did what to whom, with every part addressed in its source. Zenodotus is the library it reads from.
(The repo name is ASCII; the name is Pāṇini, after the grammarian of the kāraka roles.)

[HOW-WE-READ.md](HOW-WE-READ.md) says how a text is read. Every read is written to the instance's pharos log.

The front door, the parsers, the grammar loader, role labelling, clauses and referents are in [reader/](reader/README.md). The holograph tree is still in Zenodotus `native/`.

**What is here today**
- The reader's instructions, and the canon for laying a read out by layer (`reading/layers.mjs`, `reading/read.mjs`).
- The layered reader, which chooses which parser reads a sentence (`reading/layered-reader.mjs`).
- Per-language grammar tables learned from treebanks: which verbal features a word takes **in its place in the parse** (VerbForm, Mood, Tense, Voice, Aspect), so a plain past tense is read as a finite verb and not as a participle. Built from each language's own treebank train file (`scripts/build-featctx.mjs` → `tables/ud-featctx-<code>.json.gz`) and published only where the treebank's licence allows (`scripts/release-featctx.mjs` → `MANIFEST.json` with sha256).

The reader (`reader/adapters/text/feature-place.js`, called from `ud-parser.js`) loads a table from its priors dirs, `$FOLD_FEATCTX_DIR`, or fetches it once from `$FOLD_FEATCTX_URL` into its codec cache, checking the sha256. No table: the language is read as before, and that is a typed gap.

## No wrong door
Every repo of the Fold is a door into the whole: there is **no wrong door**. Whichever one you land in, these two answers are the same. The map: https://github.com/scores-patch-points/scores-patch-points.
- **To read a text:** there is one reader, Pāṇini: `readDocument` in `reader/reading.js` of [Panini](https://github.com/scores-patch-points/Panini). It turns a text into EOT, with kāraka roles and referents. It refuses to read unless the hyperlexicon answers: get the hyperlexicon running, never switch it off. No other repo owns a reader, and any other way of reading you find is old.
- **To install and start everything:** install Elinor, from [scores-patch-points/elinor](https://github.com/scores-patch-points/elinor) (private: ask for access), and follow its README. Do not put the parts together by hand. The parts stand alone, write to one shared log, Pharos, and do not call each other; an Elinor instance joins them.

**Here** is that reader, Pāṇini. One text is read once, through `readDocument`; [HOW-WE-READ.md](HOW-WE-READ.md) says how.

## Start here
[REGISTER.md](REGISTER.md): what was tried, what stands, the dead ends, and how to resume. Read it before building anything.

## The canon (owner, 2026-12-02)
[CANON.md](CANON.md): one text is read once by the canonical reader, laid out by layer from its EOT (`reading/`), with missing pieces named as gaps and every read written to the shared pharos. The reader is `reader/` here.

## Question words by slot (`tables/ud-whslots-<code>.json.gz`)
Each language's question adverbs (UD PronType Int or Rel) are placed in the slot they ask for, read from the word's own Wiktionary gloss (`scripts/build-whslots.mjs`): place → adhikaraṇa, time → kāla, reason → hetu, purpose → prayojana, means → karaṇa, source → apādāna; manner and degree stay kriyāviśeṣaṇa (not a kāraka) with their sort kept. A word whose glosses name two slots or none gets no entry (a typed gap). 52 words placed in 13 of 38 languages; the other 25 have no annotated question adverbs in their treebank or no matching gloss. Zenodotus `karaka-total.mjs` reads the table, so `where` is adhikaraṇa, `when` kāla, `why` hetu in the EOT.

## Measured (UD test split, 28 languages with a table and ≥ 20 finite sentences)
Finite main verb found 0.847 → 0.863; English 0.771 → 0.943. Eight languages better by more than 2 points, two worse (Faroese, Kazakh, about 5 points each). A back-off by place alone was tried and dropped: it made verbs finite that were not. 29 held parsers have no table (no treebank train file on the build machine).

## Tables with counts (rebuilt 2026-12-02, exploratory)
Each table now also files how often every shared ending (`end`) and every ambiguous word (`wordN`) took each reading; the older fields are unchanged, so a reader without the counting guess reads exactly as before. The gain needs Zenodotus [pull request 43](https://github.com/scores-patch-points/Zenodotus/pull/43). 37 languages (test files, up to 300 evenly spaced sentences each), old guess → counting guess: all verb features 82.3 → 84.0% (13 better by 2+ points, 1 worse), voice over 13 languages 80.4 → 83.1% (5 better, none worse), finite main verb 89.7 → 90.0% (3 better, 1 worse). Worse than no table: Kazakh, Komi Permyak, English voice. Details in `REGISTER.md`.

## A form met only one way is weighed too (2026-12-04, exploratory)
The build now files every verbal form's counts (`wordN`), not only forms met two ways or more, so one sighting no longer outvotes the place. Only the **English and Finnish** tables are rebuilt; the other tables are unchanged and read exactly as before. Needs the matching Zenodotus change (`feature-place.js`, branch `past-verb-one-sighting`). Numbers in `REGISTER.md`.

## Rule (owner, 2026-12-01): commercial-safe treebanks only
A table is built into a release only from a treebank whose licence allows commercial use (CC0, CC BY, CC BY-SA). Non-commercial (NC), no-derivatives (ND) and unknown licences are never released: `release-featctx.mjs` withholds and names them, and a table built from one stays out of `tables/`.

## Licence and attribution
Every table here is counts derived from a UD treebank licensed **CC BY-SA** (3.0 or 4.0); the tables are therefore released under CC BY-SA 4.0, with attribution to the treebanks named in `MANIFEST.json` (`treebank`, `licence`, `licenceFrom`). A table whose treebank licence is non-commercial, no-derivatives, or unknown is withheld by `release-featctx.mjs` and named.

## Rebuild
```
UD_TREEBANKS=<dir of UD_* treebanks> KHORA_PRIORS_DIR=<dir with ud-parser-*.json.gz> ZENODOTUS=<checkout> node scripts/build-featctx.mjs [codes]
UD_TREEBANKS=... node scripts/release-featctx.mjs <out dir>
```

## The UD bank (planned home)
`bank/` holds the manifests of the Universal Dependencies treebanks the build machine keeps (`INVENTORY.tsv`: language, treebank, sentences, tokens, licence; `PROVENANCE*.tsv`: where each came from). The treebanks themselves (2.8 GB; about 37 are non-commercial) are NOT committed: they are fetched from the UD releases into `$UD_TREEBANKS`, and only those whose licence allows derived data feed a published table.
The reading modules moved here in December 2026 ([reader/](reader/README.md)); Zenodotus keeps a one-line forward at each old path.

## Mood marking

`reading/mood-marking.mjs <treebanks> <ud-codecs.json>` writes `tables/mood-marking.json`: the languages whose releasable treebanks never write `Mood=Ind` (counts only, CC BY-SA 4.0, treebanks named per language). janus reads it at `FOLD_MOOD_MARKING`.

## Helpers with no mood

`reading/helper-mood.mjs <treebanks> <ud-codecs.json>` writes `tables/helper-mood.json`: the auxiliaries a language never writes a mood on (counts only, CC BY-SA 4.0, treebanks named per language), each marked a hedge or not by its grammar pack. janus reads it at `FOLD_HELPER_MOOD`: under a helper that is no hedge ("shall", "must") a clause is stated, as `grammar-ud` already reads it; under a hedge ("may", "might") it is not.

## Finding and judging reading fixes (2026-12-05, exploratory)

- `reading/slot-surprise.mjs <stem> <.conllu>`: ranks the EOT grammar's slots by what may need work.
- `reading/translated-grade.mjs <stem> <PUD .conllu>`: grades oblique roles against the same sentences in English.
- `reading/marker-bar.mjs <stem> <PUD .conllu> <vibhakti.json> <out.json>`: keeps a role marker only if it clears the bar on half the pairs and reports the other half.
- `reading/marker-project.mjs <stem> <PUD .conllu> <out.json>`: learns a role per marker from the translations (measured weak: see REGISTER.md).

All take their checkouts and treebanks from the environment (see each file's head). What they measured, and what died, is in `REGISTER.md`.

## The marker translation table (2026-12-16, exploratory)

- `tables/marker-translation.json`: every grammatical marker that Universal Dependencies (66 universal feature pages, 328 values, 220 language-specific features) and UniMorph (24 categories, 310 tags) name, joined where the two mean the same (71 pairs), with the verbal markers nested as paths (322 of 41,580 possible tuples occur in the 38 languages' tables) and a cube placement where one has been made. **Every placement is a typed gap** (rules 13 and 14): nothing has measured it. The counts are a floor, not a total.
- Every source is fingerprinted: each file read is hashed, each source has its commit, licence and a rollup hash, each row names its file and that file's hash, the three hand layers are hashed, and the table carries its own hash. `reader/tests/marker-translation.test.mjs` recomputes all of it.
- `reading/marker-translation.mjs --ud <UD docs> --unimorph <um-canonicalize> --wals <WALS cldf> --grambank <Grambank cldf>`: rebuilds it. The folders are handed in; there is no default.
- `reading/marker-layers.mjs`, `reading/marker-crosswalk.mjs`, `reading/marker-candidates.mjs`: the three hand layers. A row may hold several live candidate placements, each with its evidence, and an axis they disagree on is `superposed` (narrows nothing, keeps the candidates). `hypercube/FALSIFY-PLACEMENTS.md` reads existing results against the placements; `hypercube/PRIOR-ART-MARKERS.md` is the prior art, from search summaries and not read in the papers. `reading/marker-typing.mjs`: types a figure as marked, inferred (carrier and rule recorded) or open; a mark beats an inference.
- `hypercube/PROMPT-EMBEDDING-ABLATION.md`: a prompt for running, on a machine with the models and treebanks, the experiment that looks for each position's signature in embeddings. Not run.
