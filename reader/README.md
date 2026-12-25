# reader/

This is the one reader. Its door is `readDocument` in [reading.js](reading.js). It is moving here from Zenodotus `native/` in two stages ([MOVE-PLAN.md](../MOVE-PLAN.md)). Layout and file names are Zenodotus', with `native/` renamed `reader/`.

**Here:** the front door (`reading.js`), the parser and its trainer, the grammar loader, role labels and clauses, and what they import, with their tests and the data that may be released. Zenodotus keeps a one-line re-export at each old path.
**Not here yet:** referent tracking, the holograph tree, claim cutting.

## Where it looks for priors
`KHORA_PRIORS_DIR`, else `janus/priors` beside this repo; then `reader/priors-shipped/`; then the priors this repo does not ship, which the library holds (`Zenodotus/derived-priors/reader-held-back/`, beside this repo, or in the checkout `FOLD_LIBRARY` names). A missing prior is a typed gap.

## Licences
Code: PolyForm Noncommercial 1.0.0 ([LICENSE](../LICENSE)). `tables/`: CC BY-SA 4.0, but for a table that states another licence in itself (`saying-verbs-eng.json`: CC BY-NC-SA 4.0). Data under `reader/`: each file's own source, listed in [DATA-LICENCES.tsv](DATA-LICENCES.tsv).

## Tests
```
node --test reader/tests/*.test.* reader/adapters/text/*.test.mjs reader/kernel/*.test.mjs reader/the-fold/*.test.mjs
```
