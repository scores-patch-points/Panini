# A closed-class tag only for a word the treebank has attested in it (written before any score)
The live parser (ud-parser.js) tags "Alexander" a preposition and "Luther", "Arthur", "Esther" conjunctions. UD calls ADP, AUX, CCONJ, DET, PART, PRON, SCONJ closed: a finite list, which each treebank's own lexicon holds.
english-parser.js has held them to it since 2026-10-14 (tagSentenceAttested; its own dev and test measurement is in Zenodotus native/docs/CALLIMACHUS.md); the live parser never got it. This wires the same rule into tagWith. No word list is added.
Arms: plain (tagWith as it was), closed (the rule). Gold tokens to both. Paired sign-flip over sentences, 999 draws, seed "closed-class", one-sided.
- E1 English EWT DEV: UPOS right words up with p < .05, and LAS right words not down. Only then:
- E2 English EWT TEST, read once: the same two.
- E3 other languages, each language's own test split where the codec here and a treebank here match: no language loses LAS words with p < .05. If one does, the rule is for English only and that is said.
