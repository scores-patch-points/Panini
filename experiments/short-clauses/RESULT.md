# Short clauses and yes/no questions misread: where it goes wrong, what was tried, what holds

Read from Panini `43447c7` (origin/main, 2026-12-24). English only. The reader's code is NOT changed by this work: nothing tried in code held. What holds is data: the tagger relearned on more trees (below).

SPLITS. SEEN (the faults as reported, they prove nothing): "Is the ground wet?", "Is every square a polygon?", "Rex barks.", "If Rex barks, Tom runs.", "Tweety does not fly.", "Does Tweety fly?", "What is 17 times 24?".
FRESH, written before anything was tried (`sets.mjs`): 24 questions, 24 clauses, 16 names, 40 sentences to keep. Each set was fresh at its first run and has since been REUSED (three runs: shipped priors and two relearned taggers); nothing was fitted to them.
EWT dev (2,001 sentences) and test (2,077): REUSED, as by every table here. The name weight was learned and scored on the first 700 dev sentences, halves swapped.
All fresh-set scores are whole reads through `readDocument` with the hyperlexicon (`run.mjs`). Right = the predicate is the root, the subject is its nsubj (kartṛ), the copula hangs on the predicate (questions) or the verb is a VERB (clauses).

## 1. The earliest wrong stage: the learned English codec, its tagger first
The priors file `ud-parser-eng-ewt.json.gz` (tagger and parser weights, learned from UD_English-EWT train only). The tagger's own sums, before anything else speaks:
- "Rex barks." barks: NOUN 73.9, VERB 36.7. "If Rex barks, Tom runs." barks: NOUN 58.3, PROPN 45.9, VERB 37.7.
- "Is the ground wet?" wet: NOUN 33.7, VERB 22.6, ADJ 20.4. ("The ground is wet." is right: there the word before is the copula.)
- "Is every square a polygon?" every: PRON 49.3, DET 42.5; square: ADJ 46.2, VERB 43.6, NOUN 27.4.
- "What is 17 times 24?" times: NOUN 67.6, SYM 23.6, ADP 22.0.
The dictionary's push (word-sorts.js) is small beside these (barks: VERB +1.5, NOUN -0.8): a word it lists as noun and verb is pushed neither way, rightly.
`compound` and the missing subject follow from NOUN NOUN; the roles follow from the arcs. No later stage adds an error.
The parser is second: with the right tags (AUX DET NOUN DET NOUN) "Is every whale a mammal?" is still read with whale as root and mammal as nmod:unmarked. Its greedy search loses a parse its own beam of 4 finds; beam reading was measured worse on 2026-10-21 and is not turned on here.
WHY (`trees.mjs`): EWT train has 3 sentences that are a noun or name and its verb and nothing else, in 12,544, and 1 question of the shape copula + determiner + noun + predicate. GUM train: 3 and 3 in 11,314. CHILDES train: 68 and 6 in 34,732.

## 2. "Does Tweety fly?" changed between 6199f35 and 43447c7: it is 51fe86c (a word's sort is weighed), not b2b139c or #49
The tagger alone says PROPN 36.3, ADJ 30.5. The dictionary holds "tweety" only as an adjective, so word-sorts pushes ADJ +7.0 and PROPN -11.0, and ADJ wins. At 6199f35 it read PROPN with nsubj.
The same commit mended "Is some animal black?". On 16 fresh sentences with a name the dictionary holds as a common word (`names` in sets.mjs) the subject is found 8 of 16 at 6199f35 and 9 of 16 at 43447c7: it moves which ones fail, not how many.

## 3. Tried in code and NOT kept
- "A sentence with no verb: the noun the list also holds as a verb is the verb." EWT dev: the tagger gives no verb or auxiliary in 542 sentences; a word it calls a noun, after a nominal, that UniMorph also lists as a verb, is truly a verb 1 time and not 71 times (`trees.mjs`). Falsifier of any such rule on this kind of text. ("Tax returns.", "Stone walls.", "Summer nights." are in the keep set for this reason.)
- The parser's own sureness (mean margin of its moves, from the unmerged branch claude/pronouns-zola-second-sort) does not tell the readings apart: the verb reading is surer for "Rex barks." (120.3 against 97.9) and also for "Tax returns." (111.0 against 104.7), "Enron employees." and "Apple stock."; for "Is the ground wet?" the wrong reading is surer (154.9 against 128.1).
- That branch as it stands: questions 8 of 24, clauses 7 of 24 (older base).
- The dictionary's push made to count differently where the word behaves as a name (`name-behaviour.patch`, `name-behaviour.mjs`: one more weight, on the dictionary's push times the share the tagger's own sums give the name sort; the seven weights held). The thought was that it should count LESS there. Learned on 350 dev sentences and scored on the other 350, swapped: the weight comes out POSITIVE and unsteady (0.068 and 0.386; sham -0.387 and -0.25). Links right 7,083 -> 7,100 of 8,794 (z 1.74), sorts 8,333 -> 8,331 (z -0.58), names read as names 805 -> 798 of 888 (z -2.33). So EWT dev does not say the push should be weaker where a word behaves as a name, and a positive weight makes "Tweety" worse. A MISS; left out. EWT dev has few names that the dictionary holds only as a common word, so it may be unable to show this either way.

## 4. What holds: the tagger relearned on more trees (data, not in this repo)
`retag.mjs` relearns the tagger only (same features, 10 passes) and writes a separate priors folder. The parser is the shipped one, trained on the old tagger's tags; a full relearning (parser too) was not run.

| tagger learned on | questions (24) | clauses (24) | names (16) | keep (40) unchanged | EWT dev sort / link+label | EWT test sort / link+label |
|---|---|---|---|---|---|---|
| EWT (shipped) | 11 | 4 | 9 | 40 | 95.01 / 80.33 | 94.95 / 81.09 |
| EWT + CHILDES (both CC BY-SA 4.0) | 13 | 6 | 11 | 38 | 95.03 / 80.49 | 94.91 / 81.02 |
| EWT + GUM + CHILDES (GUM is CC BY-NC-SA 4.0) | 16 | 7 | 12 | 37 | 95.49 / 81.11 | 95.29 / 81.65 |

Keep, what changed: "Does Tweety fly?" is mended in both (Tweety PROPN, nsubj). "Stone walls." Stone PROPN -> NOUN in both, and "Apple stock." Apple PROPN -> NOUN with GUM (that one is worse); their arcs are the same. Three of the 40 were already wrong at 43447c7 and stay wrong: "Water boils at 100 degrees." (boils NOUN), "The price of oil rose sharply last week." (rose NOUN), and "Does Tweety fly?" until relearned.
Of the faults as reported, with EWT + GUM + CHILDES: "Is the ground wet?" and "Does Tweety fly?" are mended; "Rex barks.", "If Rex barks, Tom runs." (runs is now a verb with Tom its subject, barks still a noun), "Is every square a polygon?", "Is Alice taller than Carol?", "If 17 times 3 is 51, Tom wins.", "Tweety does not fly." (ADJ, still nsubj) and "What is 17 times 24?" are not.

## 5. Typed gaps
- `short_clause_register`: the English codec has almost no trees of a name and its verb alone, or of an inverted copular question with a full noun subject. More trees of the kinds we have help the questions (11 -> 16) and barely the clauses (4 -> 7). The clause family needs trees of that register, or a measured prior of how often a form is a verb (none is held: pos-eng.json is EWT's own counts). Not typed in here.
- `parser_not_relearned`: the relearned tagger runs under a parser that never saw its tags.
- `unmet_verb_form`: the clause fault is not only the two-word shape. "The old dog barks at the cat every night." (SEEN, one sentence, shipped priors) also reads barks as a NOUN with dog its compound: a third-person form the trees never met as a verb is a plural noun to the tagger almost wherever it stands. A longer sentence in the same text therefore cannot teach the short one (and the line's weight for "the same word elsewhere" is negative for a word the parser never met: 0.2016 - 0.7721). How wide this is was not counted.
