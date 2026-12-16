# Goldens: ping a baseline

Ten questions with known answers, run against a baseline folder in about two seconds. The folder is handed in; this repo holds none of the texts.

```
node alt/reading-the-library/goldens/ping.mjs <baseline folder>
node alt/reading-the-library/goldens/ping.mjs <baseline folder> "who arrested Mabini?"
```

A baseline folder holds `docs/` (the witness files), `full/` (`reading/read.mjs --full` output, one per file), `selection.json` (each file's name in the library) and `parser/` (an English UD parser; or set `KHORA_PRIORS_DIR`). The goldens are written against baseline v0, the 32 witnesses described in `../README.md`.

It answers two shapes of question so far: `who <verb> <name>?` and `who said "<a phrase>"`. Goldens on the public-domain Mabini text quote it. Goldens on interviews and articles licensed for non-commercial use point at the line instead, by the file's sha256 and a character range.

## The measurement of who-said-what

```
node alt/reading-the-library/goldens/score.mjs <baseline folder> --fresh
```

`sample.json` and `sample-fresh.json` are 90 sentences each: three per document from the 30 documents that are not the Mabini text, taken in order of sha256 of `file:sentence` (ranks 0 to 2, then 3 to 5). They hold file names and offsets only. `labels*.txt` is one letter per sentence, written by Claude from reading each sentence before any answer was computed; no person has checked them. `--fresh` is the held-out set. The other one was used to fix bugs and is development data.
