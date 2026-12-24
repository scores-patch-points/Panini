# Short clauses and yes/no questions misread: where it goes wrong, what was tried, what holds

Read from Panini `43447c7` (origin/main, 2026-12-24). Sections 1 to 5 are the first pass (no reader code changed). Sections 6 on are the second pass: one reader change that held (6), beam (7), more trees (8), the whole codec relearned (9), and the rule for every language (10).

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

# Second pass

A NOTE ON THE BASELINE. The installed priors file `ud-parser-eng-ewt.json.gz` was replaced on 2026-12-24 08:34 (not by this work) with the EWT + GUM + CHILDES tagger of section 4. "Shipped" below means the codec as it was before that (meta sha256 of its train file d68e0612…), rebuilt as a reference copy from an earlier read of it.
SETS. questions, clauses, names, keep: REUSED (fresh at their first run in section 4; nothing was fitted to them, but every variant below was scored on them). `seen`: the faults as reported, never fresh. `lemmas`: fresh at its first run in section 6.

## 6. KEPT, in the reader: a verb that is its own lemma is not read by the ending it shares
"Birds rarely sing." had the right arcs and sing a VERB, but `Tense=Pres|VerbForm=Part`: not finite, so no claim. Stage: feature-place.js `weigh`. EWT train never has "sing" as a verb, so it was read as the words that end in -sing are (ending count: Part 94, Ger 48, nothing finite); the place (root with a subject: finite 1,570, participle 5) could not outweigh that.
The mend: where the dictionary enters an unmet form as a lemma of the sort it is read as, and as no inflected form of that sort (sing; not passing, saw, barks), it starts from what the forms that are their own lemma took in the same trees (`tables/ud-lemmaform-<code>.json`, written by `scripts/build-featctx.mjs` beside the place table, whose bytes do not change), and the place weighs that as before. Which tree sort a dictionary sort stands for is word-sorts' own learned count. No word list and no typed number. Only where word sorts are weighed (readDocument) and the count is filed (eng).
Measured (`own-lemma.mjs`: UD dev, our own sorts and parse, shipped codec, the same table with and without the count; verbal features right):
- eng EWT, 1,901 sentences: 3 words change (slot, egg, phone), 0 right before, 3 after.
- ces CAC, 603 sentences: 4 change, 0 right before, 3 after. Not filed: the Czech trees on this machine are a later version than its place table.
- lit ALKSNIS, 298 sentences: none change.
- `lemmas`, 20 fresh sentences through the whole reader: 16 are read as verbs; of those finite 8 before, 13 after.
- keep: 40 of 40 unchanged.
A MISS inside it: the same for forms the trees DID meet ("cling", met once as an infinitive, stays a participle). eng 7 change, 2 right before, 5 after; ces 9 change, 5 before, 3 after. Worse in Czech, so left out.
The counts are small: the dev trees hold few unmet lemma verbs. What they can say is that nothing right was made wrong.

## 7. Beam: A MISS, not made the reader's way
`score.mjs`, the shipped codecs, greedy (beam 1) against wider beams. Links right / links with label right, punctuation left out.
| | beam 1 | 2 | 4 | 8 | 16 |
|---|---|---|---|---|---|
| eng EWT dev (2,001) | 84.29 / 80.33 | 81.33 / 77.35 | 78.65 / 74.83 | 77.18 / 73.48 | 76.30 / 72.68 |
| eng EWT test (2,077) | 84.62 / 81.09 | 81.74 / 78.08 | 78.82 / 75.44 | 77.16 / 73.75 | 76.56 / 73.22 |
| gle IDT dev (451), verb first | 80.57 / 71.54 | 80.21 / 70.68 | 78.68 / 69.31 | | |
| gle IDT test (454) | 79.75 / 69.98 | 78.90 / 69.28 | 78.02 / 68.31 | | |
| hin HDTB dev (1,659), verb last | 88.86 / 81.22 | 86.70 / 78.99 | | | |
Time a sentence, English, on a loaded machine: 1.6 ms greedy, 8 at beam 2, 11 at beam 4, 66 at beam 8. Hindi was stopped after beam 2 on dev.
The sets at beam 4 (shipped codec): questions 15 of 24 (greedy 11), clauses 4, names 9, keep 26 of 40: "The cat sat on the mat.", "The dog chased the cat.", "John loves Mary.", "Birds fly." and ten more lose their subject or root.
So a wider beam is worse in all three languages, more so the wider it is, and slower. It finds "Is every whale a mammal?" and loses "The cat sat on the mat.": the weights were learned by greedy moves and the sum of a whole path means little under them. This agrees with the measure of 2026-10-21. Not run: a parser LEARNED with a beam (ud-parser.js train has it); that is another codec, not a reader setting.

## 8. More trees of the register: what is on this machine
Not here: UD English Atis, ESL, ESLSpok, LinES, ParTUT, GENTLE. Here: EWT (CC BY-SA 4.0), GUM (CC BY-NC-SA 4.0), CHILDES (CC BY-SA 4.0), PUD (CC BY-SA 3.0, test only).
The two shapes (a noun or name and its verb alone / copula first with a noun subject): PUD 0 / 0 in 1,000. CHILDES dev 9 / 2 in 3,860, test 31 / 3 in 9,591. GUM dev 0 / 0, test 0 / 1. So the only more there is, is CHILDES' other two splits (40 and 5 more); a variant with them was NOT run (machine time; see section 9).

## 9. The whole codec relearned (tagger, jackknifed tags, parser, lemma list): the picture does not change
`full.mjs`, seed `UD_English-EWT#<sha12 of the EWT train file>`, 4 folds, explore 0.9, UniMorph list, prune 1. Two things found on the way:
- `ud-parser.js train()` has stripped relation subtypes since 97216ac (36 labels); the shipped English codec has 51 (nsubj:pass, aux:pass, nmod:poss, acl:relcl ...). So today's trainer cannot rebuild the shipped codec. A control without subtypes (10 passes, `priors-coarse-ewt`): link+label 76.36 dev / 77.18 test against 80.33 / 81.09. `train()` now takes `subtypes` (default off, as it was); full.mjs keeps them.
- The EWT train file on this machine (sha fa6b2c9f…) is not the one the shipped codec was learned from (d68e0612…).
DECLARED SHORTCUT: 5 passes for tagger and parser, not 10 (the machine was shared; a run took 40 to 100 minutes). One run each. Sets REUSED.
| codec | questions /24 | clauses /24 | names /16 (as a name) | keep /40 same | EWT dev sort / link / link+label | EWT test |
|---|---|---|---|---|---|---|
| shipped (EWT, 10 passes) | 11 | 4 | 9 (5) | 40 | 95.01 / 84.29 / 80.33 | 94.95 / 84.62 / 81.09 |
| control: EWT relearned, 5 passes (`priors-full-ewt`) | 5 | 4 | 9 (5) | 37 | 94.89 / 84.37 / 80.61 | 94.83 / 84.29 / 80.68 |
| EWT + CHILDES, CC BY-SA (`priors-full-sa`) | 15 | 6 | 12 (9) | 35 | 94.93 / 84.59 / 80.74 | 94.82 / 84.76 / 81.04 |
| EWT + GUM + CHILDES, non-commercial (`priors-full-nc`) | 14 | 6 | 14 (9) | 34 | 95.34 / 85.87 / 82.40 | 95.13 / 85.23 / 81.91 |
keep, every changed sentence. Control: "Mary gave the book to John." (John nmod of book), "The old man walked slowly to the river." (slowly on river), "Is it raining?" (markers only). SA: "Apple stock." and "Stone walls." (PROPN -> NOUN), "Does Tweety fly?" (compound -> advmod, wrong both ways), "Where is the station?" (markers only), "Is it raining?" (it nsubj -> expl). NC: those five ("Does Tweety fly?" now RIGHT: PROPN nsubj) and "If it rains, the ground is wet." (it nsubj -> expl).
HOW FAR THE SETS MOVE BY THE ORDER OF THE TREES ALONE (`retag.mjs` with SEED_SALT a, b, c: the EWT tagger only, same trees, another order, shipped parser): questions 13, 12, 15; clauses 6, 4, 5; names 8 (4), 9 (6), 6 (2); keep 40, 39, 40. With the shipped 11 / 4 / 9 (5) and the control's 5, the same EWT trees give questions anywhere from 5 to 15.
READING. On the questions no variant, tagger-only or whole, is outside what tree order alone does (13 to 16 against 5 to 15). The 11 -> 16 of section 4 was not a finding. Clauses: 6 or 7 against 4 to 6: nothing. Names: 11 to 14 found and 9 read as a name, against 6 to 9 and 2 to 6: CHILDES does help a name before its verb. EWT's own scores: the three-treebank codec is about a point better on link+label, the rest level.
A FAULT IN BOTH MIXED CODECS: UD English CHILDES carries features on 179 of 221,029 words. The lemma list `train()` builds takes each form's commonest features, so every word common in child speech loses them (man, dog, bird: Number gone; in the SA codec "is" loses Number and Person). The keep check compares sorts and arcs and did not see it. A codec learned with a featureless treebank must build its features from the trees that have them. Not mended here (a trainer change and another run of each).
ALSO WORSE WITH ANY CHILDES OR GUM TAGGER: "Tweety is a penguin." / "Tweety is a bird." read Tweety as NUM (shipped: PROPN), and "How many apples do Tom and Mary have?" loses do as auxiliary (tagger-only and NC; SA keeps it).
ITEM 4 (the 51fe86c push where the dictionary has one rare sort): the whole relearning does not change that picture ("Does Tweety fly?" is ADJ under the control and SA, PROPN under NC as with the NC tagger alone; "Tweety does not fly." ADJ under all). Not re-measured.

## 10. The same family in other languages (SEEN, as reported; `run.mjs across`, shipped codecs)
None of this is an English fault. A short clause whose words the trees did not meet in that place is read by ending and by the commonest shape, in every codec:
- eng: Socrates Number=Plur; Rex NOUN lemma rex; "Dogs chase cats." three nouns; "When the bell rings, the dogs bark." When root, rings and bark nouns; "Do the dogs bark?" Do an imperative; "Is Ann taller than Cy?" Ann compound; "Is the key in the drawer?" key root, drawer nmod. The statements beside them ("Ann is taller than Cy.", "The key is not in the box.") read right: the shape with the copula first is what is missing.
- fra: lisent ADJ amod; "Paul dort." dort lemma dourir, a participle; names carry no Gender or Number. "des" before a plain plural noun is split as de + les.
- hin: पक्षी obj of उड़ते; lemma उडना; sentence-first क्या in a yes/no question read as "what" (PRON Int, obl).
- rus: the dash NUM nummod, человек Gen Plur; хлеб lemma хльба Gen Fem Plur; едят lemma едить; собака lemma собак Gen Masc obl, любит a short passive participle, мясо nsubj; мокрая NOUN lemma мокрай, and in "Улица мокрая?" a converb of мократь.
- spa: "Moby nada." Moby root, nada PRON flat.
The English codec relearned (any variant above) changes none of the other languages' lines, and of the English ones only "Dogs chase cats." under the NC codec (Dogs nsubj, chase root, cats obj; chase still NOUN).

## 11. The rule this leaves for every language's codec, and what an install would run
1. A codec is learned by a script from named treebank files (each with its sha256 and licence in the codec's meta) with a seed made from those names, never copied. For English as measured here, with FOLD_UD_CODECS naming the priors folder that holds the UniMorph list:
   `node experiments/short-clauses/full.mjs <out folder> <UD_English-EWT> [<UD_English-CHILDES>] [<UD_English-GUM>]` (PASSES=5 as measured; the default 10 is how the shipped one was learned), or tagger only: `node experiments/short-clauses/retag.mjs <out folder> <treebanks>` (run twice: sha c82605f0… both times for EWT + CHILDES).
   NOT ESTABLISHED: that a second machine gets the same bytes; that the same script serves another language (train-ud-language.mjs is the door for those, and it strips subtypes).
2. Relation subtypes are kept or dropped by declaration, and the meta says which.
3. A treebank without features gives trees and sorts, not the lemma list's features.
4. A set of a few dozen sentences cannot choose between codecs: relearn in three orders first and report that width beside any difference.
5. Greedy reading stays. A wider beam over greedy-learned weights was worse in English, Irish (verb first) and Hindi (verb last).
None of the relearned codecs is proposed for the install as it stands.

## 12. Typed gaps after the second pass
- `short_clause_register` stands, in every language of section 10. More trees of the kinds on this machine do not mend it; the clause set stays at 4 to 7 of 24 under every codec.
- `codec_choice_inside_order_noise`: see 9.
- `featureless_treebank_in_lemma_list`: see 9.
- `trainer_strips_subtypes`: see 9; train-ud-language.mjs still does.
- `unmet_name_read_by_ending`: Socrates Plur, собака -> собак Gen Masc, хлеб -> хльба. The own-lemma mend of section 6 is for verbs; the same for nouns and names was weighed and not built (in Czech the ending is the better guide to gender for a met form; unmeasured for nouns).
- `question_particle_as_wh` (hin क्या), `copula_dash` (rus —): the codec's own learned reading; not looked into beyond the line in 10.
- NOT RUN: a parser learned with a beam; EWT + all three CHILDES splits; 10-pass versions of the three codecs of section 9; any language but English relearned.
