# Filling the remaining gaps from Pāṇini's apparatus (2026-12-02, written and frozen before any count)

Owner, 2026-12-02: "just keep doing your work". After `RESULT-PANINI-FIRST.md` (20 empty operator-by-layer cells) and `RESULT-PANINI-EVA.md` (EVA filled at every layer) 15 cells are still empty: morpheme DEF, REC; word REC; phrase NUL, INS; sentence NUL, SIG, INS, DEF; discourse NUL, INS, CON, SYN, DEF, REC. This preregistration adds a row for twelve of them and says plainly that three (discourse INS, SYN, DEF) have no observable I can find.

**This is my reading, not the owner's review.** The earlier tables were frozen after the owner's accept; this one was not shown to the owner first, because the owner said to keep working. Any row the owner corrects becomes a new preregistration; nothing here is changed after the first count.

## Rows
`hypercube/panini-typing-gaps.json` (schema `PaniniTypingGaps@1`), **sha256 997f435afc70186a09a6ba40e54868b9cff10c470346e44f570b5b8f9c411a39**: 13 positions with an observable (12 cells) and 3 cells with none. Grains by the order-of-difference rule of `THE-THREE-MATHEMATICS.md` section III. Every position but one is **Figure**: the Pattern reading (a change to the next ground) needs a witness that spans two sentences or two levels, which the treebank annotation does not give, so no Pattern row is claimed; the one Ground-row besides morpheme DEF is the sentence's mood marking. The rows, with their Pāṇinian category and observable, are in the file and are not repeated here.

## Hypothesis and report (one run, same data and counting as `panini-eva.mjs`)
- **H1:** each of the 13 positions has at least one witness. **Killed** for any with none; each such cell is then an annotation gap or a hole, and the result lists the treebanks that carry the feature at all.
- **Reported:** witnesses per position and per language; how many of the 54 operator-by-layer cells now have a witness (34 + the EVA fill + these); the gaps that remain.
- No null is run (H1 only), so nothing is said about chance.

## Not claimed
That a witness is an instance of the operator; that the Pāṇinian category fits (the reading is mine, from memory, no sūtra numbers are used); that the grains are right; that a Figure-only table says anything about Ground and Pattern.
