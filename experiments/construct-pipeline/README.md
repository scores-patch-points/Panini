# construct-pipeline (2026-12-24, EXPLORATORY)

The way back from meaning to words as explicit stages, with a strict check that is not the parser. Plan and pass marks: `PLAN.md`. Result, with every missed pass mark: `RESULT.md`.

- `check.mjs` : the strict check. `load(dir, variant)`, `judge(T, rows, thresholds)`, `badness(...)`. Learned tables only; it never builds a reading.
- `construct.mjs` : the stages (form, order candidates, form before the next word, check, fall to the next candidate), with a `trail` of what each did.
- `learn.mjs`, `vocab.mjs`, `learn-grammar.mjs` : how the tables are computed from the reader's saved readings. Seed `construct-1`; book sets in `split.mjs`.
- `frozen.json` : the settings chosen on development books before the held-out run.

**Not wired into the reader.** Nothing under `reader/` is touched or imported differently: the saved readings are named by the content of that folder.

**To run**, hand it three things (no defaults; it refuses without them): `INSTANCE_ENV` = the `env.json` of an instance that starts whole (it names the reader, the priors and the library index), `READS_DIR` = the folder of that instance's saved readings, `VOICE_RUN_DIR` = the folder of the voice run whose books are left out and whose sentences pass mark C uses. Then, in a work folder holding these scripts: `manifest.mjs`, `split.mjs`, `vocab.mjs`, `vocab-counts.mjs`, `learn.mjs train A3,B3`, `learn-grammar.mjs`, `tune4.mjs tables-train`, `final.mjs`, `part1.mjs`, `part3.mjs`.

**The learned tables are not in git** (24 MB raw, 4.0 MB compressed): the recipe is the scripts above, the seed is `construct-1`, and the checksums of the tables this result was measured with are in `RESULT.md`. Neither are the hand-read sentences; the mark files hold numbers only.

**Hand marks are one reader's** (the agent that ran this), made blind where the result says so.

**Typed gaps** (hand-set, not measured): the 20-to-1 ratio and the 5 / 200 sightings in the form table; keeping a closed-kind word as itself at 50 sightings and an adverb at 2,000 in 600 books. The four thresholds in `frozen.json` were chosen on development books.

**Patterns on written characters** in these files (the last mark of a sentence, closing up marks and endings, a capital first letter, curly to straight quotes) are surface handling of what the realizer writes, not reading of language.

**Known faults.** The check is not yet a last gate: it passes about half of the bad word orders the realizer makes, it has never seen a question and refuses any sentence ending in "?", and it holds a common spelling against an attested rarer one. See "What I would fix next" in `RESULT.md`.
