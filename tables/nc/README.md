# Non-commercial tables

Everything in this folder was counted from material under a non-commercial licence (CC BY-NC-SA), says so in its own header (`noncommercial: true`, `licence`, `label`), and names the trees and licence of each language in it. Counts only: no sentence of any treebank is here.

- **Never sold.** They may be used and shared for research and other non-commercial ends, under the same licence, with the makers of the trees credited (each language's `from`).
- **Two modes** (`reader/the-fold/mode.mjs`, env `PANINI_MODE`): `noncommercial`, the default, reads these beside the released tables; `commercial` leaves every one of them out, as if this folder were not here. A language in a released table is never overridden from here.
- **Built** by the same scripts as the released tables, with `--nc` (`scripts/build-long-endings.mjs`, `scripts/build-inword-denial.mjs`): the door that hands out trees (`scripts/fitting-trees.mjs`) gives non-commercial ones only to a builder that says so.
- A codec learned from non-commercial trees is non-commercial whatever the mode: the mode governs tables in this repository, not the learned files of a language.
