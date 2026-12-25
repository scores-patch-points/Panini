# The canon: one read, laid out by layer

Owner, 2026-12-02: "wire this all together and make the panini repo canonize this and write to the pharos."

## Rules
1. **One reading path.** A text is read once, by the canonical reader (`reader/reading.js#readDocument`; Zenodotus `native/reading.js` only forwards to it). `reading/` composes what that read returns; there is no second reader.
2. **Everything passes through EOT.** Layers are laid out from the read's EOT records (`EOTRich@1`: the parse lines and the meaning nodes with their cube cells).
3. **Nothing is done off the record.** The reader writes its read to pharos itself; `reading/read.mjs` also writes a `panini.read.layers` entry (hash, counts, gap names; never the text) or a `panini.read.refused` entry, through `gate.work()`. A missing setting is refused by name.
4. **What is missing is a named gap**, never filled by a guess.
5. **The number of layers is open.** The six below are a working list, not a claim.

## Record: `PaniniLayers@1` (`reading/layers.mjs`)
| layer (working) | what the record holds | comes from | not there (gap) | evidence so far |
|---|---|---|---|---|
| morpheme | lemma, features with cube cell and basis, relation subtype | EOT meaning nodes; parse lines for function words (no cell) | word parts are not cut (`no_morpheme_cut`) | none for a cut |
| word | form, lemma, part of speech, head, relation, cell | EOT parse lines and nodes | | raw-letter predictor sees word starts, 33 of 33 languages |
| phrase | a word and everything under it (2+ words, not a clause head) | the parse tree | a derivation, not an annotation | predictor does not see them (17 of 33) |
| clause | clause tree: parent, relation, depth, marker, subject, predicate, object, polarity | `nested-clauses.js#clausesOf` | | predictor does not see them (4 of 33) |
| sentence | order, offset | the read | | punctuation breaks align with syntax, 21 of 22 languages |
| discourse | the read's pronouns; apposition links (English only) | the read; `discourse-referents.js` | no coreference resolver (`no_coreference`) | CorefUD tests only, not wired |
| roles (across layers) | the Pāṇini label of each word and how it was got | `karaka-total.mjs#karakaRows` | | scorecard: adds at most 0.002 R² over plain UD relations; hurts from raw text |

## Not claimed
That the layers are right, that there are six, or that the cube adds meaning beyond UD. `hypercube/RESULT-SCORECARD-2.md` is the number to move. Known reader errors found while wiring are in the log, not patched here: fix them at the earliest wrong stage in the reader.

## Run
This lays one read out by layer, with its environment set by hand. Not the way to Elinor. Hub: scores-patch-points/elinor (private). Reader: readDocument, reader/reading.js, scores-patch-points/Panini. Map: scores-patch-points/scores-patch-points.
```
ZENODOTUS=<checkout> FOLD_FEATCTX_DIR=<Panini/tables> KHORA_PRIORS_DIR=<priors> PHAROS_REPO=<pharos, branch work-log> PANINI_PHAROS=<shared log dir> node reading/read.mjs <iso639-3> <textfile> [--full out.json]
```
The verbal-feature tables are read by `reader/adapters/text/feature-place.js`.
