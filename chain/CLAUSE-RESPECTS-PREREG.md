# CLAUSE-RESPECTS-PREREG: can the judge say WHICH respect differs?

Date 2026-12-21. Committed before the code and before any fresh pair is written. Panini `feat/clause-respects` from local main 041e51b; Penelope `feat/respect-slots` from origin/main 4e47ab5.

## What it is
`chain/same.mjs` runs a text through the reader and asks Penelope's `organs/sameness.mjs` whether two passages are the same for someone. DEF is the asker's counted slots, EVA the judge. Today `claimsOf` drops every clause that is not asserted, so EVA is never shown three respects. Baseline seen on six probe pairs (DEV, mine): a question and a plural subject are both judged "same" as the plain statement; "may approve" and "Omar said that ..." give "cannot tell" without a reason that names the respect.

## What is built
- Panini (reader): for each clause, read from the rows the log already holds, three values. Each is null when no mark says.
  - `force` stated / asked / unrealised. Marks of CORNER-MARKS2 (tekne d5f6c08 and before): ?, Mood other than Ind, Tense=Fut, a finite AUX with no Mood; Mood=Ind is stated.
  - `frame` open / framed: the clause is the complement of a reporting verb (the pack's `report` list), or carries one in parataxis, or stands in quotation marks.
  - `many` one / many, for kartṛ and karman each: UD Number, or a coordinated filler.
- Penelope (judge): three more slots an asker may count, `counts:force`, `counts:frame`, `counts:many`. An unasserted clause is compared only for an asker who counts one of them. A counted respect that differs is "not same", and the verdict lists the respects. One that cannot be read on a side is "cannot tell", never "same".
- An asker who counts none of the three is judged exactly as before.

## The set (FRESH, synthetic)
96 English pairs written by a model that sees neither this code nor the marks, 16 of each kind: paraphrase, force (8 modal or future, 8 question), frame, many, denial, content (another doer, thing or act). Each pair is to differ in exactly one respect, or none for a paraphrase. A second model labels the pairs blind to the first one's key; agreement is reported, and the headline is scored on the pairs where the two agree, with the all-pairs figure beside it. Read once.

## Askers
FULL counts pred, kartṛ, karman, rest, polarity, force, frame, many, and takes dictionary meanings. OLD is the same without the last three. ONE-force, ONE-frame, ONE-many are OLD plus that one.

## Pass marks
- R1 naming: for FULL, "not same" with exactly the right one respect on at least 75% of each of force, frame, many (three marks, each reported alone).
- R2 paraphrases: FULL says "not same" on at most 1; and of those OLD calls "same", FULL keeps all but at most 1.
- R3 nothing else moves: OLD's verdict and reason on all pairs are identical between Penelope 4e47ab5 and the new code.
- R4 a denial is not taken for a corner: FULL names the denial alone on at least 75% of the denial pairs.
- R5 for whom: an asker who counts one respect says "not same" on at most 10% of pairs that differ only in one of the other two.
A failed mark is reported as failed. The set is synthetic and English only: passing says the judge can carry the respects, not how often real text shows them.

## Known gaps, declared now
"According to Omar", "probably", "plans to approve" have no mark here. May, will and must are one value. "It is" supporting "it may be" is not built. Bateson's marks table puts hearsay outside; here a reported clause is framed, whichever side that is called.

## Erratum 1 (2026-12-21, before the code ran and before any fresh pair was seen)
`frame` as first written needs a verb from the pack's `report` list (ten English verbs; no "tell", no "announce"). Changed: any clause that is a clausal complement (UD `ccomp`) is framed, whatever the verb. The list is used only for a reporting verb hung on the clause in parataxis ("X, Omar said"). A clause under any other subordinator (relative, adverbial, infinitive) is not offered for comparison, as before.
