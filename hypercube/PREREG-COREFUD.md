# A giver of the sentence and discourse layers that is not the cube's table: CorefUD (2026-12-02, written and frozen before any count)

Owner, 2026-12-02: "CorefUD test". The shared-pharos answer to Q6 (`opencode.deepseek-v4-pro`) named CorefUD as the independent giver for the sentence and discourse layers; the recurrence tests so far typed every cell with a table the theory's writers declared, and four discourse cells (INS, SYN, DEF, REC) were empty. CorefUD 1.3 is on disk (a local copy of the public release (set `COREFUD` to its folder), 24 corpora, public release: train and dev; its test splits are withheld). The coreference clusters are annotators' work, not the cube's: the **phenomenon** is independent of the typing table. What is not independent is the **reading** of a phenomenon as an operator, which is mine (below) and frozen here.

## Rows
`hypercube/corefud-rows.json` (schema `CorefUDRows@1`), **sha256 1d8a0271177ffe073b2d79952f4c166bf6af7d2be8dcf9cde172a7cc8368fef9**: five operators, each at the sentence and the discourse layer, 10 positions. Definitions use only the annotated clusters (clusters with two or more mentions), the sentence of each mention, the head lemma of its head token, and whether it stands on an empty node (a zero mention). The layer of a link is **sentence** when the two mentions are in one sentence and **discourse** when in different ones.
- INS: the first mention of a recurring referent (a new individual enters).
- REC: each later mention, linked to the previous one (the individual returns).
- DEF: a later mention whose head lemma differs from the previous mention's (one referent, another description).
- NUL: a later mention that is a zero mention (zero anaphora).
- SYN: a chain: at the discourse layer a cluster spanning two or more sentences; at the sentence layer a (cluster, sentence) with two or more mentions.

## Data and run
Every CorefUD corpus on disk, **dev** split (train is not used: nothing is learned). A cluster is an `Entity` eID within one document of a file. One run, no tuning.

## Hypotheses (one run)
- **H1:** each of the 10 positions has at least one witness. **Killed** for any with none, with the corpora that carry the relevant annotation named.
- **H2 (the same definition at two layers):** for each operator, the number of corpora in which **both** its sentence and its discourse position have witnesses, out of the corpora that have clusters at all. The question the owner's theory asks (does one operation recur at two levels?) answered by a single annotation scheme and one definition per operator. Reported.
- **H3:** the four discourse cells empty before this run (INS, SYN, DEF, REC) each get witnesses from an independent giver. Reported with counts.
- **Reported:** witnesses per position and per corpus; the share of links that are discourse-layer per operator.

## Not claimed
That a coreference phenomenon is the operator (the reading is the writer's, frozen above); that annotators of different corpora share a definition of a mention (they do not fully: the corpora differ in what they annotate, which is reported by corpus); that a count at both layers is evidence of the theory's recurrence rather than of how coreference works; anything about the withheld test splits. No null is run.
