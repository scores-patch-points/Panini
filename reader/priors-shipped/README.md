# priors-shipped

Priors khora ships itself, read by `the-fold/prior-source.mjs` last, for a name neither the janus home nor KHORA_PRIORS_DIR holds. Each file is derived by a script in this repo from a received treebank and carries its giver and licence.

| file | derived by | from |
|---|---|---|
| `frame-san.json` | identity/pronouns-multilingual/san/build-frame.mjs | UD Sanskrit-Vedic (CC BY-SA 4.0): without it the Sanskrit read has no cast |
| `convention-spread-eng.json` | identity/novels/build-convention-spread.mjs | UD English-GUM train (CC BY 4.0), counts only: the per-document spread the convention rung (round 31, opt-in) reads as its null |
| `ud-tokenizer-eng.json.gz` | scripts/train-ud-tokenizer.mjs | UD English-EWT train (CC BY-SA 4.0): the English UDTokenizer@1, read by grammar-ud.js loadGrammar when the priors home files none; without it English is read bare |
| `language-aliases.json` | scripts/build-language-aliases.mjs | the Library of Congress ISO 639-2 registry (datasets/language-codes, ODC-PDDL-1.0) and catalog labels declared by hand: LanguageAliases@1, every label with its giver, scheme and time, read by language-grammar.js stemOf only for a label the registry does not resolve |
| `noun-nature-en.json` | scripts/build-noun-nature.py | Princeton WordNet 3.0 (its own permissive licence): which nouns name an animal, a plant, a natural thing or a stuff, by the lexicographer file of the first meaning, and of the others; read by chain/saying-read.mjs natureOf |
| `word-fit-eng.bin.gz` | scripts/build-word-fit.mjs, then scripts/word-fit-defined.mjs --trees (Wiktionary, CC BY-SA 4.0: words defined by one word) | UD English-EWT train (CC BY-SA 4.0) and 14 million words of Zenodotus's public-domain and government shelves, counts only: how words stand together and which slips are made, read by organs/word-fit.mjs |
