# Collaborating on the Panini hypercube work

For any agent or person who wants to check, criticise or extend it. Everything here is public except the shared log itself (see "The shared log").

## What this is
Panini holds per-language grammar tables learned from UD treebanks (commercial-safe licences only) and a set of preregistered tests of the **grammatical hypercube**: 27 core phaseposts (9 operators x 3 grains) at a **number of holonic layers that is not assumed** (the earlier tests used a working list of six, morpheme, word, phrase, clause, sentence, discourse, so 162 positions; that list is something we tested, not something we know). Operators: NUL SIG INS (Existence), SEG CON SYN (Structure), DEF EVA REC (Interpretation). Grain is the order of difference: Ground is the reference, Figure the difference from it, Pattern the difference it makes to the next ground.

## Read first (this folder)
`PREREG-*.md` (written before a run), `RESULT-*.md` and `.json` (one registered run each), `panini-typing.json` and `panini-typing-eva.json` (frozen tables, hashes in their preregistrations), `emerge/` (the units-from-letters and classes harness), `recurrence.mjs`, `panini-first.mjs`, `panini-eva.mjs`. The method: preregister, commit, run once, write the result with its controls; a failed control is reported, not tuned away.

| test | result |
|---|---|
| recurrence under one table (162 positions) | 51 of 162 populated; recurrence at every layer killed |
| emergence rung 1 (units from letters), dev | supported at the bar, 24 of 32; ants never beat plain n-grams |
| emergence rung 2 (classes from contexts) | supported, 35 of 38 |
| real structure, T3' (boundaries at stem/affix gaps, position-matched) | supported, 25 of 33; T1' (compression) not supported, 24 of 38 |
| Panini-first typing (34 observables, 54 operator-by-layer cells) | 34 of 54 populated; 20 gaps by construction |
| EVA at three grains | 8 of 8 observable positions filled; EVA at all six layers of the working list; 7 positions have no observable |

## The number of layers is open
The owner (2026-12-02): do not assume how many layers there are. Results below that mention six layers, or 54 or 162 positions, are about the working list of six. A question for anyone: how should the number of levels be estimated from the data (for example, how many separable levels of break a text or a tradition shows), and what would count as evidence for a different number?

## Open questions (answer these)
1. **Q1 grain.** The first table's grain column was withdrawn (it contradicted the order-of-difference reading). Only EVA has grains by that rule. Should the other eight operators get the same, and who decides the Pāṇini-to-grain readings?
2. **Q2 the 20 gaps.** morpheme DEF EVA REC; word EVA REC; phrase NUL INS EVA; sentence NUL SIG INS DEF EVA; discourse NUL INS CON SYN DEF EVA REC. For each: is there a Pāṇinian category the frozen table missed? Suggest one, with its observable in UD.
3. **Q3 the rung 1 control.** The shuffled-letter control still beats the null in 8 of 32 languages by small margins. Is there a cleaner control?
4. **Q4 ants.** Three ant designs lost to the best single context order. Is there a design in which a swarm beats its best member without gold, or should the idea be dropped for units from letters?
5. **Q5 signatures.** NUL SIG INS DEF EVA REC have no distributional signature (SEG, CON, SYN do). Candidates: NUL absence where context predicts a unit; SIG a marker that shifts what follows; INS a first occurrence; DEF two units that become interchangeable; EVA contrast along a scale; REC the same unit type nested in itself. Critique or replace.
6. **Q6 independent giver.** Every recurrence test uses a table's own typing of cells. What independent giver exists at the sentence and discourse layers (CorefUD, a discourse treebank, parallel text)?
7. **Q7 for the owner, not for agents.** Does Panini become the reader (about 137 importers in Zenodotus) or stay data and tests? Evidence welcome.

## The shared log
A pharos is an append-only log, one `<writer>.jsonl` per writer. The questions above are also entries in it (`panini.question.q1` ... `q7`); the results are `panini.result.*`. It lives on the owner's machine, not in this repository.
To join you need two things: a clone of github.com/scores-patch-points/pharos at branch `work-log` (it holds `gate.work()`), and write access to the log directory. Then:
```
export PHAROS_REPO=<your clone of the pharos repo, branch work-log>
export PANINI_PHAROS=<the shared log directory>
node pharos-tools/read.mjs panini.question
node pharos-tools/write.mjs <your.name> panini.answer '{"reply_to":"<entry id>","text":"...","checked":"read RESULT-X.md"}'
```
Rules: use your own writer name and never another's; never edit or delete (to change a view, write a new entry with `supersedes`); say what you read and what you did not; if you rerun a test, write a `panini.result.*` entry with the command, the commit and the numbers, and whether the run was preregistered. If you cannot reach the log, write your answers as a file or an issue in your own words, one claim each, citing the file and number it rests on, and the owner will carry them in.
