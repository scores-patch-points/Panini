# Pāṇini

**Pāṇini is the reader:** the pipeline that reads natural language into who did what to whom, with every part addressed in its source. Zenodotus is the library it reads from.
(The repo name is ASCII; the name is Pāṇini, after the grammarian of the kāraka roles.)

## No wrong door
This repo is one part of Elinor. No repo holds her, and no part runs alone as her.
- **To get, start or talk with her:** the hub, `scores-patch-points/elinor` (private). Follow its README. Do not put the parts together by hand.
- **To read a text:** the one reader, `readDocument` in `reader/reading.js` of [Panini](https://github.com/scores-patch-points/Panini). No dictionary, no read.
- **To add work:** [the map](https://github.com/scores-patch-points/scores-patch-points) says which repo. Parts never call each other: they write to the instance's one log, Pharos.

**Here** is that reader. One text is read once, through `readDocument`.

[HOW-WE-READ.md](HOW-WE-READ.md) says how a text is read. Every read is written to the instance's pharos log.

**Not all of it is here yet.** The front door, the parser, grammar loader, role labelling and clauses are in [reader/](reader/README.md) ([MOVE-PLAN.md](MOVE-PLAN.md)). The holograph tree, referent tracking and claim cutting are still in Zenodotus `native/`.

**What is here today**
- The reader's instructions, and the canon for laying a read out by layer (`reading/layers.mjs`, `reading/read.mjs`).
- The layered reader, which chooses which parser reads a sentence (`reading/layered-reader.mjs`).
- Per-language grammar tables learned from treebanks: which verbal features a word takes **in its place in the parse** (VerbForm, Mood, Tense, Voice, Aspect), so a plain past tense is read as a finite verb and not as a participle. Built from each language's own treebank train file (`scripts/build-featctx.mjs` → `tables/ud-featctx-<code>.json.gz`) and published only where the treebank's licence allows (`scripts/release-featctx.mjs` → `MANIFEST.json` with sha256).

The reader (`reader/adapters/text/feature-place.js`, called from `ud-parser.js`) loads a table from its priors dirs, `$FOLD_FEATCTX_DIR`, or fetches it once from `$FOLD_FEATCTX_URL` into its codec cache, checking the sha256. No table: the language is read as before, and that is a typed gap.

## Start here
[REGISTER.md](REGISTER.md): what was tried, what stands and the dead ends. Read it before building anything. Its "Resume here" is the state of 2026-12-02 and is not how to get or start Elinor: see No wrong door above.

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

## Rule (owner, 2026-12-23): this is never sold, so non-commercial data may be used
It replaces the rule of 2026-12-01 (commercial-safe treebanks only). A table may be released from a treebank under CC0, CC BY, CC BY-SA or CC BY-NC-SA. No-derivatives (ND), research-only and unknown licences are still never released. One table is never counted from both a CC BY-SA and a CC BY-NC-SA treebank: their terms cannot both be kept, so each stands in its own file and says its licence. `release-featctx.mjs` still withholds the non-commercial ones and names them; the feature tables in `tables/` today are the commercial-safe ones. **Not kept by every table (2026-12-25):** `tables/whom.json` was learned from CC BY, CC BY-SA, CC BY-NC, CC BY-NC-SA and CLARIN-LT PUB sets together (its own `learnedFrom` lists them) and no script here rebuilds it; `tables/lean-by-definition.json` is anchored on it. Both say `"noncommercial": true`. This is an open fault, not an exception to the rule.

## Licence and attribution
The feature, question-word and lemma tables (`ud-featctx-*`, `ud-whslots-*`, `ud-lemmaform-eng`; `"status": "released"` in `MANIFEST.json`) are counts derived from UD treebanks licensed CC BY or **CC BY-SA** (3.0 or 4.0); they are released under CC BY-SA 4.0, with attribution to the treebanks named in `MANIFEST.json` (`treebank`, `licence`, `licenceFrom`). A table whose treebank licence is non-commercial, no-derivatives, or unknown is withheld by `release-featctx.mjs` and named.

The other tables in `tables/` are not all of that kind. `MANIFEST.json` names each of them too (`"status": "in-repo"`, written by `scripts/manifest-tables.mjs`; a test fails when a table is missing or changed) with the licence its own header states and nothing more: where the header states none, the entry says `"licence": null`, which is a gap to close and not a grant. Three say `"noncommercial": true` (`whom.json`, `lean-by-definition.json`, `saying-verbs-eng.json`; the last for the reason given below). `denial-direction.json` is a direction in an embedding model's space, made from model-written pairs. Nothing here may be sold.

### The verbs of saying (`tables/saying-verbs-eng.json`, counted again 2026-12-25)
Not counted from a treebank but from library texts (Zenodotus): only texts whose own front matter states public domain, CC0 or CC BY; a text that states no licence, or any other, is left out, and so are share-alike texts (see the rule above). A label can be wrong, so the labels were checked, and 38 texts are left out for it (`scripts/saying-licence-doubts.tsv`): every text from Project Gutenberg was looked up in Project Gutenberg's own catalogue (`scripts/saying-gutenberg-rights.py`: 19 of 3,287 are copyrighted there), and every rights notice found in the counted texts was read (19 more claim copyright from 1964 on, reserve all rights in a modern text, or name a licence not counted here; an agent's reading, not a legal review). Letters released by a regulator are not taken as public domain. The texts and their licences are in `tables/saying-verbs-eng.sources.tsv` (ids and licence names, no text), the checksums in `tables/saying-verbs-eng.sha256`. The table is lemmas and two rates. It is released under **CC BY-NC-SA 4.0** and says `"noncommercial": true`. No text counted asks for that: the readings it was counted over were made with an English tagger relearned on EWT (CC BY-SA 4.0), GUM (CC BY-NC-SA 4.0) and CHILDES (CC BY-SA 4.0), which is not published. Whether a list of lemmas counted over other texts takes its tagger's licences is not settled here; if it does, that tagger's mix is the open fault named above, one step removed, and a count over readings by the published reader (EWT only) would close it (timed at about five hours, not done). About a fifth of the sentences counted are from texts in other languages, as the English reader read them; the first list was counted the same way. Rebuild: `scripts/saying-sources.py`, `scripts/saying-concordance.py`, `scripts/learn-saying.py`, `scripts/saying-table.py`, in that order; each says what it takes. Nothing in it is random: the same texts and readings give the same bytes. The first list (`tables/ud-saying-verbs.json`, counted over the whole library) is not in the repository and is never committed; git ignores its path.

## Rebuild
```
UD_TREEBANKS=<dir of UD_* treebanks> KHORA_PRIORS_DIR=<dir with ud-parser-*.json.gz> ZENODOTUS=<checkout> node scripts/build-featctx.mjs [codes]
UD_TREEBANKS=... node scripts/release-featctx.mjs <out dir>
```

## Learn a language again (2026-12-25)
`node scripts/relearn.mjs <code> --out <empty folder> [--published <folder of published codecs>]` learns one language from nothing: it fetches the treebank and word list its recipe names, checks them by hash, learns the parser, cutter and grammar, counts the language's own tables, and says how each file differs from the published one. No neural model has a hand in it. Two runs give the same bytes.
- `bank/SOURCES.jsonl`: texts other people have marked, one line each: who gives it, what is marked, by hand or by machine, its licence and where that was read (`open`, `noncommercial`, `check` = nobody here has read it, `refused`). `chain/marked.mjs` sets a file of one down on the log, whole, as what its giver says. `bank/SOURCES-treebanks.jsonl` is the same for 477 treebanks (`scripts/register-treebanks.mjs`); `bank/SCHEMAS-*.jsonl` hold every file's fields, counts, hash and commit, and none of its text; `bank/SAME-HAND.jsonl` says which of them republish another's marks.
- `bank/CODEC-RECIPES.tsv`: how each of the 83 published codecs was learned, read off the codec (`scripts/codec-recipes.mjs`), and how its treebank says the trees were made. The commit is the one that holds the codec's own fitting file, found by hash (`scripts/find-commits.mjs`). The command refuses a recipe with a hole, a non-commercial treebank, or a file that is not the one named.
- `bank/WORD-LISTS.tsv`: the word list (UniMorph) of each codec that used one, pinned at its head on 2026-12-25. Which version the published codec used is not stated anywhere.
- `bank/LEDGER.tsv`: one row for every learned file an install reads: builder, source, licence, seed, the outside neural model that had a hand (`bank/NEURAL-HANDS.tsv`), and whether it was learned again (`bank/RELEARNED.tsv`). Made by `scripts/ledger.mjs`; a test fails when a table here has no row.
- Order: codec; then its tagger again without the word list, where the release did so; then `ud-featctx` and `ud-lemmaform`; then `passive-subject` and `word-sorts`, which read with the codec and the dictionary. A changed codec makes every later table stale.
- What the command makes is not scrubbed. A treebank holds e-mail and web addresses, and a codec learned from it holds them too: the published codecs had them taken out afterwards, so do not publish its output as it stands.

## The UD bank (planned home)
`bank/` holds the manifests of the Universal Dependencies treebanks the build machine keeps (`INVENTORY.tsv`: language, treebank, sentences, tokens, licence; `PROVENANCE*.tsv`: where each came from). The treebanks themselves (2.8 GB; about 37 are non-commercial) are NOT committed: they are fetched from the UD releases into `$UD_TREEBANKS`, and only those whose licence allows derived data feed a published table.
`bank/HELD-OUT.tsv` (2026-12-25) names the sentences of each treebank that no table builder may count from: the whole test file of a treebank that has a train file, every tenth sentence (index mod 10 = 9, the ones its codec held out) of a treebank with one file. The builders of the reader tables (`build-word-sorts`, `build-predicate-witness`, `build-short-sayings`, `build-understood-subject`) get their trees only through `scripts/fitting-trees.mjs`, which never opens a held-out file, reads the licence from the treebank's own `LICENSE.txt` and refuses one at odds with the inventory, and pools the other permitted treebanks of a language whose codec's own treebank may not be released. `build-word-sorts --join` adds a language only if, on its own cross-fit, the dictionary weighed is not below the tagger alone and is above the dictionary dealt among words (`reader/tests/fitting-trees.test.mjs`).

The dictionary is weighed in 54 languages and predicates are counted in 68 (2026-12-25; before: 8 and 1). `tables/word-sorts.json` and `tables/predicate-witness.json` gained every codec language whose trees may be released and, for word-sorts, that passed the join gate; the entries that were on main are as they were. Measured once on held-out trees read through the full door, against the same reader without the new entries: word class of words the codec never met 63.6% to 65.4% (2,209 to 2,271 of 3,471); the subject of the root in short sentences 64.0% to 65.3%; with the new entries dealt among their keys both fall below the reader without them. On short hand-written talk the gain is small. Not here: the languages whose codec is released as non-commercial (Arabic, Galician, Hindi, Italian, Polish and nine with no permitted trees), and the fourteen the join gate left out of word-sorts.

A codec is enough to be a known language (2026-12-25): where no word-class prior (`pos-<stem>.json`) is filed beside a held codec, one is read off the codec's own word list and the read says so (gap `pos_prior_from_codec`, with the codec's own held-out score). Five published codecs had none and were refused by the full door: Alemannic, Pashto, Persian, Skolt Sami, Yiddish.

The reading modules (`ud-parser`, `ud-tokenize`, `grammar-ud`, `english-parser`, `grammar-packs`, `feature-place`) are here now, in `reader/adapters/text/`. Zenodotus `native/reading.js` only forwards to `reader/reading.js`.

## Mood marking

`reading/mood-marking.mjs <treebanks> <ud-codecs.json>` writes `tables/mood-marking.json`: the languages whose releasable treebanks never write `Mood=Ind` (counts only, CC BY-SA 4.0, treebanks named per language). It reaches janus on the log (`panini.table`).

## Helpers with no mood

`reading/helper-mood.mjs <treebanks> <ud-codecs.json>` writes `tables/helper-mood.json`: the auxiliaries a language never writes a mood on (counts only, CC BY-SA 4.0, treebanks named per language), each marked a hedge or not by its grammar pack. It reaches janus on the log (`panini.table`): under a helper that is no hedge ("shall", "must") a clause is stated, as `grammar-ud` already reads it; under a hedge ("may", "might") it is not.

`reading/quantity-words.mjs <treebanks> <language-aliases.json>` writes `tables/quantity-words.json`: per language, the words that say "every", "none", "some", and the words that deny (`PronType=Tot`, `Neg`, `Ind`; `Polarity=Neg`), for the languages whose reader files leave those marks out (counts only, CC BY-SA 4.0, treebanks named per language). A word takes the value its own releasable treebanks mark; where they never write "every", the value the same sentences hold in the languages that do (development, leave one language out, sentences not learned from: 91.6% of tokens given were right, 68.5% found). **Nothing reads it yet** (exploratory): a reader step that wrote the missing mark from it was scored once on fresh statements in 16 languages on 2026-12-25 and moved 47 to 53 of 112, short of its mark, so it was not landed.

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

Our own code: PolyForm Noncommercial 1.0.0 ([LICENSE](LICENSE)). The tables keep the licences above.
