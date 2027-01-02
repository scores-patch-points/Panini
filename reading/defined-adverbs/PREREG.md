# Adverbs that deny by their definition (registered 2027-01-01, before the code)
Fault: "no longer signs" and "hardly knows" are read as plain sayings. Earliest wrong stage: `negators.mjs`. The joining of two adverbs ("no longer") is only reached when the first is already marked, and "no" as an adverb never is. "Hardly" is defined by words that end in the denial ("almost not"); only the first word of a definition is asked.
Rule: an adverb denies when a piece of its first meaning is adverbs and then a denying word, or, for two adverbs that are one word, when it opens so or ends so. It counts for its clause only where it hangs on what the clause says, and not in "had hardly sat down when", where the sitting was done.
Set: `set.json`, 20 denied and 20 not, English. Its author is the rule's author, so it is not blind.
Marks: M1 at least 17 of the 20 denied. M2 at most 1 of the 20 others denied. M3 no sentence of `reading/negation-gold` (or the older 80) that is right now goes wrong. M4 Panini's whole suite passes.
Fails: not landed.

## Round 2 (registered 2027-01-01, after round 1 and before its code)
Round 1 on `set.json`: 0 of 20 denied found before, 20 of 20 after (M1 passes); of the 20 others 2 called denied before, 5 after (**M2 fails**, not landed). `set.json` is REUSED from here.
Causes: "had hardly sat down when" is not always read as a perfect; "no longer than a metre" is a comparison; "no sooner" is a denying word on an adverb with no such joint word in the dictionary.
Rule added: an adverb like "hardly" followed by a clause of time that opens with an adverb ("when") is left alone; two adverbs followed by a word the dictionary says introduces a comparison are not the joint word; "no" on an adverb that makes no joint word with it does not deny the clause.
Set: `set-2.json`, 20 and 20. Same four marks. "Not only children play" is a gap known before and may take the one miss M2 allows.

## Round 3 (registered 2027-01-01, after round 2 and before its code)
Round 2 on `set-2.json`: 20 of 20 denied found (0 before); of the 20 others 3 called denied (4 before). **M2 fails**, not landed; nothing new was wrong. Two are older faults of this stage ("not only", "no wonder"); the third is the key's: "no faster than the bus" does deny that it was faster, so such sentences are left out from here. Both earlier sets are REUSED.
Rule added: "not" before the subject, with no helper, and straight before an adverb the dictionary does not join with it, narrows and does not deny ("not only", "not just"; "not even" is joined). "No" with a noun, opening the clause and not its subject, where the dictionary has the two as an adverb whose meaning does not deny, is that adverb ("no doubt": "surely").
Named gap: "no wonder", whose entry has no meaning in it.
Set: `set-3.json`, 20 and 20, with cases that must go on being denied ("not even Clara", "no doubt remained", "did not always"). Same four marks.

## Other languages (registered 2027-01-01, before the code)
Rule: (a) an adverb whose first meaning holds, as a piece of its own, an English adverb that denies by this folder's English rule ("kaum": "barely, hardly") denies its clause, under the same landing as in English; where a clause hangs on the verb after it, it is left alone. (b) A denying word joined as one fixed expression with an adverb, or standing before an adverb that hangs on a noun, narrows and does not deny ("non seulement", "niet alleen Piet"), unless the dictionary has the two as a word of their own that denies ("nicht einmal").
Set: `set-langs.json`, eight languages, 32 denied and 32 not.
Marks: L1 more of the 32 denied found than before, none lost. L2 fewer of the 32 others called denied than before, none new. L3 whole suite. Fails: not landed.
Known before: Portuguese "mal" means "badly" first; German "nicht nur" hangs on the verb.
