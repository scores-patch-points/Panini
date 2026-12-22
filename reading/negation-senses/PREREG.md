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
