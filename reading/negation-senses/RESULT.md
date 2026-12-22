# Do we see, hear or smell a denial? Result (2026-12-21)

Marks: PREREG.md and its three errata, each committed before the run it governs. Every sentence set is English and model-written, with no second reader's key. The Declaration is real text.

## Smell (nearness: it nominates, never decides)
Predicted: a denial cannot be smelt. **Up close, it can.**

| called denied | plain denial (12) | denial with no denying word (16) | trap: denying word, deed happened (16) | nothing denied (20) | bad news that happened (20) | denial that is good news (12) |
|---|---|---|---|---|---|---|
| nomic | 12 | 12 | 5 | 0 | 1 | 9 |
| bge-m3 | 11 | 9 | 3 | 0 | 0 | 9 |
| mean of words | 12 | 9 | 16 | 0 | 2 | 8 |
| the reader, any denying word (Stanza) | 12 | 0 | 16 | 0 | 0 | 6 |

FRESH, scored once (the third smell's row came from a second start after a crash; same set, same rule). W1 (70% of the wordless denials) passes for nomic, 12 of 16; bge-m3 9 of 16 fails.
W2 (half the traps) fails for both embeddings: they do not just smell the word. The mean of words does, 16 of 16. W3 and W4 pass: nothing plain, and it is not gloom.
So nomic and the reader disagree usefully: smelt and not seen, 12 of 12 were denials carried by meaning; seen and not smelt, 11 of 11 were traps. Both together: 12 denials and 5 traps.
The reader's row asks only whether a denying word is marked. It does not ask whether the main clause is denied.

## The asymptote (REUSED pairs)
V2 passes. The distance a denial makes, inside k shared sentences: nomic .104, .055, .023, .007, .002, .0006 at k = 0, 1, 2, 4, 8, 16. At 16 it is 0.6% of what it was (bge-m3 2.2%, mean of words 0.1%).
The difference is still there and is too small to see. The reader, sentence by sentence, sees it in 60 or 61 of 68 at every k, and never in the 32 pairs without one (V4 passes).
V1 fails: alone, a denial lies much farther off than a rewording (AUC 0.90 to 1.00), about as far as changing the thing spoken of.
V3 fails its prediction: from one sentence, with that denying word never trained on, AUC 0.99 to 1.00.
What follows: smell a sentence at a time, never a passage.

## Seeing it in other languages (the Declaration nominates, the dictionary decides)
The treebanks mark a denying word in 70 of 97 codecs. In the rest, and for some words in the others, we were blind because the giver never marked it.

| | languages | dictionary usable | got a denying word | accepted words the treebank marks too | shuffled |
|---|---|---|---|---|---|
| DEV | 36 | 32 | 26 | 26 of 38 | 0 |
| HELD, read once | 32 | 25 | 19 (76%), F1 passes | 21 of 28 (75%), F2 passes | 0, F3 passes |
| blind (no marks) | 26 with an edition | 20 | 12 (60%), F1 **fails** | no treebank mark to compare | 0 |

Blind, found: Afrikaans nie, niemand; Assyrian ܠܐ, ܗܟ̰; Bengali না; Welsh ni, neb; Danish ingen; Esperanto neniu; Faroese eingin; Maltese ħadd; Punjabi ਨਹੀਂ; Sanskrit न; Vietnamese không; Yiddish ניט.
The other 371 languages, which have no codec here (no mark was set): the dictionary is usable in 84 and accepts a word in 32 of them; 1 of 371 with the paragraphs shuffled. Found, with 5 more where the dictionary knows fewer than 20 of the words (37 editions; numbers are the library's file names; not checked by a speaker): 041 nevienu; 042 nadie, ni; 044 naide; 047 seng; 049 kada; 055 nobadi, no; 059 ii; 060 ij; 061 ij; 067 ei; ast nun, naide, nin; ell δεν, κανείς; fri nimmen, gjin; fur no, nissun; gag diil; ido nulu; ilo awan; ina necuno; khk ч; lad dinguno; lin te; lld ne; lnc pas, degun; nno ingen; nob ingen; pap no; plt tsy; por ninguém; pov ka; prv degun; rmy nu; sco naebody; sme ii; smo leai; src nemos; uig ھەرقانداق; war diri, waray.

E1 fails on HELD: the best single proposal without the dictionary is right in 16 of 32 (mark 70%). E2 fails: runs of letters with no spaces, 16 of 32 (mark 60%). E3 passes, 1 of 32.
By the rule set beforehand (E1 and the blind languages both had to pass) **nothing here is wired into the reader**. The misses are of coverage: where a denial is part of the verb (Turkish, Tamil, Malayalam) no separate word exists to look up.

## Hearing
Not measured. In the suite a denial is heard as a cut from the source that says it, apart from the link it denies (Zenodotus native/READING-SPEC.md S69). Neither sense above does that: they say a denial is there, not whose it is.

## Found on the way
The GUM codec reads "hasn't" and "mustn't" as one unknown word, and the denial is lost (14 of 16 contractions; the main English codec 16 of 16). Elinor had been given that codec on her branch; she has the main one now. Her behaviour check held at 97 of 97 with the fault in place, so it does not cover this; a test now does.

## Wired: smell nominates, the dictionary decides (errata 4 to 6)
"Smith declined to paint the mural" has no denying word, so the reader took it as a line about Smith painting. English only, model-written sentences, each set FRESH when first read.

| set | rule for the dictionary | smell alone | dictionary alone | both |
|---|---|---|---|---|
| FRESH-CARRIED, 24 and 24 | the first, two steps | 18 and 0 | 16 and 9 | 14 and 0 |
| FRESH-OVER, 20 and 24 | every sense, words followed | 20 and 0 | 17 and 17 | 17 and 0 |
| the same, REUSED | the word's own definition | 20 and 0 | 13 and 4 | 13 and 0 |
| FRESH-OWN, 20 and 24 | the word's own definition | 20 and 1 | 11 and 2 | 11 and 0 |

(First number: denials accepted. Second: events that happened, wrongly accepted.)
Erratum 5 passed its marks only because smell carried it: that dictionary rule said "denies" of agree, begin and try. Under erratum 6 each stops what the other lets through: smell lets "dared to climb" by, the dictionary "rushed to operate" and "stopped to photograph". Z1 to Z3 pass.
It misses 9 of 20: neglected, hesitated, unwilling, powerless, gave up, omitted and others, whose definitions deny without the word "not".
It is wired as a proposal (`spoke.carried`, `panini.denial_proposed`). It withholds support and disputes nothing: "refused at first, and later painted it" is not told apart. 

### On real pages it is much weaker (EXPLORATORY, no mark set beforehand, judged by the model that wrote the rule)
Every sentence of the web pages Elinor had kept (11,131), every verb hanging under another: the dictionary offers 116 places, smell keeps 13, and 5 of the 13 are denials (failed to, 3; unable to, 2).
The 8 wrong: wanted or want to (3), "Skip to main content" (2), able to, allowed to be, keep informed. Two causes: smell judges the whole sentence, and a long one can hold a denial of something else; and the dictionary finds a "not" in some sense of want, able and keep.
So the 0 of 24 above is a number about short, single-minded sentences. What a mistake costs: one weak mention is not counted, and the log says so. Next: smell the clause and not the sentence, with real sentences as the fresh set.

### The clause, and not the sentence (erratum 7)
Places the dictionary offers in real text, labelled before smell was run by the model that wrote the rule (no second labeller). First number: denials accepted. Second: others wrongly accepted.

| set | whole sentence | clause of the denying word |
|---|---|---|
| Elinor's kept pages, DEV (12 and 102) | 5 and 8 | 11 and 7 |
| FRESH-REAL, library text (61 and 159), read once | 36 and 12 | **55 and 5** |

R1 (55 of 60 accepted are denials, 92%), R2 (55 of 61, 90%) and R3 pass. 10 unclear places were left out ("difficult to", "reluctant to", "unlikely to"). The clause is what is wired.
Still wrong: "stood opposed to", "almost failed to", "only briefly able to". Found on the way: after a letter with a separate accent the word positions slip ("refu ed"); the words themselves are used then (changed after scoring).
Not measured: denials the dictionary never offers (neglected, unwilling and others), so this is not the share of all denials caught.

FRESH-REAL.json and runs/real.txt are kept local because they hold library text; draw-real.mjs redraws the sentences.
