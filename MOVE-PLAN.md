# Plan: move the reader into Panini

## Status
The front door moved on 2026-12-14: `reader/reading.js` here is the reader, and Zenodotus `native/reading.js` forwards to it. What follows is the plan as it was written.

## Status, 2026-12-07: approved; stage 1 proposed
The owner has since ruled that the whole reader moves here and that Zenodotus is only a library. That replaces "Scope of this move: the 29" below; those files (31 on today's main) are stage 1.
- **Stage 1:** the closed set, with its history, tests and the releasable part of `priors-shipped/`. On fixed inputs its output is byte-identical before and after.
- **Stage 2:** everything else the reader needs: the door `reading.js`, referent tracking, the tree, claim cutting (with janus' clause cutter), the baseline and the reading documents.
- **Licence:** data whose source forbids commercial use, or is not established, is not copied here, in the tree or in history. It stays in Zenodotus `derived-priors/reader-held-back/`.
- **The log:** writing every read to the instance's pharos log is its own change, after the move.

## The plan as first written (2026-12-02)
Asked by the owner, 2026-12-02 ("Yes, plan the move"). Earlier rulings it follows: Panini is to be the reading pipeline (2026-12-01); one reading path, even if it reads worse (2026-12-01). Nothing here is done.

Measured on Zenodotus branch `feature-place-tables` at cd980f61 (6 commits ahead of `main`, 4 behind; main at afe41f8a). Counts are from static and literal-string imports in tracked `.js`/`.mjs` files; an import built at run time would be missed.

## What "the reader" is, by size
| set | entry points | files it needs | code |
|---|---|---|---|
| codec (reads and trains) | `ud-parser.js`, `ud-tokenize.js`, `train-ud-language.mjs` | 9 | 0.17 MB |
| grammar loader | `grammar-ud.js` | 22 | 0.35 MB |
| roles and clauses | `karaka-total.mjs`, `nested-clauses.js` | 4 | 0.06 MB |
| **those three together** | | **29, and closed: they import nothing outside the 29** | |
| the canonical door | `reading.js` | 99 static, 129 with lazy imports | 1.8 to 2.25 MB |

## Scope of this move: the 29
They are closed, so Panini can hold them with no import back into Zenodotus. The door (`reading.js`) stays where it is and keeps being the one path; it reaches the 29 through re-exports. Where the door finally lives (Panini, or khora as the perceiver) is a separate decision, not made here.

Shared by other code (outside importers, tests and evals excluded): `kernel/cube.js` 46, `english-parser.js` 29, `prior-source.mjs` 18, `wordclass.js` 15, `eot-rich.js` 14, `grain-typing.js` 14, `language-grammar.js` 11, `karaka-total.mjs` 10, the rest 6 or fewer, seven none. So every moved path needs a re-export left behind.

## Before any file moves (each is the owner's call)
1. **Owner of canonical parsing.** On 2026-11-30 the "Work assessment and gaps" session was given sole say over what lands on main for this. This plan goes to it, or the owner reassigns.
2. **Branch.** Merge or rebase `feature-place-tables` on `main` first, so the move starts from one reader.
3. **Licence.** Both repositories are public. Zenodotus carries a LICENSE file; Panini has none for code (its README licenses the tables CC BY-SA 4.0). Moved code needs a stated licence in Panini.
4. **Map.** Panini needs its card in the nexus manifest; Zenodotus's card already says the reading machinery does not belong there. A nexus rule or manifest change makes repo checks fail until the kits are reinstalled.

## Steps
1. **Baseline.** On the starting commit, record: the EOT output of the 29-file reader on fixed texts in every language with a held parser; per-file test counts; the scorecard read condition's inputs. Store hashes, not a score.
2. **Copy.** Put the 29 files in `Panini/reader/`, same relative layout, with their tests. Priors stay in the priors home; nothing is retrained in this step. No behaviour change, no renaming, no split.
3. **Check Panini alone.** Its output on the fixed texts is byte-identical to the baseline.
4. **Switch.** Each old Zenodotus path becomes a re-export of the Panini file. Zenodotus declares Panini as a need in `holon.json` with how to get it. Re-run tests: same counts per file as the baseline; same bytes of output. The old copies are gone in the same commit, so there is never a second reader.
5. **Repoint importers** in small batches (khora included), then delete each re-export when it has none.
6. **Afterwards, separately:** split the reader by what it does (locate: cuts, edges, constructions; mark: tags, features, labels; interpret: roles) and score each. That reading of the three mathematics is a nomination to be tested, not part of the move.

## Acceptance
Identical EOT bytes and identical per-file test counts. No threshold is chosen. Any difference stops the step and is reported as a difference, not repaired downstream.

## Risks
- A static re-export from a sibling checkout fails with a plain module-not-found if Panini is missing, not a typed refusal. Either the door checks the need before importing, or Panini is installed as a pinned package. Choose at step 4.
- Code that runs in a browser or is served by path (`karaka-total.mjs` has a Node check) may not reach a sibling directory. Needs a check before step 4.
- Scripts that read these files as text (hash pins, ratchets such as the text-regex ratchet) will see new paths.
- `train-ud-language.mjs` writes into `janus/priors` relative to the working directory; its output path must be named explicitly after the move.

## Not in this plan
Retraining any parser (the Spanish retrain runs separately, into its own folder). Changing what the reader reads.
