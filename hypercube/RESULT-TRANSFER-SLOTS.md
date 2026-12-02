# Result: do kāraka slots transfer between languages? (2026-12-02, one run; PREREG-TRANSFER-SLOTS.md at dc41100, harness 8989daf)

52 question words in 13 languages (truth: each word's slot from its Wiktionary gloss). Method sees only which kind of filler the word's clauses leave empty, by shared UD case cues. Raw: `RESULT-TRANSFER-SLOTS.json`.

| | result |
|---|---|
| words with any measurable cue (covered) | **13 of 52** (Czech 5, Romanian 4, Latvian 2, Armenian 1, Slovak 1); the other 39 words are in languages whose treebank has no usable Case cue (English, Indonesian, Lithuanian here, Irish, Haitian, Wolof, Catalan, Slovene) |
| leave-one-language-out accuracy | **4 of 9** predicted (0.444); Romanian's 4 covered words could not be predicted (their only cue class has no centroid in the other languages) |
| permuted-label null | median 0.222, **95th percentile 0.444** |
| majority-class baseline | 0.308 |
| within-language reference (leave one word out) | 2 of 11 (0.182) |
| **T-slots verdict** | **not supported**: the accuracy equals the 95th percentile and does not exceed it |

Predictions: place read as place 2 times and as manner once; time read as manner 3 times (the time cue is almost never measurable); reason read as place once; manner as manner twice.

## Reading it
- **The test has almost no power, and that is the finding.** Nine predictions in five languages cannot tell a real effect from chance; the accuracy sits exactly on the null's 95th percentile. This says nothing for or against the transfer of slot roles: **a case cue is too rarely present to carry the test.** Case is the only cue UD shares across languages, and it appears in a minority of these 13 languages; in the analytic ones (English, Indonesian) the slot is carried by an adposition, which is the language's own surface, so there is no shared cue to transfer through.
- **What it does show:** place is the one slot the cue separates (two of three place words were read as place, with Czech's locative and directional cases); time has almost no cue; reason and manner have none by construction.
- **For the design claim.** The shared-roles half needs a **shared cue for the role that is not the case system**. UD offers none that is common enough. The two ways I see: (1) translation as the independent giver: parallel sentences (UD's PUD treebanks, 1,000 aligned sentences in 21 languages) mean the same, so a role labelling that captures function should give the **same pattern of roles per sentence** across languages, tested against shuffled pairings of sentences; (2) a corpus of the roles themselves, annotated across languages (nothing of the kind is on this disk).
