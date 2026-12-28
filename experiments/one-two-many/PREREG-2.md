# Both is a pair already known: retest on people's own labels (2026-12-28) — written before scoring
PREREG B failed; it only asked whether the same noun came before. Here the test is who-is-who as people marked it (CorefUD dev+train; REUSED treebanks, new question).
Words: BOTH as before; TWO now = num entries whose first gloss starts with "two" and does not go on to another number (words3.json; English doors both, two).
A word in both sets is dropped. Item: a noun with a BOTH or TWO child, or a BOTH/TWO word that is not such a child ("alone"); deprel cc* left out.
known = the item heads a labelled mention whose entity was mentioned earlier in the document, or that has a split antecedent (SplitAnte: two or more earlier beings).
An item that heads no labelled mention counts as not known, for BOTH and TWO alike.
D = mean known(BOTH) - mean known(TWO), each item minus the mean of its stratum (with a noun / alone). Null: labels shuffled inside the stratum, 1000, seed 20261228.
Languages with 15 of each. PASS if D > 0 in 80% AND D above its own shuffle 95th in half. Fewer than 6 languages: undecided.
Second, HELD TOGETHER: the share with a split antecedent (separate beings taken as one) among BOTH and TWO, pooled over languages that annotate SplitAnte,
stratum and language kept in the shuffle. PASS if BOTH is above TWO and above the shuffle 95th. Fewer than 30 split items in all: undecided.

Amendment before scoring: a TWO word must also be tagged NUM (Korean 이 is "two" and "this").
