# reader/

This is the one reader. Its door is `readDocument` in [reading.js](reading.js). It moved here from Zenodotus `native/` ([MOVE-PLAN.md](../MOVE-PLAN.md)). Layout and file names are Zenodotus', with `native/` renamed `reader/`.

**Here:** the front door, the parser and its trainer, the grammar loader, role labels, clauses and referents, and what they import, with their tests and the data that may be released. Zenodotus keeps a one-line re-export at each old path.
**Not here:** the holograph tree (`text-mereology.mjs`), still in Zenodotus `native/`.

## Where it looks for priors
`KHORA_PRIORS_DIR`, else `janus/priors` beside this repo; then `reader/priors-shipped/`; then the priors this repo does not ship, which the library holds (`Zenodotus/derived-priors/reader-held-back/`, beside this repo, or in the checkout `FOLD_LIBRARY` names). A missing prior is a typed gap.

## Licences
Code: MIT ([LICENSE](../LICENSE)). `tables/`: CC BY-SA 4.0. Data under `reader/`: each file's own source, listed in [DATA-LICENCES.tsv](DATA-LICENCES.tsv).

## Tests
```
node --test reader/tests/*.test.* reader/adapters/text/*.test.mjs reader/kernel/*.test.mjs reader/the-fold/*.test.mjs
```
