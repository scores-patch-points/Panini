# Pronoun faults, mended at the stage that goes wrong (Zola's rule, CLAUDE.md rule 9)

Written 2026-12-23 from 7c57b80, before any DEV score below was run. Each later section is written before its own score.

SPLITS. SEEN: the two small stories (hexaco/why/heinz/story.txt and story2.txt); they show the fault and prove nothing. DEV, REUSED many times: CorefUD 1.3 dev texts, 16 sets, 11 languages (training-wheels/texts; French-ANCOR left out as before), 7,149 marked pointing words. No held-out set is opened. No Gutenberg 236, 120, 1400, 2554, 345, 113, and nothing listed fresh in levels/split.json.

MEASURES (dev.mjs). Our own parse over the human word cuts, the live word-links over it.
- LINKS: a human-marked pointing word whose being was told of before is right when tied to a mention of that being; one whose being is new, or that nobody marked, is right when tied to nothing (training-wheels/firm2.mjs, the count behind "59.1").
- WHO: a pointing word whose being had a noun or name earlier. Right when the someone the chain ends in is, by the human marks of its own namings so far, mostly that being. Silence is not right. Relatives left out.
- POINTERS: words we call PRON that the trees do not, and the other way round.
z is paired over texts.
KEPT IF: its own stage's measure rises with z >= 2; LINKS pooled does not fall (z > -1); no language falls with z < -2 on LINKS or WHO. Otherwise it is written here as a miss and left out.

## 1. A name taken for a pronoun
SEEN: "Heinz was the husband" is tagged PRON (57.1 against PROPN 46.4), "Heinz broke" PROPN. The parser never saw the word and nobody asked the dictionary, which holds it as a name. The stage is the tagger, before linking.
PRIOR ART, never wired: training-wheels/PREREG-WEIGHED.md. A word's sort = the tagger's own sum + what the dictionary's sorts make likely + how the word was read in the other sentences of its text, each a weight, nothing forbidden. Held-out halves of UD dev trees, 11 languages: links right +702, z 10.1, no language down.
CHANGE: wire it. The table (dictionary sort to tree sort, and the weights) is learned from the UD trees whose licence allows release. A word is "new" when the parser's own word list lacks it. A language with no table reads as before and that is a gap.
Capitals: the dictionary is asked for every casing of a word and no casing decides.
OWN MEASURE: UD dev, sentences halved as before, words given the right sort and links right; and POINTERS on DEV.
SHAM: the dictionary's answers dealt among the words.

## 2. "his wife" leans to the druggist
SEEN: "He told the druggist that his wife was dying" is parsed with "that" as a relative pronoun hung on druggist, so "his" is tied to "that", and "that" to the druggist. The druggist wins through the grammar, not through the linking. The stage is the tagger and parser again. With "the teacher that the boy had left" the same parser reads "that" rightly.
CHANGE A (rival readings): the word whose sort was least sure is given its second sort, the sentence is parsed again, and the two readings are weighed by how sure the parser was of its moves and how far the sort fell. Two numbers learned on half of UD dev, scored on the other half, then swapped. SHAM: the second sort given to a word drawn by lot.
CHANGE B (told relations), only after A is settled: "X is the H of Y" makes X a likelier owner of a Z that the dictionary ties to H. Told by the marks (a noun with a doer and a nominal hung on it), never by an English shape. It enters as evidence beside the others, through the `evidence` door word-links already has, never as a ruling. Its weight is measured, so the number of times it speaks on DEV is reported first; if it speaks fewer than 20 times DEV cannot judge it and it is not wired.

## 3. Links are not carried through to a someone
CHANGE: every pointing word also gets `someone`: each noun or name it may end in, belief carried down the chain (its belief in an earlier pointing word times that word's own shares), "nobody" carried along. PRIOR ART: SOFT, booknlp/PREREG-TEACH.md amendment 7 (by name .264 to .327, z 1.45, missed its bar of 2, better than sham at 2.09).
OWN MEASURE: WHO, against today's answer (the tie followed back). Kept as the answer only by the rule above; if it misses, the shares are still given (today none are) but the answer named is the tie followed back.

## 4. Nobody can be asked about the neighbours or the woman
CHANGE: `someones`: every noun or name of the text as a being, with where it is told of, how often it does things, and how much pointing leans on it. No line is drawn between persons and things: that is a later question and this gives its evidence.
OWN MEASURE: of the marked beings that a personal word points at on DEV, the share present in the read (today: the cast) and right there.

## Notes and amendments
- Section 1, UD dev, learned on one half and scored on the other: table below in RESULT. Hungarian, Hebrew and Italian trees are non-commercial: scored, not in the table.
- Section 2A, FIRST SCORE (numbers picked per language by a grid, 1,400 dev sentences each): links right en +27 (z 0.9), fr +28 (1.0), ru -14 (-1.0), lt +48 (3.0), es +23 (1.1); lot-drawn sham below zero in all. The picked numbers jump about from half to half, which is the grid fitting noise.
- AMENDMENT 2A', written before its score: one rule for all languages. Expected gain in right links = a + b x (rise in the parser's mean sureness) + c x (fall of the sort, in the tagger's own sums) + the same two times sentence length, a ridge line learned on the other languages and scored on the language left out; act when it is above 0. Kept if pooled z >= 2 over sentences, and no language z < -2. The sentence "He told the druggist that ..." is SEEN and does not count.
- SECTION 1, FIRST SCORE on DEV (16 sets, 9 languages with trees; 8 in the table; REUSED): sorts right 123,268 -> 123,764 of 134,432 (z 4.4; sham z -4.7); LINKS 4,222 -> 4,206 (z -0.9; sham -0.8); WHO (tie followed back) 920 -> 982 (z 1.4). Passes the rule as written, but words wrongly called PRON ROSE, 437 -> 472, English +21 (z 2.5): "that", "those", "which", French "que", words the parser knows well and reads by their neighbours, pushed by a dictionary list that says nothing of which use this is.
- AMENDMENT 1b, before its score: two more witnesses, the dictionary and the text elsewhere FOR A WORD THE PARSER HAS MET IN MORE THAN ONE SORT, each with its own learned weight (it may learn to cancel). Learned on the same trees. Taken instead of the first form if sorts right on DEV are not lower by z < -2 and words wrongly called PRON are fewer than with the first form.
- SECTION 2A', RESULT on UD dev, the language left out: links right +254 (z 4.85; sham -17, z -1.0), better 291 sentences, worse 208; Turkish the lowest (-21, z -1.7). Passes. DEV 16 sets, on top of section 1: sorts right z 4.9 against now; LINKS 4,222 -> 4,224 (4,233 with section 1 alone, z -0.9); WHO 920 -> 997. No harm by the rule. But the SEEN sentence is NOT chosen: "that" still reads as a relative.
- AMENDMENT 2A'', before its score: the line also hears whether the parser has itself met the word in its second sort (its own word list), alone and times the rise and the fall. Taken in place of 2A' if links right over the languages left out are higher than with 2A'. Same bars.
- SECTION 3, RESULT on DEV (over section 1): WHO, tie followed back 989, shares carried 1,072 of 3,375 (z 1.5, English +76, no language down): the second miss of the same bar (z 2) in the same direction. So, as written above: shares are given on every link (`someone`, `nobody`), and the one name given (`named`) is the tie followed back.
- SECTION 4, fixed before its score: `someones` lists each noun or name (same lemma, one being, as word-links has it; two girls in one text are one here, a typed gap). OWN MEASURE on whole reads (readDocument, dictionary on) of the DEV sets: marked beings that have a noun or name and that a word with a grammatical person points at; present in the cast / present in `someones` (a listed being that is mostly that one by the marks of its namings). As every noun is listed, presence alone is cheap; so also: does `pointed` (the belief that lands on a being) tell those beings from the other nouns (area under the curve; .5 is no news), beside plain count of namings. Kept if presence is above the cast's and `pointed` is above the count of namings on the pooled texts, z >= 2 over texts.
- SECTION 4, which texts, fixed after one text was read (en_gum's first: a load of 150 on this Mac allows about one text a minute): the first two texts of each of the 16 sets.
- SECTION 2B, counted: 209 told relations on DEV human trees, 1,130 possessives, 536 after a told relation; with a dictionary tie (a word of the one in the other's senses or relations) it speaks 63 times. Control fixed before looking: how often the possessive is X's when H and Z are tied, against when they are not. No higher (z < 2), no weight, not wired.
