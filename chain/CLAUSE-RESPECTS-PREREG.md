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

## Erratum 2 (2026-12-21, after the fresh read; that set is now REUSED)
Fresh read, once (`clause-respects-fresh-run.txt`): R1 force 16/16, frame 14/16, many 15/16 pass; R5 2/96 pass; **R2 fails** (2 of 16 paraphrases "not same"; the same asker without the respects says so too), **R3 fails** (95/96: the speech-tag fix reached an asker who counts none), **R4 fails** (denial named 11/16).
Cause of most R4 misses: "No one locked the door" is stored as lock: deny, but the judge compares the doer first, takes "no one" for a being called "one", and never reaches the denial. "None of the players attended" was stored as AFFIRMED (the parser marks no negation on "none").
Changed, before any new pair is seen:
- reader: "none" and its like carry PronType=Neg where the parser left it off; a negative or indefinite word in a role is read as a RANGE (person, thing, or the noun it ranges over), not as a being; a reporting verb hung on a noun inside the clause frames the clause too.
- judge, only for an asker who counts a respect: a denial over a range meets whatever is in the range (same word, a tie they take, or a narrower kind); two claims that deny, one over a range and one of a single being, are implied one way and are not "same". The speech tag is again a role for an asker who counts none.
A SECOND FRESH SET, 40 pairs by a blind writer: 24 where b denies a through a negative word in the place of the doer or thing, 16 controls that hold a negative word but do not deny a. Marks: N1 the denial named, alone, on at least 75% of the 24. N2 at most 1 of the 16 controls called "not same" with the denial named. N3 (first set, REUSED) the asker who counts none is unchanged on 96/96.
Known, not attempted: "failed to", "it is not true that", "at no time did" (the parser takes "did" for the verb).

## Erratum 3 (2026-12-21, after the second fresh read; that set is now REUSED)
Second fresh set: **N1 fails** (17/24; all seven misses are "three / both / several / some / one of the X"), N2 passes (1/16), N3 passes (96/96 on the first set, REUSED, where denial is now 13/16).
Also wrong, and mine: `withNegators` typed a list of negative words. Panini already had `negators.mjs` (the codec's treebank says which forms deny) and a rule against such lists; the story chain simply bypassed it. The list is removed. Main-clause polarity on Zenodotus/khora's 80-sentence negation-gold (REUSED; one author) through this chain: 59 as it was, 66 with `negators.mjs`, 67 with the list.
Third round, registered before the code and before the set is written:
- which words deny, and what a word that names no one ranges over: the codec, then the Wiktionary entry for that word class (a definition that opens with a word the codec marks as denying).
- where a denial lands, by grammar: "not" on a finite verb with no helper, before it, does not deny the clause (English); a negative phrase before an inverted helper does; a bare negative joined to a non-negative is an exception and does not simply deny; "Q of the X" ranges over X.
THIRD FRESH SET, 48 sentence pairs by a blind writer: 28 where b denies a, in every way the writer can think of; 20 controls holding a negative word where b does not deny a. Marks: M1 denial named alone on at least 75% of 28. M2 at most 1 of 20 controls called denied. M3 negation-gold (REUSED) at least 72/80 with no sentence that was right under `negators.mjs` going wrong. M4 the asker who counts no respect unchanged between judges on the first set.
Not attempted: "failed to", "it is not true that", "hardly", "No wonder ...".
