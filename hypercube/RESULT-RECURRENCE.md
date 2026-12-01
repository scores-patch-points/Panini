# Result: per-layer recurrence of the 27 phaseposts (2026-12-01, one run, PREREG-RECURRENCE.md at 2bd8140)

Data: the TEST split (dev when none) of the 38 commercial-safe UD treebanks behind the Panini tables; 349 observed categories (feature values, UPOS, relations), 2.1 million observations. Raw numbers: `RESULT-RECURRENCE.json` (matrix, unplaced, per language).

| | result |
|---|---|
| positions populated | **51 of 162** (morpheme 24 of 27, word 11, phrase 4, clause 4, sentence 5, discourse 3) |
| **H1** all 162 populated | **killed**: 111 positions have no witness |
| **H2** more populated than a shuffled table | **killed**: real 51; shuffled median 90, 95th percentile 94, maximum 99 of 1,000 |
| **H3** every cell at two or more layers | **killed** for 12 of 27 cells: 2 at no layer (NUL·Figure, INS·Ground), 10 at one layer (nine at morpheme only: SIG·Ground, INS·Figure, INS·Pattern, DEF·Ground, DEF·Pattern, EVA·Figure, REC·Ground, REC·Figure, REC·Pattern; one at sentence only: SYN·Ground). 15 cells reach two or more layers |

## What this does and does not say
- It does **not** say the 27 do not recur. The cell of an observation comes from the only typing there is (`kernel/universal-grammar.js`), which the theory's writers declared. This run asks whether that typing reaches the positions. It does not, and the reason is visible in the matrix.
- **Why the counts look like this.** The table sends *relations* only to the Structure cells (SEG, CON, SYN at the three grains), so the phrase, clause, sentence and discourse layers, which are populated from relations, can only ever show those cells (4, 4, 5 and 3 positions). Morpheme and word layers are populated from features and word classes, which the table spreads over the other operators. A recurrence of all 27 at every layer would need the table to type relations of every layer into the other operators too; it has no such entries.
- **The shuffled null is not a fair rival** to a table made on purpose: any deliberate department mapping concentrates categories, so it will sit below a random spread. "Killed" in H2 means: the typing does not give more coverage than chance would, not that it is wrong.
- The layer lists were the writer's design (fixed in the preregistration, not tuned). A different assignment of relations to layers would move counts; the structural point (relations reach only SEG, CON, SYN) would not move.
- Not placed by the table at all: 106 kinds of feature value (largest: PunctType=Comm 3,727; PunctType=Peri 2,304; Mutation=SM 1,893; Subcat=Tran 1,650; Subcat=Intr 1,206). Not in any layer list: `punct` not at the root (43,258), `dep` (1,511), `goeswith` (53).

## What would be a test of recurrence
Positions at more than one layer typed by a giver other than this table (Open 4 of THE-GRAMMATICAL-HYPERCUBE.md): for example a gold with roles at the clause layer and a second, independent giver at each of the others. Nothing of that kind is held here. This result says where the typing is empty, which is what would have to be filled first: the 111 positions in `RESULT-RECURRENCE.json`.
