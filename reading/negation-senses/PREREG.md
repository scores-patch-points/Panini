# Do we see, hear or smell a denial? Pass marks (2026-12-21, committed before the code)

The owner: "find all the negations in zenodotus and figure out how we see or hear negation (I don't think we can smell it)".

## The three senses, from what the library already says (Zenodotus native/docs/LEVELS.md, S1 and S2; emergent-smell.mjs)
- SEE (script): the text as written. A denial is a word between spaces, or a piece at the edge or inside of one.
- HEAR (stream): the same text with no spaces, no capitals, no punctuation: letters in order. A denial is a run that comes back where something is denied. TYPED GAP: letters stand in for sound.
- SMELL (company): the word itself hidden; only what stands around it.

## Where the answers come from (nobody types a word of any language)
- The Universal Declaration, cut into the same article paragraphs in about 500 editions (udhr-core/segment.mjs). Only editions whose paragraph counts are the common ones. No preamble.
- Which paragraphs deny: a vote of the DEV languages whose treebank marks denying forms; a paragraph denies if more than half of them have a marked form there. No held-out language votes.
- Which words deny, the key: forms the treebank marks (`Polarity=Neg`, `PronType=Neg`) in the language's own codec. 70 of 97 codecs mark any; 27 mark none.
- A second key, for the languages with no marks: the English Wiktionary's entry for the word in that language, whose English definition opens with a word the English codec marks as denying.
- DEV and HELD: the languages with both a key and a usable edition, by the first hex digit of sha256(code): 0 to 7 DEV, 8 to f HELD. HELD is read once.

## The method
A candidate (word; piece of up to 6 letters with word edges marked; run of 2 to 8 letters of the stream) is scored by how well the paragraphs it is in match the denying ones (G2, positive side only).
It is proposed only if it beats the 95th percentile of the best score over 200 shuffles of which paragraphs deny. One proposal a language and sense: the best; ties to the more frequent, then the longer.
Right: a word that is a marked form; a piece or run whose places in the denying paragraphs fall, for at least 60%, in words that are marked forms.

## Marks (HELD)
- E1 SEE: the better of word and piece is right in at least 70% of languages.
- E2 HEAR: the run is right in at least 60%.
- E3 with the paragraphs shuffled once, at most 10% of languages get any proposal.
- E4 SMELL, the word: company vectors (positive pointwise mutual information, two words each side, the 200 commonest words) from the library's own books in English, French, German, Russian, Latin, Greek. Denying forms against words of the same class and nearest frequency, five each; one lemma left out at a time; area under the curve (AUC).
  "Smellable" = above the 95th percentile of 200 shuffles in at least 4 of the 6. PREDICTION (the owner's): not smellable. Control: the same vectors must tell adpositions from other words, or the test says nothing.
- E5 SMELL, the sentence: every denying form taken out; can the words left say whether one was there? Trained on one half of the text, scored on the other, denied and not denied matched for length. "Smellable" = AUC at least 0.75 in 4 of 6. PREDICTION: above chance, below 0.75.
- E6 the 27 blind languages: where a proposal is made and the dictionary has the word, it is denying by the dictionary in at least 60%.
Then, and only if E1 and E6 pass: words the two agree on are offered to the reader for the languages whose treebank marks none, as candidates with both givers named.

## Erratum 1 (2026-12-21, before any held-out language was read and before any smell was measured)
The owner: "Don't be so literal think about how were using smell", and "an asymptote is about seeing, when the difference between two things is invisible".
The senses above were taken literally (letters, spaces). As the suite uses them:
- SMELL is nearness: the first, cheap "these belong together", from a frozen embedding or the averaged company of words. It nominates and never decides (name-smell, pos-smell, static-smell).
- SEEING is telling two things apart. Its limit is an asymptote: the difference is still there and gets too small to see. That is also what "same" means here: a difference smaller than one that makes a difference, for someone.
- HEARING is taking something as said by someone: a denial is heard as a cut from its source, apart from the link it denies (Zenodotus native/READING-SPEC.md S69).
So the question is whether the difference a denial makes vanishes to smell, and what still sees it. E4 and E5 are withdrawn, not run. E2 stays as a number about unspaced letters and is no longer called hearing.
The first DEV run is void: a bug gave every paragraph the whole Declaration, so all of them "denied". Fixed; no mark moved.

### New marks. English pairs already used for the respects tests (REUSED, model-written): 68 denials, 16 rewordings, 16 with another thing in one role
Smells: nomic-embed-text and bge-m3 (local, frozen), and the mean of the words' own nomic vectors. Distance = 1 - cosine.
- V1 invisible at close range: a denial is no farther from its affirmation than a rewording is from its original. AUC (denial farther than rewording) at most 0.60 in at least 2 of the 3 smells.
- V2 the asymptote: the same pair inside k shared sentences (0, 1, 2, 4, 8, 16) of a library book. The denial's distance at 16 is under a tenth of its distance at 0, in at least 2 of 3.
- V3 no whiff of its own: from one sentence alone, is it denied? A direction learned on the other pairs, every pair with the same denying word left out. "Smellable" = AUC at least 0.75 in 2 of 3. PREDICTION (the owner's): not.
- V4 what sees it: the reader's rows (front door, own parser). In at least 80% of the 68 one side has a denying word and the other none, at every k; and in at most 5% of the 32 others.

## Erratum 2 (2026-12-21, after DEV, before HELD and before the blind languages)
DEV (36 languages): the best single proposal is right by the treebank in 18, but the treebank key is itself short: it leaves Dutch "niemand", Russian "никто" and Italian "nessun" unmarked. Some proposals are truly wrong: the Declaration's own phrase ("no one MAY be...") brings its verb along (German "darf").
So a proposal only nominates, and the dictionary accepts or refuses (veto.mjs): a word is accepted when a part of one of its first two senses opens with an English word the English codec marks as denying. Names and nouns are passed over.
The dictionary is now part of the method, so it is no key for it. E6 becomes F1 on the blind languages. E1 and E2 are still read on HELD as written.
- F1: of the languages whose dictionary knows at least 20 of the edition's words, at least 70% get an accepted word. HELD and the 27 blind languages, each read once.
- F2: at least 60% of the words accepted on HELD are marked by the treebank too. The rest are listed.
- F3: with the paragraphs shuffled, a word is accepted in at most 5% of languages.
Smell, exploratory so far: it calls "Nobody but Priya solved it" denied. A fresh set tests what it smells, the word or the denial (FRESH-SMELL.json, committed before it is scored):
- W1: on true denials with no denying word ("failed to", "refused"), smell calls at least 70% denied. W2: on traps (a denying word, nothing denied), it wrongly calls at least 50% denied. W3: on plain sentences, at most 10%.
  W1 without W2 would mean it smells denial; W2 without W1, only the word; both, a nominator that needs a veto.

## Erratum 3 (2026-12-21, after W1 to W3, before this set was scored)
The denials carried by meaning are mostly bad news, and the plain sentences were not. FRESH-GLOOM.json: 20 bad things that did happen, and 12 denials that are good news.
- W4: smell (nomic) calls at most 25% of the bad things that happened denied, and at least 70% of the good-news denials. Otherwise what it smells may be gloom.

## Erratum 4 (2026-12-21): smell nominates, the dictionary decides (carried.mjs). Written before the code
A sentence with no denying word that smell (nomic, one sentence at a time) calls denied is a nominee. The dictionary is asked about its main verb, and the verb over it or under it by xcomp: a definition denies if it holds a word the codec marks as denying, or opens with a verb whose own definition does (two steps).
DEV: FRESH-SMELL and FRESH-GLOOM, now REUSED. Then FRESH-CARRIED.json (written by a model, committed before scoring): 24 denials carried by meaning, 24 events that happened, half of them unhappy.
- X1: smell and dictionary together accept at least 50% of the 24, and X2: at most 1 of the 24 that happened.
- X3: the dictionary alone accepts more of the events than the two together; otherwise smell adds nothing and is left out.
All three, or it is not wired.

## Erratum 5 (2026-12-21): the rule as it is wired is narrower than the one measured, so it is measured again
Wired: the asked verb must hang (xcomp) under the denying verb or adjective. On the first try "declined to" was refused (its sense "to choose not to" is the sixth) and "make" was accepted ("out of nothing").
Earlier, "declined to release" had been accepted through "release", by luck. New rule: every sense, and only the definition's "not" (a denying word the codec marks as a particle).
FRESH-OVER.json (written before scoring; the asked verb is given): 20 denied over, 24 not denied (agreed, tried, wanted, managed...), longer sentences as pages have them.
- Y1: both together accept at least 60% of the 20. Y2: at most 1 of the 24. Otherwise it is not wired.

## Erratum 6 (2026-12-21): the dictionary must do its own work
Erratum 5 passed (both 17 of 20 and 0 of 24), but only because of smell (20 and 0 alone): the dictionary alone was wrong on 17 of the 24, since it followed a definition into the words it uses.
New rule: only the verb's or adjective's OWN definition, any sense, with the definition's "not". Tried on FRESH-OVER, now REUSED: dictionary 13 of 20 and 4 of 24, both 13 and 0.
FRESH-OWN.json (written before scoring): 20 denied over, 24 not, other verbs and other people where the language allows. Read once.
- Z1: both together accept at least 50% of the 20 (lower than Y1: the rule is stricter). Z2: at most 1 of the 24.
- Z3: the dictionary alone is wrong on at most 25% of the 24. Otherwise it is no veto, whatever the two do together.
All three, or it is not wired.

## Erratum 7 (2026-12-21): smell the clause, not the sentence; and on real sentences
On Elinor's kept pages the rule of erratum 6 was right in 5 of the 13 places it accepted: smell judged long sentences by a denial elsewhere in them.
New: smell is given only the clause of the denying word (`clauseOf`: its subtree without other clauses, joined clauses and asides), and the asked word must be a verb.
DEV (those pages; 116 places the dictionary offers, labelled without seeing smell's verdict by the model that wrote the rule: 12 denied, 102 not, 2 unclear): sentence 5 of 12 and 8 of 102; clause 11 of 12 and 7 of 102.
FRESH-REAL.json: places the dictionary offers in library text, drawn by a seeded shuffle, 150 from Wikipedia and 80 from first-person books, labelled before smell is run and committed before scoring. "Denied" = the text says the asked deed was not done, or could or would not be. Unclear ones are marked null and left out. Read once.
- R1: of the places accepted by the clause, at least 70% are denied. R2: at least 60% of the denied are accepted.
- R3: the clause is right more often than the whole sentence among accepted, and accepts no fewer of the denied.
R1 and R3 must pass, or the clause is not wired. If R1 fails for both, the owner is told the lesson does not hold on real text.
It does not measure denials the dictionary never offers.
