# Reading baseline changes (append-only; written by record.mjs)

## 2026-12-08: stage 1 of the move from Zenodotus: the files arrive byte for byte; prior-source.mjs then also reads the held-back priors from the library. Output of the moved files on fixed inputs is identical before and after.
files changed since the last record: reader/the-fold/language-grammar.js, reader/the-fold/language-names.js, reader/the-fold/language-names.data.js, reader/the-fold/prior-source.mjs, reader/priors-shipped/frame-san.json, reader/adapters/text/karaka-total.mjs, reader/priors-shipped/language-aliases.json, reader/priors-shipped/truecase-eng.json, reader/adapters/text/panini-roles.mjs, reader/priors-shipped/noun-class-en.json

## 2026-12-08: the Voice of the fold changes to grammar-ud.js, karaka-total.mjs and langid.mjs (Zenodotus pull request 66) arrive byte for byte with their history
files changed since the last record: reader/adapters/text/karaka-total.mjs

## 2026-12-14: the reader's output frozen before the front door moves here (reader code as at Panini 9c4db10, Zenodotus f8ab7876, janus 20e6332, penelope 2bf9666, khora 8104dc94); two runs gave the same bytes
frozen output recorded: 408 outputs from 79 texts

## 2026-12-15: stage 2: the front door and what it loads arrive from Zenodotus (f8ab7876) with their history. Their data reads go to the library through libraryFile; the log keeps the library's holon name. All 408 frozen outputs are unchanged through Zenodotus' door, and each data load returns what it did. The reading-critical files and the measured scores are held here now, moved unchanged and not re-measured.
files changed since the last record: reader/the-fold/prior-source.mjs, reader/reading.js, reader/the-fold/pharos-gate.mjs, reader/the-fold/fold-door.mjs, reader/the-fold/pharos-fold.mjs, reader/the-fold/fold-coref.mjs, reader/the-fold/fold-names.mjs, reader/the-fold/pharos-reading.mjs, reader/the-fold/reading-pack.mjs, reader/the-fold/read-process.mjs, reader/the-fold/read-core.mjs, reader/adapters/text/pronouns.js, reader/adapters/text/pronoun-registers.js, reader/adapters/text/pronoun-presence-chosen.js, reader/adapters/text/non-personal.js, reader/adapters/text/name-prior.js, reader/adapters/text/case-marked-clauses.js, reader/adapters/text/greek-seam.js, reader/adapters/text/language-competency.js, reader/adapters/text/gender-from-corpus.js, reader/adapters/text/name-convention.js, reader/adapters/text/role-collapse.js, reader/adapters/text/recase.mjs, reader/adapters/text/language-gate.mjs, reader/adapters/text/gender-chain.js, reader/adapters/text/gender-of-words.js, reader/adapters/text/speakers.js, reader/adapters/text/panini-doc.mjs, reader/adapters/text/panini-wikt.mjs

## 2026-12-15: Stands alone (nexus rule 15): the reader looks for no sibling or home folder; the library, priors, pharos and the janus link writer are handed in by environment with no default. Compared before and after on 18 of the 79 frozen texts (15 languages), all five repos' changes together, same inputs: parses, records, claims, sayings and detections are byte-identical; 13 read outputs differ only in gap messages (one sibling folder gone from the places searched; one reworded instruction). FROZEN.json was not re-checked or re-recorded (92 files of the pinned priors release are not on the machine used), so run.mjs --check will report those messages until it is. Scores not re-measured.
files changed since the last record: reader/the-fold/prior-source.mjs, reader/the-fold/pharos-gate.mjs, reader/the-fold/pharos-fold.mjs, reader/the-fold/pharos-reading.mjs, reader/the-fold/read-process.mjs, reader/adapters/text/pronoun-registers.js, reader/adapters/text/panini-wikt.mjs

## 2026-12-17: karakaRows adds one field, asks, to a question adverb whose sort was measured (place, time: Ground; reason: within; manner over a verb: Pattern of the predicate). Compared with origin/main on 95,115 gold-annotated sentences (1,624,450 words) in the 38 languages with a question-word table: no other field of any word changed; 909 words gained asks. Scores not re-measured: no label changed.
files changed since the last record: reader/adapters/text/karaka-total.mjs

## 2026-12-17: English how asks: a word whose glosses name a manner and a degree and nothing else keeps both in its question-word table (build-whslots), and karakaRows settles it by what the word stands on. ud-whslots-eng rebuilt with the builder from the kaikki English Wiktionary extract: how added, the six other entries unchanged. Compared with main on 108,737 sentences (1,841,016 words) in 38 languages: nothing changed outside English how, no panini label changed; of 318 how, 163 now ask the Pattern of the predicate, 114 are read as degree, 41 are left open. Scores not re-measured.
files changed since the last record: reader/adapters/text/karaka-total.mjs

## 2026-12-20: speakers.js: optional continuation/turn/addressed stages (off by default); an unclosed quotation now ends with its paragraph
files changed since the last record: reader/adapters/text/speakers.js

## 2026-12-20: speakers.js: speechVerbs export (verbs of saying learned from a text); no existing behaviour changed
files changed since the last record: reader/adapters/text/speakers.js

## 2026-12-20: every read now carries each sentence's giver ladder (organs/givers.js); attributing words from first dictionary senses; ratchet in eval/givers
files changed since the last record: reader/reading.js

## 2026-12-20: givers: first-person words from the dictionary (tables/ud-first-person) so a speaker's own view stays theirs; fresh set: own 66->68 of 80, reported 52->51
files changed since the last record: (none)

## 2026-12-20: givers: an I holds the floor where no one else does; fresh library extract right kind of giver 52->64 of 110; filed givers score unchanged
files changed since the last record: (none)

## 2026-12-20: givers: 'is', 'will' and others in the first-person list counted as I; list is now pronouns only and a verb reading is never the speaker. filed score unchanged; library extracts 58->61, 64->65 (reused)
files changed since the last record: (none)

## 2026-12-20: givers: a loosely hung clause gives the floor only with a verb of saying learned from the library (env PANINI_SAYING, else unchanged); fresh extract right kind of giver 54->71 of 103
files changed since the last record: (none)

## 2026-12-20: reading.js: an opt-in second reading (a for-whom must be handed in) carried beside the first, never in its place: slang by the dictionary's form-of, typos by nearness to a known word (a tie refused); the first read, its records and the baseline metrics are unchanged
files changed since the last record: reader/reading.js

## 2026-12-20: reading.js: the second reading's known list is the reader's own vocabulary and the dictionary, never the text's own forms (a typo repeated in the text is still a typo)
files changed since the last record: reader/reading.js

## 2026-12-20: carry-givers on the branch merged with main (experiment branch, not for main)
files changed since the last record: reader/reading.js

## 2026-12-20: speakers: a tag must be in the quotation's own paragraph; a quotation continues the previous speaker only within one sentence (experiment branch feat/carry-givers, TAGWINDOW-PREREG.md)
files changed since the last record: reader/adapters/text/speakers.js

## 2026-12-20: speakers: the speaker is the saying verb's subject, named by the cast or the reader's pronoun binding (experiment branch feat/carry-givers, VERBSUBJECT-PREREG.md)
files changed since the last record: reader/adapters/text/speakers.js

## 2026-12-20: carry-givers: plain turn-taking leaves a quotation unnamed (experiment branch)
files changed since the last record: (none)

## 2026-12-20: carry-givers: the carried name is a possibility carrying the measured record of its cue (env PANINI_BASIS_RECORD)
files changed since the last record: (none)

## 2026-12-21: Person=0 placed at NUL·Figure (absence at the argument), declared, from the structural absence test (tekne ABSENCE-RESULT.md)
files changed since the last record: (none)

## 2026-12-21: universal-grammar.js joins the reading-critical files: eot-rich.js reads its table on every read, and a placement change (Person=0 to NUL·Figure) was not caught by the baseline
files changed since the last record: reader/kernel/universal-grammar.js

## 2026-12-21: eight more files that change the read's marks join the reading-critical list: cube.js, eot-rich.js, givers.js, carry-givers.js, second-reading.js, grammar-packs.js, ud-first-person, ud-attributors
files changed since the last record: reader/kernel/cube.js, reader/kernel/eot-rich.js, reader/organs/givers.js, reader/organs/carry-givers.js, reader/organs/second-reading.js, reader/adapters/text/grammar-packs.js, tables/ud-first-person.json.gz, tables/ud-attributors.json.gz

## 2026-12-21: the read's log entry carries the giver ladder summary (givers-summary.js, pharos-gate.mjs); the ladder was computed and thrown away before
files changed since the last record: reader/organs/givers-summary.js, reader/the-fold/pharos-gate.mjs

## 2026-12-21: the saying verbs and the cue record move into Panini tables (ud-saying-verbs.json, cue-record.json) and load by default: all NL mechanics in Panini (owner 2026-12-20); the filter applies to English only
files changed since the last record: reader/organs/givers.js, reader/organs/carry-givers.js, tables/ud-saying-verbs.json, tables/cue-record.json

## 2026-12-21: restore rowsOfLines (my edit had cut it); the saying verbs and the cue record load from Panini tables by default
files changed since the last record: reader/organs/givers.js

## 2026-12-21: five speaker-side files that run on a quoted-speech read (source, cast, asserted, heard-nominals, wikidata-name-giver) added to the list; no reading behaviour changed, only what is watched
files changed since the last record: reader/organs/source.js, reader/organs/cast.js, reader/organs/asserted.js, reader/adapters/text/heard-nominals.js, reader/adapters/text/wikidata-name-giver.js
## 2026-12-21: givers.js: one options function for the ladder's lists (giverOptionsFor) and giverOfRows for a caller that reads a line at a time; the filed givers score is unchanged (247 / 352)
files changed since the last record: reader/organs/givers.js

## 2026-12-21: givers.js: a listed first-person word does not count where the parser marks it a possessive particle (PART): "Lydia's eloping" was read as the speaker's own word. Variant C of FIRSTPERSON-PREREG.md (variants A and B failed mark 1, recorded there). Givers ratchet unchanged on all ten languages (reported 247 of 404, own 352 of 404).
files changed since the last record: reader/organs/givers.js

## 2026-12-21: grammar-packs.js: two new English keys, empty and range, read only by clause-respects.js; every other pack value is identical (compared key by key), so no reading metric was re-measured
files changed since the last record: reader/adapters/text/grammar-packs.js

## 2026-12-21: grammar-packs.js: one new English key, helped, read only by the story chain's denyingRows; the two keys of the entry before are gone. No reading metric re-measured: nothing else reads it
files changed since the last record: reader/adapters/text/grammar-packs.js

## 2026-12-22: reading.js: which words deny and where a denial lands is settled in rowsOfFor for English, for every parser; the story chain reads through it; spoke.mjs writes readings to an instance's hub. Negation gold (80, REUSED) through the front door: Stanza 66 to 73, own 65 to 69, none lost. Other languages' rows unchanged. The filed givers score is unchanged (247 reported, 352 own, of 404 each). Five files added to the guard
files changed since the last record: reader/reading.js, reader/adapters/text/negators.mjs, reader/adapters/text/verb-forms.mjs, reader/adapters/text/wiktionary-pack.js, scripts/rows-from.mjs, reader/spoke.mjs

## 2026-12-22: a denial with no denying word is proposed on the hub (carried-denial.mjs, spoke.mjs carried): smell nominates, the dictionary's own definition decides (FRESH-OWN 11 of 20 and 0 of 24). reading.js only hands out the dictionary's judge; no row changes
files changed since the last record: reader/reading.js, reader/adapters/text/carried-denial.mjs, tables/denial-direction.json, reader/spoke.mjs

## 2026-12-22: carried-denial.mjs, spoke.mjs carried: smell is given the clause of the denying word, not the sentence (FRESH-REAL: 55 of 61 denials and 5 of 159 others; the sentence 36 and 12). No row changes
files changed since the last record: reader/adapters/text/carried-denial.mjs, reader/spoke.mjs

## 2026-12-22: givers: a bare number or symbol with no subject is not a held clause (footnote marks); filed givers score unchanged 247/352; fresh changed sentences 3 -> 40 right of 57 (tekne FLOOROBJ-RESULT.md)
files changed since the last record: reader/organs/givers.js

## 2026-12-22: wiktionary-pack.js, negators.mjs: the closed-forms table says which words can be a denying word at all, so the dictionary is opened 12 times and not 125 on 70 sentences; karaka-total.mjs exports isTimeNoun, no change in it. No row changes: 135 sentences incl. 14 denials byte-identical to 052c528 (sha 90364d6bae2bd50b). The hunt (organs/void-hunt.js) reads rows and writes none.
files changed since the last record: reader/adapters/text/karaka-total.mjs, reader/adapters/text/negators.mjs, reader/adapters/text/wiktionary-pack.js

## 2026-12-22: english-parser.js: a word that is also the name of an object's own property (constructor) no longer crashes the parser; rows of 135 sentences unchanged
files changed since the last record: (none)

## 2026-12-22: pharos-fold.mjs: foldReferents takes two opt-in options, names and settle; absent, its output is what it was (22 pages compared, 0 differ)
files changed since the last record: reader/the-fold/pharos-fold.mjs
## 2026-12-22: reading.js, read-process.mjs: a read that left the hyperlexicon out (lexicon: false, none filed, or asked and not answered) names it on its gaps (hyperlexicon_not_asked, no_hyperlexicon_for_language, hyperlexicon_unanswered). Gaps only: no row, role or binding code changes, so no reading metric was re-measured
files changed since the last record: reader/reading.js, reader/the-fold/read-process.mjs

## 2026-12-22: no language is assumed: codecs are composed from the text, every reading of a sentence is logged with this read's guess marked. Measured: cast, pronoun presence, clauses and edges identical to main on 6 English texts (one War and Peace excerpt, five Gutenberg excerpts; two composed eng+fra). NOT measured: the GUM pronoun-binding metrics (not re-run), parse accuracy of the guess, any non-English text against gold.
files changed since the last record: reader/reading.js, reader/the-fold/pharos-gate.mjs, reader/the-fold/read-core.mjs

## 2026-12-22: rival reading entries moved from SIG·Figure to INS·Figure (SIG is left out of a log merge), and cube cells declared in the codec modules. No reading output changes; no metric re-measured.
files changed since the last record: reader/the-fold/pharos-gate.mjs

## 2026-12-22: the reading entry also carries the words only that codec holds (ownWords). No reading output changes; no metric re-measured.
files changed since the last record: reader/the-fold/pharos-gate.mjs, reader/the-fold/read-core.mjs

## 2026-12-22: merge of feat/where-referents with main at 349af1a: both sides' files, no further change
files changed since the last record: (none)

## 2026-12-23: one independent doer to a predicate: ud-parser.js keeps the surest of two subjects and gives the other its next best label, karaka-total.mjs gives no second doer beside an expressed one, ud-tokenize.js cuts a long dash out of a word. UD test sets, first 500 sentences, 11 languages: subject F1 up in 10 (Persian 74.30 to 78.09, Yoruba 88.27 to 90.71, English 89.22 to 89.78), Korean 47.07 to 46.98 (its gold itself holds two-subject heads); LAS within 0.06 below to 0.43 above. Predicates with two or more doers in three 15,000-character novel excerpts: 56 to 3
files changed since the last record: reader/adapters/text/karaka-total.mjs

## 2026-12-23: a bare word before the subject that loses the subject label is nsubj:outer, not a loose modifier. Same 11 test sets: LAS up in 6, down 0.04 in Yoruba, subject F1 unchanged; givers score back to main's on the 40 Chinese pairs (38 own)
files changed since the last record: (none)

## 2026-12-23: names ask the parse (one-name.js: two neighbouring words are one name only if the sentence's roles join them); a word the treebank never saw is looked up in the hyperlexicon before its neighbours class it (dictionary-words.js); no read without the dictionary, and a question lost on a dead line is asked again. Measured: The Call of the Wild, 700 sentences: cast 69 to 63, 'mercedes_interfered' and 'arctic_travel' gone, john_thornton whole (names step alone); 60,000 characters of the same book: cast and edges unchanged by the dictionary step, 788 of 826 unseen words known. NOT re-measured: GUM pronoun binding, parse accuracy (no parser code changes)
files changed since the last record: reader/reading.js, reader/the-fold/read-core.mjs, reader/adapters/text/one-name.js, reader/adapters/text/dictionary-words.js, reader/adapters/text/heard-nominals.js

## 2026-12-23: every read says whom each pointing word may point at (w.wordLinks: every candidate with its belief, any language with a parse), beside the older pronoun lists, which are unchanged. Kept texts, scored once, CorefUD 1.3 train, 17 sets, 11 languages, 3389 words with an earlier mention: right 46.7 (older lists 15.6), wrong 25.1 (4.9); all decisions 50.8 (43.0). Worse on one set, French-ANCOR, which marks 99% of its I and you as each a new person
files changed since the last record: reader/reading.js, reader/adapters/text/word-links.js, tables/word-links.json

## 2026-12-23: word-links.js: its header now states the kept-text score; no change to what it does
files changed since the last record: reader/adapters/text/word-links.js

## 2026-12-23: one language mix runs through the whole text and wakes languages on demand (codec-trail.mjs); a sentence heard in several languages is parsed by their grammars together; cries move no mix; dictionary answers are remembered and fade; names are tried only where their words stand; eight files that decide a reading are now watched. Measured, DEV half of CorefUD sets, whom a pointing word points at, 8 of 24 sets (the ones finished under all arms; 2163 words, ca cs de en): all decisions 60.8 with the reader recorded before, 60.8 now, 60.9 now with no language told; the older pronoun lists 40.4 in all three. HELD-OUT, experiments/codec-trail: language of a sentence right where the vote was wrong 34, the other way 2; cries 103 to 190 of 200; Turkish-German sentences LAS 28.09 to 35.86. NOT re-measured: the GUM pronoun binding in metrics, the other 16 sets, one-language parse accuracy, whole-book time with mixed grammars. Old Church Slavonic (cu_proiel) left out: the dictionary check refused the read under the old and new arms
files changed since the last record: reader/the-fold/prior-source.mjs, reader/reading.js, reader/kernel/eot-rich.js, reader/organs/givers.js, reader/adapters/text/word-links.js, reader/the-fold/read-core.mjs, reader/the-fold/composed-codec.mjs, reader/the-fold/codec-trail.mjs, reader/the-fold/language-loop.mjs, reader/the-fold/codec-regions.mjs, reader/adapters/text/ud-parser.js, reader/adapters/text/grammar-ud.js, reader/organs/hypergraph.js, reader/organs/wikt-slim.js

## 2026-12-24: Speed only: no reading changed. The dictionary was opened three times for every text and never let go (some 200 MB a tale); it, the noun fallback, the name tables and the word and letter costs are now worked out once a process. Checked by hash of records, cast, pronouns, gaps and fold: 9 whole tales and 34 passages in 17 languages, all identical (2 more, Tagalog, refused by both). Not re-run: the scored sets.
files changed since the last record: reader/reading.js, reader/the-fold/fold-door.mjs, reader/adapters/text/gender-chain.js, reader/adapters/text/panini-wikt.mjs, reader/the-fold/language-loop.mjs
## 2026-12-24: a word's sort is weighed: the dictionary's sorts of it, and how the rest of the text reads it, beside the tagger's own sum, nothing forbidden (word-sorts.js; en es fr de cs lt ru tr; any other language is a typed gap no_word_sorts and reads as before). UD dev, learned on one half and scored on the other: LAS up in all 8 (cs 72.87 to 75.16, en 80.32 to 80.55). CorefUD dev, 16 sets, REUSED: word sorts 91.7 to 92.1 (z 4.6), whom a pointing word points at 59.1 to 59.2 (z 0.7). Only readDocument weighs; readForDoor and a sentence parsed under several grammars at once do not. NOT re-measured: the GUM pronoun binding in metrics
files changed since the last record: reader/reading.js, reader/adapters/text/word-sorts.js, tables/word-sorts.json, reader/adapters/text/grammar-ud.js

## 2026-12-24: every link says whom it comes down to through the pointing words between (someone, nobody, named), and the read lists everyone the text names (someones). Links themselves unchanged. CorefUD dev, REUSED, 32 whole texts: beings pointed at that are held, cast 51, someones 115 of 145
files changed since the last record: reader/reading.js, reader/adapters/text/word-links.js

## 2026-12-24: A pronoun is an alias on loan. A word the trees never met but the dictionary enters as a pronoun of its own (ze, xe, hir) reads as third person, no gender, instead of the parser's guess (xe was read as I); not after a determiner, adjective or number, nor when heard as a determiner. whom.js gives every possible referent with its belief, and nobody named below the line. Whom, first choice right, being named before: CorefUD 473 texts REUSED .497 to .548 (z 3.3); GICoref 91 texts, first run FRESH, .499 to .707 (z 5.0), re-run after the rule was narrowed REUSED .706. Known wrong hits of the new rule in 7 CorefUD sets: about 22 of 411,000 words (tone, divers, manch). The scored reading sets were not re-run.
files changed since the last record: reader/adapters/text/word-sorts.js, reader/adapters/text/grammar-ud.js

## 2026-12-24: Every read now says whom each third-person word is on (w.whom, and whom on each of w.wordLinks): every possible one with its belief, nobody named below the line, and what each being has been pointed at with. Beside the links, never in their place: nothing read before is changed by it. tables/whom.json is learned partly from noncommercial sets and says which. The table as shipped: GICoref, 91 texts REUSED, first choice right .706; names someone 26 in 100 times, right 94 in 100. The scored reading sets were not re-run.
files changed since the last record: reader/reading.js, reader/adapters/text/word-links.js, reader/adapters/text/word-sorts.js, tables/word-sorts.json, reader/adapters/text/whom.js, reader/adapters/text/voices.js, reader/adapters/text/talk.js, tables/whom.json, reader/the-fold/read-core.mjs, reader/adapters/text/grammar-ud.js

## 2026-12-24: Speed only: the table of words that can deny at all now names the installed dictionary too (it is October's table and seven entries more), so a word that cannot deny is not looked up; 400 sentences' rows and records identical by hash with the lookups and without. Merged with main (whom chain). Scored sets not re-run.
files changed since the last record: reader/reading.js, reader/the-fold/fold-door.mjs, reader/adapters/text/gender-chain.js, reader/adapters/text/panini-wikt.mjs, reader/adapters/text/wiktionary-pack.js, reader/the-fold/language-loop.mjs

## 2026-12-24: A verb the trees never met that the dictionary holds as its own lemma (sing, wring) is no longer read by the ending it shares with inflected forms (Birds rarely sing was a present participle, so no claim): it takes what lemma forms took in the same trees (tables/ud-lemmaform-<code>.json, written by scripts/build-featctx.mjs beside the place table, whose bytes do not change; filed for eng), weighed by its place as before. Only where word sorts are weighed (readDocument) and the count is filed; any other language reads as before. Verbal features right, UD dev, our own sorts and parse, shipped codec: eng EWT 1901 sentences, 3 words change, 0 right before, 3 after; ces CAC 603 sentences, 4 change, 0 before, 3 after (not filed: the Czech trees on this machine are a later version than its place table); lit 0 change. Fresh sentences of mine (20, first run): verb finite 8 to 13 of the 16 read as verbs. Tried on forms the trees did meet: worse in Czech (9 change, 5 right before, 3 after), left out. 40 kept sentences: rows' heads, relations and sorts unchanged. Scored reading sets not re-run.
files changed since the last record: reader/adapters/text/word-sorts.js, reader/adapters/text/ud-parser.js, reader/adapters/text/grammar-ud.js

## 2026-12-24: ud-parser.js train(): a subtypes option (default off, as since 97216ac) so a codec can be relearned with the relation subtypes the shipped one has; training only, no read changes
files changed since the last record: reader/adapters/text/ud-parser.js
## 2026-12-24: Only a read that says whose it is (forWhom) changes; 60 sentences read without it are identical to main by hash. A word never met is weighed: what the dictionary lists it as a form of, else what its pieces may stand for (organs/pieces.js, counted from dictionary pairs by scripts/learn-pieces.mjs), against its being a word of its own; all weighed are kept (second.changes[].tried, unsettled). Before, a word the dictionary listed as a form was passed over. Pieces alone, 400 forms of words never learned from, FRESH: the sentence read as with the known word 127 to 194, better 67, worse 0; past 90% belief 79 of 87 right; 1 of 300 own words changed how its sentence was read. Whole door, 359 of the same sentences, REUSED (faults were fixed on them): 85 to 252, better 175, worse 8; own words changed 1 of 300. The older typo exam, REUSED: 14 of 19 recovered, 0 lost, as before. English only: no other table was learned. eot-rich.js is listed because main had changed it (PR 55) without recording it; not measured here.
files changed since the last record: reader/reading.js, reader/kernel/eot-rich.js, reader/organs/pieces.js, reader/organs/second-reading.js

## 2026-12-24: Where the table of word pieces is kept can be handed in (WORD_PIECES), so an instance that learns its own keeps it beside its own dictionary. Nothing read changes.
files changed since the last record: reader/reading.js

## 2026-12-24: Say "doing", not "deed": names, comments and one printed reason in voices.js ("the talk hangs on a doing"). No rule or table changed; scores not re-measured.
files changed since the last record: reader/adapters/text/whom.js, reader/adapters/text/voices.js, reader/adapters/text/carried-denial.mjs

## 2026-12-24: The second reading carries its meaning as well as its rows, so what a word never met was taken for can be reasoned from. First readings unchanged.
files changed since the last record: reader/reading.js

## 2026-12-25: whom: the three marks renamed by Say doing, not deed are renamed in tables/whom.json too, so their learned weights are read again. No weight re-learned. Opened GICoref set (1,431 words), first choice right: .679 before, .706 after (as before the rename).
files changed since the last record: tables/whom.json
## 2026-12-25: A said thing has a predicate (ud-parser.js tagSaid, loneVerb; tables/predicate-witness.json, counted from UD English EWT train). A sentence the tagger leaves with no verb is read once more with three counts leaning on its likeliest word (closing mark, agreement with the word before, the noun reading under its determiner), set against the tagger's own gap; a sentence whose one verb hangs from a noun with no subject or marker of its own is parsed again with that verb as root. Plain statements, verb as root with its doer: built-from 10 to 18 of 20, held-out 15 to 24 of 30, same forms as nouns 20 of 20 both. UD English EWT dev, 2001 sentences, treebank words: sort 94.90 to 94.89, head+relation 81.49 to 81.47, every predicate lost 8 to 6 of 1452, predicate invented 17 to 23 of 549 verbless sentences. Library, seeded samples of saved readings heard as English: sentences with no predicate 22.3 to 11.9 in 100 (seed 7) and 20.3 to 10.7 (seed 11), most of the gain being one corpus's header line; non-English text read as English gains invented verbs too (the language fault, upstream, not yet fixed). Scored coreference sets not re-run.
files changed since the last record: reader/adapters/text/word-sorts.js, tables/predicate-witness.json, reader/adapters/text/ud-parser.js, reader/adapters/text/grammar-ud.js

## 2026-12-25: Questions that open with a helper, a helped verb's form, and pointing words by place (ud-parser.js; tables/predicate-witness.json: opens, helper, placed). The closing mark leans on the first word (Do ... ? a helper, not a command); a sentence with a helper and no verb is asked for its verb after the helper (Does every metal conduct electricity? had electricity as the verb); a subjectless root verb with a noun hung as its compound is parsed again; a verb takes the form its nearest helper gives nine times in ten in the trees (sing after do was a participle, measure after did a command); a pronoun or determiner the trees read more than one way is read by its own relation and its head's (every pronoun that was relative). Helper questions, verb root in the right form with its subject: built-from 11 to 20 of 20, held-out 19 to 27 of 30; commands unchanged. that pointing back: 0 to 19 of 20, relative 8 of 10 both. UD English EWT dev, treebank words: sort 94.90 to 94.89, head+relation 81.49 to 81.47, features exact on pronouns and determiners 93.16 to 97.87, on verbs 68.52 to 69.09. Scored coreference sets not re-run.
files changed since the last record: tables/predicate-witness.json, reader/adapters/text/ud-parser.js

## 2026-12-25: A pointing word's place overrides the lexicon's reading only where the trees settle it nine times in ten (what as the root's subject was made relative: What is a sample in statistics? lost its asking mark). EWT dev, features exact on pronouns and determiners: 93.16 installed, 97.87 before this, 98.04 now. that pointing back still 19 of 20.
files changed since the last record: reader/adapters/text/ud-parser.js

## 2026-12-25: round 3: a form the dictionary enters as a form of another word is read as that word where its place takes it; a base form is read as one
files changed since the last record: reader/adapters/text/word-sorts.js, tables/predicate-witness.json, reader/adapters/text/ud-parser.js, reader/adapters/text/grammar-ud.js

## 2026-12-25: round 3, second part: the word is swapped only where the reader's own rule saw no ending; else only the lemma is the dictionary's
files changed since the last record: reader/adapters/text/word-sorts.js, reader/adapters/text/grammar-ud.js

## 2026-12-25: round 3, third part: only a word the trees know vouches for the sort given; a form whose other word the trees never met gives its lemma only
files changed since the last record: reader/adapters/text/word-sorts.js

## 2026-12-25: round 5: a relation is barred under a lone verb only when few of its own uses are under verbs; the calling-to is kept
files changed since the last record: tables/predicate-witness.json, reader/adapters/text/ud-parser.js

## 2026-12-25: Join of two teams' reader fixes on main 87943e4, local branch claude/reader-join (not merged). Rows: a said thing has a predicate; helper questions, a helped verb's form, pointing words by place; forms of other words by the dictionary; language per passage; calling-to kept. Who: someone unnamed always possible, an unmet noun's kind from its own definition; a quoted cry stays with its tag. Also: tables/whom.json's three mark names follow main's rename (doing, not deed), which had silently dropped their weights (opened GICoref first choice .706 at 43447c7, .679 on main, .706 here; .711 with Who's extra table, as Who alone). New door readSentences in reading.js for callers that keep rows by sentence. Measured on the joined branch: every one of Rows' marks equals Rows alone (plain held-out 24 of 30, helper questions 27 of 30, that 19 of 20, pairs 22 of 30 and 19 of 20, EWT dev sort 94.89 head+relation 81.48, calling-to 140 and 143 of 1,500, language 0 of 540 and as alone on English); Who's speakers 42 of 51 as alone. One interaction, not fixed: on Who's six slices one thing is now said as the one meant (rivers, for they), because the rows now read it rightly as a noun. 48-book slice: 3,471 of 21,257 sentences read differently from 43447c7. Frozen outputs not re-recorded.
files changed since the last record: reader/reading.js, reader/adapters/text/word-sorts.js, tables/predicate-witness.json, reader/adapters/text/whom.js, tables/whom.json, reader/adapters/text/ud-parser.js, reader/adapters/text/grammar-ud.js

## 2026-12-25: Landing of the join on main abb0cf2. Left out of it: the cut that keeps a quoted cry with its tag (it decided by whether the next letter is small; nothing is decided by capital letters), so the sentence cut is main's and speakers of quoted stretches on the two novels are 34 of 51 as on main, not the 42 of 51 the join's note above gives. A counted, case-free test reached 38 of 51 and is not in this change. Re-measured on this commit: Rows' marks all as Rows alone; opened GICoref set first choice .706; the rivers case stands. tables/lean-by-definition.json, tables/language-vouch.json and passage-language.js are now held by this record.
files changed since the last record: tables/lean-by-definition.json, reader/the-fold/passage-language.js, tables/language-vouch.json

## 2026-12-25: Four things the reader worked out and the saved rows did not carry (branch claude/reader-kept, local). (1) understood.subject on a predicate that shares its subject: candidates with via, of and a share counted from UD_English-EWT's enhanced layer (tables/understood-subject.json); EWT dev gold trees: first candidate names 541 of 615 understood subjects, 541 of 589 shared candidates confirmed; key doings two agent readers accept with a subject on the row, written or understood: TEACH 53.0% -> 78.1%, RARE (fresh check) 44.4% -> 79.3%, HELD 48.5% -> 78.0%; individual|collective by the rule reading it: TEACH 79.4 -> 84.9, RARE 80.5 -> 83.9, HELD 79.2 -> 86.0; the doer rule reads the understood doer (35 of 15,963 slice sentences change a role). (2) helperMood on the predicate a mood-less helper carries (tables/helper-mood.json, now read): possible|actual TEACH 84.2 -> 84.4, RARE 87.4 -> 87.4, HELD 84.0 -> 84.0. (3) karakaRivals: the role distribution kept, no role changed (0 of 15,963); 48-book store 8,044 -> 8,753 KB. (4) quoted / reported on rows through readSentences, a quotation carried to its paragraph's end where the caller gives paragraphEnds: 200 seeded sentences of five novels, one blind agent judge: 109 of 111 judged quoted are marked, 0 of 89 judged not quoted are marked. Labels are agents' judgements. 48 books, all four: 7,838 -> 8,878 KB.
files changed since the last record: reader/adapters/text/karaka-total.mjs, reader/reading.js, reader/adapters/text/quote-frames.js, reader/adapters/text/speech-frames.js, tables/helper-mood.json, tables/understood-subject.json, reader/adapters/text/ud-parser.js, reader/adapters/text/grammar-ud.js

## 2026-12-25: Landing the kept marks on main 440d594. The learned verbs of saying (tables/ud-saying-verbs.json) leave the tree and this record: the list was counted over a library of mixed licence and is not shipped; with none, sayingVerbs() gives null, readSentences says so and marks no row reported, and the giver ladder keeps every loosely hung clause (the list's own note: kind of giver right 71 of 103 with it, 54 without; not measured again). Measured with the PUBLISHED English reader and no list, against main: key doings with a subject on the row TEACH 51.4% -> 76.5%, RARE 46.7% -> 78.7%, HELD 48.5% -> 78.3%; individual|collective TEACH 78.6 -> 83.9, RARE 80.5 -> 84.6, HELD 78.2 -> 85.3; possible|actual TEACH 84.4 -> 84.7, RARE 87.4 -> 87.4, HELD 84.4 -> 84.4; quoted 109 of 111, 0 of 89 marked wrongly; the rivals commit changes no role (0 of 53,890 rows in 1,739 key sentences); the earlier reader marks (plain statements, questions, pointing words, old pairs, calling-to, EWT dev, language) are the same as main's to the digit. Labels are agents' judgements.
files changed since the last record: reader/reading.js, reader/organs/givers.js

## 2026-12-25: short sayings: a finite verb takes its subject's number and person, a base form is read by its place and by the verb it is joined to, and a question whose copula was hung on the first noun is read once more; counted into tables/short-sayings.json from UD English EWT (train). Measured on EWT dev, published reader / locally relearned reader, main -> here: verb features exact 68.61 -> 88.17 / 69.12 -> 88.73; commands read as commands 133 -> 144 of 179 / 142 -> 152 of 186; sort 94.37 = 94.37 / 94.89 = 94.89; head+relation 80.66 -> 80.70 / 81.48 -> 81.50; invented predicates 26 of 549 unchanged / 23 unchanged. Pronoun binding not re-measured.
files changed since the last record: tables/short-sayings.json, reader/adapters/text/ud-parser.js, reader/adapters/text/grammar-ud.js

## 2026-12-25: giverCode: a language whose stem the reader's table does not know (a held codec with no word-class file) is given its standard code instead of none; rows of every language that had a code are unchanged (the four givers-ratchet tests fail as on main, nothing else)
files changed since the last record: reader/reading.js

## 2026-12-25: readDocument refuses a read whose dictionary stopped answering after the check before the read (it left one gap and went on); allowDegraded still reads on and names the gap. No row of a read the dictionary answered changes: whole suite under the published and the local reader, the same tests fail as on main 88b0a3f (the four givers-ratchet), plus the new reader/tests/dictionary-mid-read.test.mjs passing
files changed since the last record: reader/reading.js

## 2026-12-25: The verbs of saying are counted again, over permitted texts only, and are read from tables/saying-verbs-eng.json: 13,583 library texts whose own front matter states public domain, CC0 or CC BY (5,633,569 saved sentences; no share-alike, research-only, unlicensed or untraced text, and none of the 38 whose label was checked and not taken, scripts/saying-licence-doubts.tsv), by the unchanged recipe scripts/learn-saying.py; the texts and their licences are in tables/saying-verbs-eng.sources.tsv. The first list's path (tables/ud-saying-verbs.json) stays ignored and is no longer read. 137 verbs and 459 nouns (the first list, counted over the whole library, had 402 and 926; 89 verbs and 233 nouns are in both). Measured on the seed-47 library draw of 103 sentences, kind of giver right: no list 53, this list 64, the first list 64 (given to English only, as shipped); 53, 70 and 70 with the list given to every language as on 20 Dec. Rows marked reported in five novels read whole (35,664 sentences): none without a list; with this one 9,227 rows in 614 sentences (the relearned English reader) and 9,440 in 623 (the published one); with the first list 11,131 in 732 (relearned). Lost to the higher bar of these texts (base rate 0.0153 against 0.0088): suggest, explain, repeat, conclude, announce and other verbs under 5 times the base. Labels are agents' judgements. The readings counted were made with an English tagger relearned on EWT, GUM and CHILDES, so the table carries CC BY-NC-SA 4.0 and says it is non-commercial.
files changed since the last record: reader/organs/givers.js, tables/saying-verbs-eng.json

## 2026-12-25: readSentences reads each sentence in its own bounded passage, and openSentences reads the same one sentence at a time for a book (reader/reading.js, A BOOK'S SENTENCES). The context has a name (sentenceContext, passage-around@2): the sentence and its neighbours on both sides until they hold 50 words, 50 sentences a side at most; an open quotation from its paragraph's start, 50 sentences back at most. The passage gives the language (one function, languageOfPassage) and the witnesses for a word's sort. Before, a passage was cut from the start of whatever was handed in and the witnesses were every sentence handed in, so one line of a long book cost the whole book. A whole book and the neighbourhood alone give the same rows (0 of 691 sentences differ, three texts). The dictionary is asked by organs of the read's own (readingSession) and an ask it does not answer stops the read. Measured against main eafa2d3, published reader / locally relearned reader: Rows' marks, the language marks and the peeked sentences identical; quotation on main's own 200 sentences 109 of 111 and 0 of 89 marked wrongly, as main (marks the same on 199 / 200 sentences); key doings with a subject on the row, the three sets together, 1,092 of 1,415 -> 1,091 of 1,414 / 1,108 -> 1,101 (item by item: right on main only 11, right here only 10 / 11 and 5; sign test p = 1.00 / 0.21); individual|collective 6 and 4 / 4 and 6; possible|actual 4 and 2 / 3 and 2: no mark moves beyond chance. Word sort on EWT dev by what a word's witnesses are: the sentence alone 95.01 / 95.49, its passage 95.10 / 95.50, the whole document 95.09 / 95.47. Labels are agents' judgements. Pronoun binding not re-measured.
files changed since the last record: reader/reading.js, reader/adapters/text/word-sorts.js, reader/the-fold/passage-language.js

## 2026-12-25: saying back (kernel/eot-rich.js): measureWordPairs added and linearize asks a word-level pair first when the pair table holds one; nothing on the way in is changed (toEot, annotationFromMeaning and every reader file are as they were), so no reading was re-measured; the whole suite fails only what main fails under the published reader and the local one
files changed since the last record: reader/kernel/eot-rich.js

## 2026-12-25: A codec is enough to be a known language: where no word-class prior (pos-<stem>.json) is filed beside a held codec, one is read off the codec's own word list (the-fold/prior-source.mjs posFromCodec; stemOf and availableStems accept the stem; read-core files the gap pos_prior_from_codec with the codec's own held-out score). Five published codecs had none and the full door refused them: gsw, pbu, pes, sms, ydd. No row of a language read before changes (a filed prior is read first, as before). Measured once on held-out trees of the five, read through the full door (records given / sentences; word class right, against classes dealt within the sentence): before, 0 records of 393. After, with the tables as they are on main: gsw 15/15, 43.1% (dealt 13.1%); pes 113/113, 74.0% (22.5%); sms 56/56, 33.6% (19.6%); ydd 80/80, 86.8% (11.5%); and on an earlier sample read with more tables beside it all five gave records for every sentence (pbu 9/9, 52.1% against 22.9%). Skolt Sami reads badly (its codec was taught on 20 sentences) and its gap says so. Also here, changing no reading: bank/HELD-OUT.tsv and scripts/fitting-trees.mjs (the table builders get their trees one way, never a held-out sentence; licence from the treebank's own file), and the join gate of build-word-sorts. Whole suite under the published and the local reader: 551 tests, the same four fail as on main d4925df
files changed since the last record: reader/the-fold/language-grammar.js, reader/the-fold/prior-source.mjs, reader/the-fold/read-core.mjs

## 2026-12-25: The dictionary is weighed, and predicates are counted, for more languages: tables/word-sorts.json holds 54 languages (8 before) and tables/predicate-witness.json 68 (1 before), by the unchanged recipes run through scripts/fitting-trees.mjs for every codec language whose trees may be released; word-sorts entries only through the join gate (14 left out: aii bel bho gug hau hrv koi mal quc tgl wuu yor yrk yue). The entries that were on main are the same bytes, so English and the seven other languages read as before; every language with a new entry is a new reading generation, and readings kept in those languages must be read again. Held back, not here: arb glg hin ita pol (built from permitted trees but fitted against a codec released as non-commercial). Measured once on held-out trees never used for fitting (the next fifty sentences of each kind after a first sample; 49 languages; full door; a sentence cut differently from the trees counts as wrong), this reader against the same reader without the new entries: word class of words the codec never met 2,209 to 2,271 of 3,471 (63.6% to 65.4%, paired over sentences z 6.1); word class of all words 70.7% to 71.3%; the subject of the root in sentences of at most 8 words 677 to 690 of 1,057 (64.0% to 65.3%); with the new entries dealt among their keys (seeded) 62.8%, 69.2% and 61.6%, below the reader without them. Worse by more than 2 points in a language: word class cat; subject bel, isl. On a hand-written set of short sayings (24 languages, scored once, together with tables that are not landed) the subject mark rose 78.2% to 82.7% outside the two newly opened languages: small. Same bytes twice. Whole suite under the published and the local reader: the same four fail as on main
files changed since the last record: tables/word-sorts.json, tables/predicate-witness.json

## 2026-12-25: Seventeen published codecs have a new word-class tagger (release taggers-relearned-2026-12-25, beside priors-v1, which is unchanged): afr bel cat ces dan glv hye ind isl kir lav lit mlt nds ron swe tur. A NEW READING GENERATION for those 17 languages once an install fetches the release: readings kept in them must be read again. No file of this repository changes the reading; English and every other language read the same bytes. Cause: 28 shipped taggers were learned with a UniMorph word list the reader does not hold (ud-parser.js reads each of the list's five features as absent; grammar-ud.js names the gap). Each of the 17 was learned again by its own recipe (trainTagger, ten passes, the codec's seed with #tagger, the first cap whole trees, its own pruning) with no list; parser, labels and lemma list are the priors-v1 bytes; then the scrub of priors-v1. Measured once by a checker who did not build them, mark committed first, on held-out sentences nobody had scored (17 languages, 3,698 sentences, shipped beside relearned, sentences paired, 1,000 seeded draws): word class 89.5% to 91.6% (+2.07, 95% interval +1.89 to +2.27); attachment with relation 67.1% to 69.7% (+2.67, +2.34 to +3.00); the one a clause is said of 67.1% to 68.9%; the doing 78.9% to 80.7%; no language shown worse. Not confirmed by their own interval, released with the pool: glv kir lit (both measures), dan lav (attachment), mlt (word class). The scrub removed or renamed address features in six taggers after scoring (afr bel cat hye ind lav); read again on the same sentences, every sentence has the same counts. Left out: kaz (word class shown worse, 61.2% to 56.0%), ben bre ceb fao gsw guj krl mkd tgl (no unseen sentence left), gle (licence file unreadable). Only the tagger changes; the parser was taught on the old tagger's guesses. Each file's treebank, licence, seed and hashes: bank/RELEASED-CODECS.tsv. Whole suite, one file at a time, under the published priors, the published priors with the release in place, and the local priors: 553 tests, the same four fail as on main 83cc4a5
files changed since the last record: (none)

## 2026-12-25: The row labels (karaka-total.mjs), four changes, each measured in eval/roles (REGISTER.md, 2026-12-25): (1) a head is passive when ANY child carries a passive subtype, so the subject beside a reflexive passive word is done-to; (2) a question word's slot is asked of its table before the learned role table; (3) a role table is read from tables/roles-<stem>.json.gz before the priors: Spanish and Catalan now have one (held-out test, scored once, the reader's own rows: Spanish 33.7% to 65.7%, Catalan 38.6% to 64.3%); (4) the passive the parse does not mark: tables/passive-subject-<stem>.json.gz for 19 languages, a plain subject is done-to where the table reads its head as likelier passive and the share rides on the row as karakaVoice (held-out test, once: agreement with the trees' voice 5,401 to 5,477 of 7,742). English: on 24,838 dev rows of the reader's own parse no label and no other field differs from all four (its passive table holds 7 passive subjects in 7,570 and is all but silent). A NEW READING GENERATION for Spanish, Catalan and the languages whose passive table speaks (Swedish, Lithuanian, Latvian, Belarusian, Chinese, Indonesian among them). English pronoun-binding metrics were not re-measured: no English row changed on the rows compared.
files changed since the last record: reader/adapters/text/karaka-total.mjs

## 2026-12-25: word-sorts: a language with no entry of its own is weighed with one shared entry pooled from the 54 joined languages (29 languages read anew; the 54 and English read the same bytes). Held-out word class in the 29: 88.26 to 88.89, +0.63 [0.56, 0.69], read once 2026-12-25.
files changed since the last record: reader/adapters/text/word-sorts.js, tables/word-sorts.json

## 2026-12-26: reading.js: the function that asks the dictionary is exported, so the box that runs table makers asks by the same route. One word added, no other line. Nine sentences in five languages read before and after, dictionary on: the same bytes. The metrics were not measured again.
files changed since the last record: reader/reading.js

## 2026-12-25: reader/the-fold/pharos-gate.mjs: the reader no longer loads janus's link-gate (KHORA_JANUS_HOME is not looked at). The link data it works out for its own read (karaka edges, bindings, identity edges) goes on the log as the reader's own entry (panini.link_data) and janus folds it into its entries in a step of its own (janus native/organs/link-fold.mjs). So a read never carries the gap no_link_writer. No table and no parse changed. Measured 2026-12-25 on 53 sayings through an instance, twice, against the main before: 53 of 53 replies the same, and every observation's records and gaps the same bytes, 864 of 864 entries in place. The metrics were not run again.
files changed since the last record: reader/the-fold/pharos-gate.mjs

## 2026-12-26: reading.js: a question to the dictionary that met a dead line is asked again until it meets a live one, forty at most (it was three); a door that is down is still said to be down after three. What is asked, what comes back and every parse are the same; the metrics were not measured again.
files changed since the last record: reader/reading.js

## 2026-12-26: a text under 200 characters is read for names, relations and pronouns like any other; there was a floor nobody was told of. A caller's own floor and an empty text are typed gaps (too_short, empty_text), and so are the paragraphs under 20 characters left out of the relations (short_passages_not_related); a text of nothing but such lines is read. 786 single sentences from the dev files of 20 languages drawn by seed: names found 0 before, 288 of 505 after; of what the cast holds 76.5% are names in the trees, against 75.9% when the same sentences are read together as long texts (no difference shown). Texts of 200 characters and more read the same but for the new gap
files changed since the last record: reader/the-fold/read-process.mjs, reader/the-fold/read-core.mjs, reader/organs/source.js

## 2026-12-26: a word denied in its own letters is read as denied in Persian and Armenian (word-denial.js, tables/word-denial.json: counts from the fitting trees). Unread sentences: denied words right 27 to 31 of 46 (Persian-Seraji) and 77 to 96 of 99 (both languages' dev files), false denials 12 to 12 and 8 to 10; the other 81 languages read the same bytes; the metrics were not measured again
files changed since the last record: reader/adapters/text/word-denial.js, tables/word-denial.json, reader/adapters/text/grammar-ud.js

## 2026-12-26: a refused read says what broke the ask and a half-read answer is asked again; no row of an answered read changes
files changed since the last record: reader/reading.js

## 2026-12-26: the word-denial reading (79d7244) is backed out: it read Persian 'kept' and Armenian 'neutral' and 'suffered' as denied. Persian and Armenian rows are as before it; no other language reads differently; the metrics were not measured again
files changed since the last record: (none)

## 2026-12-26: whom.js: a pronoun with nobody before it is wholly on the unnamed one (unnamed 1), where it was NaN and the log refused the turn; rows with anyone in reach are unchanged
files changed since the last record: reader/adapters/text/whom.js

## 2026-12-27: One copy of a parser's weights in a process (f61ccf2): ud-parser.js openModelSync, pharos-reading.mjs, prior-source.mjs forgetPrior, read-quality.mjs. Read by a second agent. Compared with main 03819fb: parser rows from six doors (analyse, k-best, mixed, loadGrammar) on 60 seeded word strings for each of 84 codecs in the local priors home, cold and warm index cache, identical; the 171 reader outputs of the frozen fixtures (76 languages, --degraded, no dictionary) identical between the two checkouts. FROZEN.json not re-checked or re-recorded. Scores not re-measured.
files changed since the last record: reader/the-fold/prior-source.mjs, reader/the-fold/pharos-reading.mjs, reader/adapters/text/ud-parser.js

## 2026-12-27: The language mark of a read no longer depends on what was read before or on the clock (language-loop.mjs, pharos-gate.mjs): the gate carries no expectation from the log. Proved by reader/tests/language-mark.test.mjs, which failed before. The mark can differ from before only where an earlier read's expectation had been kept. Scores not re-measured; FROZEN.json not re-checked here.
files changed since the last record: reader/the-fold/pharos-gate.mjs, reader/the-fold/language-loop.mjs

## 2026-12-27: A tagger's margins are summed by its index, not by dense rows built from the model file (e9290da). Read by a second agent. Compared with main 486b7ab: tagWithMargins (with every class's sum), tagWithPredicate and tagSaid on 1500 seeded word strings for each of 84 codecs in the local priors home, no difference; the 171 reader outputs of the frozen fixtures (76 languages, --degraded) identical between the two checkouts. FROZEN.json not re-checked; scores not re-measured.
files changed since the last record: reader/adapters/text/ud-parser.js

## 2026-12-27: A word of the text is looked up only in what a table holds, never in what objects inherit (reader/kernel/entry-of.js): 'constructor' and '__proto__' crashed predicateWitness and put functions where counts, kinds and kārakas belong. Compared with main 7ed274a: the 171 reader outputs of the frozen fixtures (76 languages, --degraded) identical; tagSaid and analyse on 800 seeded word strings for each of 84 codecs, no difference where no such word stands. FROZEN.json not re-checked; scores not re-measured. Read by a second agent: the three makers signed again. That reader compared tagging and claims of one ordinary English passage through 83 codecs with 7ed274a, no difference. STILL LOOKED UP BY BARE WORD (not fixed here): reader/adapters/text/ud-tokenizer.js tokenizeSpaced (mwt[lp]; throws on 'constructor'), reader/organs/void-hunt.js (INTERROGATIVE_ADMITS[lem]: 'constructor' read as a question word), reader/adapters/text/greek-seam.js nominalClass (throws), reader/organs/grounding.js parseWordNumber (`in`: gives text for 'constructor'), reader/the-fold/language-grammar.js (prior.forms[w] counts it as covered); by reading only: name-gender.js, name-prior.js (table.words[w]), speech-frames.js, clause-spans.js, ear.js affixPeel stem, script-segment.js, read-core.mjs, hypergraph.js, heard-surfaces.js (forms[word]).
files changed since the last record: reader/adapters/text/karaka-total.mjs, reader/adapters/text/panini-roles.mjs, reader/kernel/entry-of.js, reader/adapters/text/whom.js, reader/adapters/text/voices.js, reader/adapters/text/recase.mjs, reader/adapters/text/heard-nominals.js, reader/adapters/text/ud-parser.js, reader/adapters/text/grammar-ud.js

## 2026-12-27: The rest of the lookups by a word of the text go through entry-of.js (or hasOwn), and a table filled by words keeps "__proto__": 20 files under reader/ and chain/saying-read.mjs. reader/tests/own-words-tables.test.mjs failed before (8 of 8), passes now. Whole test set, 781 tests with priors: the same three fail before and after, nothing new. By construction the answers for other words are unchanged; fixtures and scores not re-measured. None of the files the three signed makers run changed.
files changed since the last record: reader/the-fold/language-grammar.js, reader/the-fold/prior-source.mjs, reader/adapters/text/karaka-total.mjs, reader/adapters/text/dictionary-words.js, reader/adapters/text/name-prior.js, reader/adapters/text/greek-seam.js, reader/adapters/text/gender-from-corpus.js, reader/adapters/text/gender-of-words.js

## 2026-12-28: The folder of compiled copies is bounded (cache-bound.mjs: newest few of each kind, 1 GiB in all). ud-parser.js and language-loop.mjs only touch a copy they read and drop old ones after writing; what is read from a copy is unchanged. No score was measured.
files changed since the last record: reader/the-fold/language-loop.mjs, reader/adapters/text/ud-parser.js

## 2026-12-28: Compiled copies carry a sha256 and a copy whose bytes differ is not read (ud-parser.js, index tag ud-index-3; language-loop.mjs counts). A damaged index or counts file was read silently. An undamaged copy loads the same arrays; no score was measured.
files changed since the last record: reader/the-fold/language-loop.mjs, reader/adapters/text/ud-parser.js

## 2026-12-28: The hash of a compiled parser index now covers its header too (a second reader found a changed mask or layout offset in the header was still read). An undamaged copy loads the same arrays; no score was measured.
files changed since the last record: reader/adapters/text/ud-parser.js

## 2026-12-28: A subject is read by its role (ud-parser.js), word-sorts.js hands on which words may be what, and an asking pronoun is marked with whether it asks after a person (reading.js, grammar-packs.js: Animacy=Hum for who and whom, Nhum for what; a feature only, no word class or head changes). Compared with main 230b652 on the EWT English test set (2,077 sentences): word class 94.29 to 94.29, head and relation 81.45 to 81.46, questions 92.84 to 92.90, names precision 88.20 to 88.16, recall 86.46 to 86.46; 5 sentences changed (2 words fixed, 3 broken). 365 capitalised names not met in training, in four short questions, measured on main 6a6195b: subject read as a name 1180 to 1191 of 1460. Pronoun binding and other languages not re-measured.
files changed since the last record: reader/reading.js, reader/adapters/text/word-sorts.js, reader/adapters/text/grammar-packs.js, reader/adapters/text/ud-parser.js
## 2026-12-28: karakaRows: a question word takes its slot wherever it stands (not only as advmod; elsewhere only with no marker of its own); beside an indirect object no other word is read as a second recipient. Before and after on the trees' own rows, 51,557 UD dev sentences in 43 languages: 24 labels changed (21 question words, 2 English direct objects off sampradana, 1 conj). No role marks scored.
files changed since the last record: reader/adapters/text/karaka-total.mjs

## 2026-12-28: karakaRows: the plain object of a verb VerbNet files in 51.2 or 10.11 (leave, abandon, desert, depart, quit, vacate) is apadana when WordNet's first sense of the noun is a location, structure or landform ("left the kitchen"); the done-to reading is kept as contested. English only. A thing left behind, a place liked or cleaned, and a result frame stay karman. No role marks scored.
files changed since the last record: reader/adapters/text/karaka-total.mjs, tables/noun-places-eng.json.gz

## 2026-12-28: Word weights (the startle's evidence) are counted once per language and kept as a compiled copy (word-weights-1), answering the same numbers: 30 priors were counted again in every process. Same output on six texts, counted and read back.
files changed since the last record: (none)

## 2026-12-28: karakaRows: the place-left rule names no language in code: the noun-places table names the verb class table that goes with it. Same labels on the test's sentences.
files changed since the last record: reader/adapters/text/karaka-total.mjs, tables/noun-places-eng.json.gz

## 2026-12-28: giverCode: Tagalog, Croatian, Guarani, Yue and Wu are asked under the code Wiktionary files them by (tl, sh, gug, zh, zh). Under the standard's code the dictionary held none of 120 words of each one's own Declaration, so all but Guarani were refused; under these it holds 57, 64, 20, 45 and 38. Every other language's code is unchanged. The whole Declaration then reads in all five
files changed since the last record: reader/reading.js

## 2026-12-28: referents on by default: the reader hands out the referent ledger's place-addressed ids as identity, not surfaces.js's spelling slug. Measured additive (27 of 29 fields byte-identical; pronouns, cast, edges byte-identical) and GUM slice E unchanged (CANON right 116 wrong 19 precision 0.859 coverage 41.0%, identical before and after).
files changed since the last record: reader/the-fold/read-core.mjs

## 2026-12-28: An asking word with its own case word asks what the dictionary's headword of the two says (Spanish por qué: hetu, para qué: prayojana); only ud-whslots-spa holds such entries, so other languages cannot take the path. The talk's read (stage given) is declared. Measured: the Spanish frozen fixture (udhr-spa, degraded) gives the same bytes before and after; the measured metrics were not re-run.
files changed since the last record: reader/adapters/text/karaka-total.mjs

## 2026-12-29: read-core: the cast's referent is carried onto the EOT node it is about (stampCast). Reading UNCHANGED: with `referent` removed the whole read is byte-identical before and after on the same text (sha256 54e60514...), because nothing upstream reads the field — it is added to the record after toEot has built it. Measured on one text, both ways: nodes carrying a referent 0 -> 7, referents with more than one node 0 -> 2, cast and mention counts unchanged (4 referents, 7 mentions). The pronoun-binding metrics in this file cannot be moved by this change and were not re-measured.
files changed since the last record: reader/the-fold/read-core.mjs

## 2026-12-29: read-core: the referent put on an EOT node is the LEDGER'S place-addressed id, not the cast's spelling (stampLedger replaces stampCast). A peer session found on a live turn that the cast's ref:auto:<spelling> made two askers' Socrates one referent and Doctor Reyes two. Reading UNCHANGED: with `referent` removed the read is byte-identical to before both this and the first version (sha256 54e60514...). Same text, ledger instead of cast: nodes carrying a referent 7 -> 10, referents with more than one node 2 -> 3, no spelled id anywhere.
files changed since the last record: reader/the-fold/read-core.mjs

## 2026-12-29: ud-parser.js copulaAlone: an opening copula hung on a side word by no clause's relation (0 of 62 in EWT train, tables/short-sayings.json copSide) is read again with the root as its predicate and that word as its subject, whatever closes the sentence. Measured old against new on human-marked English, 8,845 sentences (EWT train, dev, test; CHILDES train, dev, test; PUD test): all that open with a helper, and a sample of the rest. 22 changed, 10 better, 2 worse, 10 level, +8 arcs; of the sampled rest none changed. Made questions on 24 names not used to find it: 170 to 287 of 288. The pronoun-binding metrics were not re-run. Left out: the same treatment where the copula is already on the root (13 better, 12 worse), so 'Is Maria my friend?' is still misread. TYPED GAP: only English has these counts.
files changed since the last record: tables/short-sayings.json, reader/adapters/text/ud-parser.js

## 2026-12-29: ud-parser: a passive asked has its verb for root (copulaAlone also takes the verb's helper; openSide counted from the trees, whatever closes the sentence)
files changed since the last record: tables/short-sayings.json, reader/adapters/text/ud-parser.js

## 2026-12-29: read-core: only a commit number in a comment (66999ad); nothing it runs changed
files changed since the last record: reader/the-fold/read-core.mjs

## 2026-12-29: a record says how often its order of verb and subject asks in its language (asking, asking-order.js; tables/asking-order.json); no row of the reading changed
files changed since the last record: reader/the-fold/read-core.mjs

## 2026-12-29: language codes looked up on the record (reading.js giverCode, tables/language-codes.json): Bosnian, Serbian, Central Bikol and Northern Kurdish are now asked under the code the dictionary holds most of them under. A small word the dictionary defines as an English denier is marked one in any language (negators.mjs definedDenials): bans heard as bans on 20 unseen languages' Declarations 31 to 38 of 60, no right heard as a ban of 140. ud-parser helperAlone: a helper that takes a bare verb and has none after it to the end of the sentence asks for one (Declaration, Article 26, 'shall further'); scoreboard select, eng fra spa swe rus, 1,500 sentences against the base: no sentence changed, nothing shown worse
files changed since the last record: reader/reading.js, reader/adapters/text/word-sorts.js, reader/adapters/text/negators.mjs, reader/adapters/text/ud-parser.js

## 2026-12-29: ud-parser subjectByRole hung: a third-person present verb the trees met, hung as a describing word (amod, compound) on the noun after it with no subject of its own, is read again with a word before it as its subject (Declaration, Articles 18 and 19, 'this right includes freedom'). Runs only for a codec whose trees were counted in tables/short-sayings.json (English). Scoreboard select, eng fra spa swe rus, 1,500 sentences, under both the installed and the local learned files: no sentence changed. Before the codec switch it made one Russian sentence of 300 worse
files changed since the last record: reader/adapters/text/ud-parser.js

## 2026-12-29: A finite verb's only noun or name is its subject where the trees have it so 99 times in 100 (tables/lone-argument.json): 'Klaus schläft.' had Klaus slept. Development trees of six languages, 1,900 sentences of 16 words or fewer: one label changed, none broken; at 95 in 100 four right and five wrong, not taken.
files changed since the last record: reader/adapters/text/ud-parser.js, reader/adapters/text/grammar-ud.js

## 2026-12-29: ud-parser subjectByRole under: of two verbs with no joining word, a third-person present verb the trees met, hung as a side clause on a root with a past form, is read again as the root, and where the parser leaves the subject on the past form, the subject goes to the said verb and the past form describes it (Declaration, Article 11, 'Everyone charged with a penal offence has the right'). English codec only, as the two rules beside it. Scoreboard select, eng fra spa swe rus, 1,500 sentences, both sets of learned files: no sentence changed
files changed since the last record: reader/adapters/text/ud-parser.js

## 2026-12-29: ud-parser subjectByRole describes: a naming root with no copula, and a verb after it hung on it as a plain describing clause (no joining word, no subject of its own) that has a past form or its own helper: the verb is read again as the root, kept when it then has a subject ('An international contest of cartoons opened in Tehran .'). English codec only. Found on the open English trees (select). Scoreboard select, eng fra spa swe rus, 1,500 sentences, both sets of learned files: 2 English sentences changed, both better, none worse; the gain is not shown (lower bound 0.0)
files changed since the last record: reader/adapters/text/ud-parser.js

## 2026-12-29: ud-parser inwordDenial with tables/inword-denial.json (scripts/build-inword-denial.mjs): a word of an open class the trees never met, carrying a piece of three to five letters that the codec's own fitting trees have almost only in denied words (20 times or more, 95% or more, five lemmas or more), is marked denied; a 'positive' guessed from its ending gives way. Built for tur (56 pieces), wol (2), and eng ron rus swe tha (none: they deny with a word of their own, or mark none); non-commercial trees (pol gle hin urd arb) are refused by the door and not built. Found on a draw across regions and eras (trees/README). Scoreboard select: Turkish denials carried 25 to 32 of 42 under the installed learned files, 26 to 33 under the local; the reader's own marks 26 to 33, one not the trees' as before; every other language of fifteen unchanged
files changed since the last record: reader/adapters/text/ud-parser.js, reader/adapters/text/grammar-ud.js

## 2026-12-29: inwordDenial, second kind: a denying start. tables/inword-denial.json (InwordDenial@2) also counts, per codec and class, the starts of one to three letters whose rest is a word met undenied in the same class ('ne|VERB'); an unmet word that is such a start plus a met, undenied word is denied. Each kind is kept for a codec only if on that codec's weighing trees it marked five unmet words or more, four in five rightly; the table says what it found. Kept: starts for ces, slk, lav, lit, hye (Armenian 'չ', found by the count); pieces for tur, wol, lav, lit. Not kept: ces and slk pieces, ron. Scoreboard select, installed files, seven languages: denial carried +6.8 points [4.4, 9.2]; ces 19 to 24 of 36, lit 47 to 52 of 69, lav 52 to 65 of 82, slk 11 to 14 of 28, hye 55 to 57 of 68; of 28 new marks 27 are the trees'; nothing shown worse
files changed since the last record: reader/adapters/text/ud-parser.js

## 2026-12-29: tables/inword-denial.json built for every installed codec whose treebank could be fetched and may be used: 68 languages counted, 16 refused for licence (non-commercial or unreadable). Persian proved itself and is kept (pieces 18 of 18, the start 'ن' on verbs 18 of 18 on its weighing trees). Scoreboard select, installed files, Persian: denials carried 36 to 45 of 48; all 9 new marks are the trees'. No other language's kept entries changed
files changed since the last record: (none)

## 2026-12-29: ud-parser longEnding with tables/long-endings.json (scripts/build-long-endings.mjs): a word the codec never met (no name) takes its features from its longest counted ending of four to six letters, where the codec's fitting trees have that ending, in its class, carrying the very same features nine times in ten (20 words or more, five lemmas or more). Kept per codec only if on its weighing trees, on unmet words, it is right four in five and oftener than the short endings counted the same way. Counted for 68 languages, kept for 19 (bel cat ces dan deu fin fra hrv hye isl lav lit nld pes ron rus spa swe tur); English not kept (a tie); 16 refused for licence. Scoreboard select, installed files: features wholly right +0.8 points [0.7, 0.9] over tur lav ces rus hye pes isl fin (Finnish +2.1, Turkish +2.0, Armenian +1.1; 267 sentences better, 7 worse) and +0.2 [0.2, 0.2] over the other eleven (111 better, 1 worse); nothing shown worse
files changed since the last record: reader/adapters/text/ud-parser.js, reader/adapters/text/grammar-ud.js

## 2026-12-29: grammar-ud: the in-word denial and long-endings tables are also read from tables/nc/ when that folder is here (tables counted from trees under CC BY-NC-SA, labelled and kept apart; none is in this repository). With none there, nothing reads differently
files changed since the last record: reader/adapters/text/grammar-ud.js

## 2026-12-29: tables/ud-pieces-lit.json.gz: a whole-pieces cutting table for Lithuanian, made by the existing builder (scripts/build-cut-pieces.mjs) from UD_Lithuanian-ALKSNIS train, for the installed cutter. Scoreboard select, installed files: words cut 97.5 to 99.1, class +1.6 [1.0, 2.3], hangs right +1.6 [0.6, 2.7]; nothing shown worse. The same builder was tried for Belarusian (mixed: features +1.2, the rest not shown), Russian and Old Romanian (attachment a little worse): those tables are not kept. Hebrew and Tamil did not build
files changed since the last record: (none)

## 2026-12-29: whole-pieces cutting tables for nine more languages, made by scripts/build-cut-pieces.mjs for the installed cutters: Breton, Cebuano, Manx, Indonesian, Kyrgyz, Pashto, K'iche', Turkish, Cantonese. The builder was run for all 57 codecs that had no table and whose trees may be used; a table is kept where, on the language's open sentences (select, installed files), words cut rose half a point or more and neither class, attachment nor features fell. Nine met that; 31 changed for the worse or by less (Finnish -1.8 cut, Armenian -2.3, Dutch -1.3, Swedish -1.5 among them) and are not kept; 17 changed nothing. Pooled over the nine: class +1.0 [0.8, 1.3], features +1.2 [0.9, 1.5], hangs right +1.2 [0.8, 1.6], cut +0.9 [0.7, 1.1]; nothing shown worse. The nine were chosen on the same sentences they are scored on, so the pooled gain is an upper reading
files changed since the last record: (none)

## 2026-12-29: reading.js: the second witness for which words deny is asked in the else of the branch that settles English, so no typed language code is compared for it (eval/scoreboard/rules.mjs counted one more comparison since 2026-12-29 morning). Nothing reads differently: Danish 'Ingen', English 'No', and the tests of denials as before
files changed since the last record: reader/reading.js

## 2026-12-29: one mode switch for the reader (reader/the-fold/mode.mjs, env PANINI_MODE: noncommercial, the default, or commercial; the owner, 2026-12-29). In commercial mode tables/nc/ is not read (long endings, in-word denial, cutting pieces) and a table whose header says noncommercial (tables/whom.json) is left out, a typed gap. tables/nc/ now holds long-endings for est eus heb hun ita lat pol tam ukr and the in-word denial counts of twelve languages (none kept), labelled non-commercial. Scoreboard select, installed files, nine languages, non-commercial mode: features wholly right +0.4 points [0.4, 0.5]; Estonian +2.3, Tamil +1.2, Hungarian +0.6; 148 sentences better, 3 worse. In the default mode with no such table for a language nothing reads differently
files changed since the last record: reader/adapters/text/whom.js, reader/adapters/text/grammar-ud.js

## 2026-12-29: scripts/build-cut-pieces.mjs now says to the door that its table is non-commercial when the trees are (it always wrote such tables to tables/nc/ and had been refused since the door was tightened). Run for the twelve non-commercial codecs; kept by the same rule as the released ones (cut up half a point or more, class, attachment and features not down, on open sentences, installed files): Hebrew (cut 84.7 to 90.5, class +11.0, hangs right +13.3, features +9.6) and Italian (cut +1.6, class +1.7, hangs +2.1, features +1.7), in tables/nc/, read in non-commercial mode only. Not kept: Estonian, Hungarian, Ukrainian, Polish (worse), Tamil (+0.4 cut, under the bar), five unchanged
files changed since the last record: (none)

## 2026-12-29: the fruit of the poison tree (the owner, 2026-12-29): every reading says what non-commercial things it rests on (noncommercial: [{ what, licence }]): a codec learned from non-commercial trees (looked up in bank/INVENTORY.tsv; a treebank not listed there is licenceUnread, said and not guessed), a table from tables/nc/, the table of whom a pointing word is on. The reader's entries on the log (panini.sentence_read, panini.saying_read) carry it, so pharos taint finds everything that rests on them. The mode is the instance's one (PHAROS_MODE; PANINI_MODE when the reader is used alone). No row of any reading changes
files changed since the last record: reader/reading.js, reader/adapters/text/grammar-ud.js

## 2026-12-29: grammar-ud: a codec's licence is looked up first in bank/SOURCES-treebanks.jsonl (every registered treebank, licence read from its own files), then in bank/INVENTORY.tsv, which lacked 16 of the installed codecs' treebanks. Arabic (UD_Arabic-PADT, CC BY-NC-SA 3.0) had gone unmarked. Of the installed codecs that load here: 14 are learned from non-commercial trees (arb bul est eus glg heb hin hun ita lat pol tam ukr urd) and mark their readings; 70 may be released; one is unread (cmn, learned from two treebanks joined). No row of any reading changes
files changed since the last record: reader/adapters/text/grammar-ud.js

## 2026-12-29: commercial mode uses only what is known to be allowed: a reading by a codec whose licence is unread (Chinese, learned from two treebanks joined) is marked non-commercial there ('licence: unread') and so is left out downstream; in non-commercial mode it is only said (licenceUnread). Claude's call, put to the owner and not yet answered. No row of any reading changes
files changed since the last record: reader/reading.js

## 2026-12-29: the licence lookup moved to reader/the-fold/mode.mjs (treebankLicence) so the log step can use it; nothing reads differently
files changed since the last record: reader/adapters/text/grammar-ud.js

## 2026-12-29: the licence lookup moved to reader/the-fold/mode.mjs (treebankLicence) so the log step can use it; nothing reads differently
files changed since the last record: reader/adapters/text/grammar-ud.js

## 2026-12-29: every reading lists the TERMS it is bound by, open or not (pharos lib/terms.mjs; the owner asked for a better word than tainted, for hash linking all the way, and for credit): its codec (licence, the hash of the trees it was learned from, the treebank's makers and address), each table used, the table of whom a pointing word is on. The reader's log entries carry 'terms'; 'noncommercial', the first form, stays on the reading as the part that is not open. No row of any reading changes
files changed since the last record: reader/reading.js, reader/adapters/text/grammar-ud.js

## 2026-12-29: CHANGES.md: two words restored in the note above
files changed since the last record: (none)

## 2026-12-30: What is said of one as a place, a source, a time or for whom takes the slot its marker or case names (karaka-total rule 6); a word known to be a form of another takes the marks its trees' words made the same way have (marksByLemma, at least five words, nine in ten); a question that opens with its helper has one it is said of, with a comparing word too. Compared old and new on the same words: English dev, 24,805 words, attachment, relations and classes identical, marks right 23,508 to 23,514; Finnish, German and Turkish, 400 to 500 sentences each, identical. eval/givers: no language lost a giver. The kāraka labels of nominal predicates change by design and have no gold here.
files changed since the last record: reader/adapters/text/karaka-total.mjs, reader/adapters/text/ud-parser.js, reader/adapters/text/grammar-ud.js

## 2026-12-30: A word the trees never met takes its base form from the dictionary (word-sorts baseOf): where the dictionary holds it as a form of one word only of the sort already given, followed to a word that is no form itself, that word is the lemma; until now the rule's guess stood ('folterten' of 'folteren', 'torturarono' of 'torturarere'). By the marked trees, on select, of the words whose lemma could change: eight languages (deu por hun pol ukr hin est lat; none changed in heb and arb), 436 words, right before 303, right now 387; Hindi alone gained nothing (8 of 9 both ways). Classes, attachment and relations identical in German, Hungarian, Polish and Portuguese; marks right 16,695 to 16,719 of 21,096. And a small word entered only as a form of another is defined where that one is (definedDenials): 'nessun' of 'nessuno', 'keine' of 'kein'; 540 such words in the dictionary; before, 'Nessun individuo ...' was read as if some individual may. No gold for the second.
files changed since the last record: reader/adapters/text/word-sorts.js, reader/adapters/text/negators.mjs, reader/organs/wikt-slim.js

## 2026-12-30: asking words the trees left unmarked are marked from the dictionary's definitions (asking-words.js), and a case word no table lists names the slot of its own definition (markers-by-gloss.json). Measured on the first 250 dev sentences of Russian SynTagRus and Turkish IMST, old against new: heads, labels, word classes and features unchanged (3693/3307/4524/3260 of 4851; 815/615/1166/564 of 1482)
files changed since the last record: reader/adapters/text/karaka-total.mjs, reader/adapters/text/grammar-ud.js, reader/adapters/text/asking-words.js, tables/asking-words.json, tables/markers-by-gloss.json

## 2026-12-30: a noun form the trees never met takes the marks that stay through all the forms of its word (ud-parser ownMarksOf: which marks those are is counted per codec from its lexicon), and a name part with a determiner of its own under a copula is read again as the predicate (copulaAlone nameDet; Spanish counted for this alone, because all its short-saying counts together made features worse, 8181 to 8146 of 8504). Measured on select, 300 sentences each, old against new: features right Spanish 8181 to 8183 of 8504, French 5430 to 5433 of 6335, Russian 3553 to 3582 of 5064, English 3225 and 3225 of 3524; classes, heads and labels unchanged in all four. Sixteen built Spanish questions ("¿Es Fido un animal?"): 8 to 16 right; the statements 16 and 16
files changed since the last record: tables/short-sayings.json, reader/adapters/text/ud-parser.js

## 2026-12-30: a particle the dictionary says asks whether (czy, est-ce que; 65 languages, sort "whether" in tables/asking-words.json) is one word, marked PartType=Int, and no part of what is asked: French "est-ce que" is read so where its trees read a copula, a dummy subject and a joining word, so heads and labels there differ from the trees by design. A name is not offered a near-spelling correction. The marks of a word whose lemma another giver mended are taken, where fewer than five words are made just so, from those made most like it: each word of the trees left out in turn, where the ending's lemma was wrong, marks wholly right before and after: verbs fra 1098 to 1207 of 1521, spa 1337 to 1471 of 1947, ita 878 to 1008 of 1154, deu 814 to 1142 of 1734, nld 1475 to 1731 of 2530, por 453 to 541 of 948, rus 361 to 493 of 1494, pol 655 to 673 of 976, ukr 776 to 859 of 1671, fin 2458 to 3402 of 4576, tur 1417 to 1518 of 3119, eng 434 to 445 of 833; nouns and adjectives rise or stay but Spanish nouns (203 to 202 of 724)
files changed since the last record: reader/reading.js, reader/organs/second-reading.js, reader/adapters/text/ud-parser.js, reader/adapters/text/asking-words.js, tables/asking-words.json

## 2026-12-30: In trees whose own text spaces its marks, a word met now and then with the period on it, and more often without, is that text's slip and no word (ud-tokenizer slipsOf: 18 in the Turkish pieces, 1 in the Vietnamese, none elsewhere): 'etti.' at a sentence's end is 'etti' and a period, where the verb was lost to the mark. Turkish IMST dev, all 900 sentences read, old against new, on the sentences cut as the trees cut them: 674 to 677 sentences; of 7,003 words, classes right 3,466 to 3,477, heads 2,391 to 2,402, heads and labels 1,730 to 1,737. And the part-of-speech prior is asked about a word when it is met, not read through twice for each text (hypergraph.js dominated): speed only; six Articles of the Declaration in English, Spanish, Russian and Turkish read whole, the same bytes old and new.
files changed since the last record: reader/organs/hypergraph.js

## 2026-12-30: two changes of the same day put together (a noun's own marks and a name part with its own determiner; whether-particles and marks of a mended lemma), measured as one on select, 300 sentences each, main against main with this: features right Spanish 8185 to 8187 of 8504, French 5430 to 5433, Russian 3553 to 3582, English unchanged; no other count moved in any of the four
files changed since the last record: reader/adapters/text/ud-parser.js

## 2026-12-30: kernel/eot-rich.js gains measureHalfPairs (a word against a kind) and linearize takes it from the pair table: how a sentence is put in order when it is WRITTEN. No reading path calls either. Writing, dev sentences put exactly as the trees have them: Spanish 220 to 243 of 735, English 705 to 742 of 1369 with the word pairs; the half pairs' counts swapped about, 210 and 666
files changed since the last record: reader/kernel/eot-rich.js

## 2026-12-30: Places in the code that named a language or a mark are gone, not renamed: whether a sentence that opens with its helper names its subject is asked under whichever mark closes it, as the trees counted it (ud-parser subjectByRole); a slip is a word with any mark on it that the table shows never joined, not only a period (ud-tokenizer slipsOf: Turkish pieces 33 to 64, 'ayrıldı?', 'ediyor:'; Italian 0 to 1); an asking pronoun is marked by its own language's pack where that says how (reading.js). The dictionary's check looks for the commonest words it does hold (holdsCommonest), and a pass over the dictionary may be asked for by its bytes (wikt-slim rows). Measured on open dev sentences read from raw text, old against new: 2,000 of English EWT and all 1,000 asked of Turkish IMST, every word, class, head and label the same (0 sentences differ)
files changed since the last record: reader/reading.js, reader/adapters/text/ud-parser.js, reader/organs/wikt-slim.js

## 2026-12-30: Main and the writing branch put together: both sides' changes stand, none new.
files changed since the last record: reader/adapters/text/ud-parser.js

## 2026-12-30: A word read in a class the dictionary does not give it, while in another class it surely asks (Spanish 'cómo' read as a pronoun for just anybody), is marked as asking. Measured on the open dev sentences with an asking mark, up to 120 for each of thirteen languages, old against new: one word changed of 6,503, Spanish 'Cómo', from Ind to Int
files changed since the last record: reader/adapters/text/asking-words.js

## 2026-12-30: A sentence-opening word read as a thing, that the dictionary holds as a doing too, with a pronoun straight after it, is weighed as a doing (Help mij, Hjälp mig). It hardly fires on the open trees (counts in word-sorts.js); each sentence of a saying is read in its own language.
files changed since the last record: reader/adapters/text/word-sorts.js

## 2026-12-30: An ending the trees cut off words of a class (contractions prior) comes off a word never met whole, when its stem is a word met of that class (Italian aiutami, Polish zaczęłam). Open dev sentences through the one door with the dictionary, 400 a language, old against new, words lined up: Polish words met 4,141 to 4,153 of 4,167, classes 4,102 to 4,114, heads 3,858 to 3,885, labels 3,404 to 3,423; Italian heads 7,342 to 7,346, labels 6,762 to 6,765, the rest the same; Turkish words 2,263 to 2,278 of 2,454, classes 1,869 to 1,871, heads and labels the same. And an Italian finite verb with a pronoun written onto it is a command (45 of 49 in the training trees; 178 of 9,625 others).
files changed since the last record: tables/nc/fused-mood.json, reader/adapters/text/ud-parser.js, reader/adapters/text/grammar-ud.js

## 2026-12-30: The bound endings counted from non-commercial trees are read in non-commercial mode only; nothing else changed.
files changed since the last record: reader/adapters/text/grammar-ud.js

## 2026-12-31: Main and the writing branch put together again: both sides' changes stand, none new; the scores were not measured again on the two together. The Spanish entry of tables/short-sayings.json holds nameDet alone on purpose (the full set lowered the select scores, above): its maker run again would write the rest
files changed since the last record: reader/kernel/eot-rich.js, tables/short-sayings.json, reader/adapters/text/ud-parser.js

## 2026-12-31: The reader of the dictionary's pack can also give a word's whole entry and the pack's labels; nothing the reading asks changed. With it the pack read by reader 4 (through 2026-12-30, 561 MB) against the pack before it (through 2026-12-29, 216 MB), each with its own layer at the hyperlexicon's door: dev sentences, up to 200 a language, afr ces cym dan deu fin fra gle ind spa swe, 2,194 in all: class 38,000 of 41,561, heads 32,615, labels 30,236, the same both ways and sentence by sentence; feature sets 34,063 both ways, one gained and one lost.
files changed since the last record: reader/organs/wikt-slim.js

## 2027-01-01: An asking pronoun in any language is marked with what it asks after, as the dictionary defines it (negators.mjs definedAsks; English keeps its pack), and a word its trees call asking or relative (PronType=Int,Rel) is marked as asking where it opens the sentence and stands by its head. Open dev sentences of ten languages (deu spa nld dan fra rus swe ces por tur, up to 90 with an asking word and 60 without, 884 in all, 14,912 words), old against new, word by word: word classes, heads, relations, lemmas and roles all the same; 61 words newly marked Nhum, 20 Hum, 15 asking. By one reader's eye 3 of the 20 Hum are wrong (Danish 'der', tagged as asking by the parser) and 4 or 5 of the 15 do not ask (an exclamation, a relative with nothing before it). Portuguese 'que' is tagged relative only and stays unmarked. And the gate writes the same link data once (pharos-gate.mjs): 7,014 entries of one log were 1,783 different.
files changed since the last record: reader/reading.js, reader/adapters/text/grammar-packs.js, reader/the-fold/pharos-gate.mjs, reader/adapters/text/negators.mjs

## 2027-01-01: A name that opens a sentence is read as a name by how it stands and what the dictionary allows (word-sorts.js namedFirst); in a sentence that opens with its doing a tie is taken out of a name and a past doing's name after it did it (mendRows, through grammar-ud.js). 250 dev sentences each of spa por nld swe deu fra eng drawn by seed 20270101 (1,750; 24,377 words in sentences cut alike), old against new, before the last bound on mendRows (which only takes cases away): 7 sentences changed; word class right 23,455 (was 23,452), head right 20,847 (was 20,841); four opening names mended (Campos, Alencar, Koerts, Boogerd), one Swedish thing made a name (Kibbutzgrundarna), a headline in capitals made a name. Order talks (160, seen): 98 and 40 right against 82 and 39, wrong 1 against 2.
files changed since the last record: reader/adapters/text/word-sorts.js, reader/adapters/text/grammar-ud.js

## 2027-01-01: Only the writing half of eot-rich.js changed (the order learned from trees and the order words are put in). Rows put into EOT by main's file and by this one: the same in 16,245 of 16,245 open development sentences, 58 languages.
files changed since the last record: reader/kernel/eot-rich.js

## 2027-01-01: One copy of each table and one parse: the word-form list and the language word counts are held as word tables (kernel/word-table.mjs), and the clause tree is made from the read's own rows instead of an older second parser. 49 texts in 7 languages read the same before and after but for the clause tree (0 of 101 polarities changed); clause tree on EWT dev, 2001 sentences: 2209 of 3040 clauses right with parent and relation, was 1937; denied clauses 202 of 234, was 192.
files changed since the last record: reader/the-fold/pharos-reading.mjs, reader/the-fold/read-core.mjs, reader/the-fold/language-loop.mjs, reader/adapters/text/ud-parser.js

## 2027-01-01: helpedReading (ud-parser.js): a verb takes a form its helper takes, and a copula on it is a helper. Asked passives 6 of 18 -> 17 of 18 on experiments/asked-passive/fresh.json; rows changed on four English tree sets: verbs right 1 -> 54 of 67, helpers 5 -> 32 of 50 (experiments/asked-passive/RESULT.md)
files changed since the last record: reader/adapters/text/ud-parser.js

## 2027-01-01: helpedReading, last form (see the entry above)
files changed since the last record: reader/adapters/text/ud-parser.js

## 2027-01-01: karaka-total.mjs: the verb's kindless count and the thing's kind are weighed as two witnesses (sold in August is a time). Human role marks, English dev: 2,140 -> 2,143 of 2,918, times 308 -> 312 of 445 (experiments/verb-and-thing/RESULT.md)
files changed since the last record: reader/adapters/text/karaka-total.mjs

## 2027-01-01: asking-words.js: an asking word that is the subject or object asks for who or what stands there (What was installed?), not for its adverb's slot (how much). Human role marks, English dev, reader's own rows: 2,143 -> 2,159 of 2,918; Spanish 4,392 of 6,671 and Catalan 3,597 of 5,292 unchanged. Lost: the how-much sense of "What does it matter?"
files changed since the last record: reader/adapters/text/asking-words.js

## 2027-01-01: questions and times in any language: counted floors for more languages (English alone is asked unless a reader names others), time and place nouns from the dictionary, a marker's own definition where a language has no role table, and asking words that join nothing; English roles unchanged 2,159 of 2,918, Spanish 4,392 to 4,550 of 6,671 (experiments/times-any-language)
files changed since the last record: reader/adapters/text/karaka-total.mjs, reader/reading.js, reader/the-fold/passage-language.js, tables/language-vouch.json, reader/adapters/text/asking-words.js, tables/asking-words.json

## 2027-01-01: A saying the tagger left with no doing opens with one, where the trees met its first word as a doing and the dictionary holds it as one ('Zong Rosa na Stefan?', 'Väntade Greta efter Tobias?'); a word read as a doing straight before the finite doing, that the dictionary holds as a name, is the name ('Rosa sjöng'). 250 dev sentences each of spa por nld swe deu fra eng dan by seed 20270105 (2,000; 27,848 words in sentences cut alike), main 15cee95 against the first draft: class 26,869 right against 26,870, heads 23,687 against 23,691, lemmas 27,225 against 27,231; ten sentences changed, of them eight by a lemma rule (six wrong) now left out and one by the first-word rule ('Viel Ärger ...') now bounded by the dictionary; as landed neither rule fires on the 2,000.
files changed since the last record: reader/adapters/text/word-sorts.js

## 2027-01-01: A word read as standing alone (ADV) that the trees also met as a tie (ADP), with a name straight after it, is the tie ('Lena a cuisiné avant Vera.': Vera was read as what was cooked, and a wrong answer came of it). 250 dev sentences each of spa por nld swe deu fra eng dan by seed 20270106 (2,000; 28,190 words in sentences cut alike), main 482502f against this: one sentence changed (German 'wie' before a name, a joining word by the trees, ADV before and ADP now, wrong both ways); class right 27,135 both ways, heads 23,957 against 23,956.
files changed since the last record: reader/adapters/text/word-sorts.js

## 2027-01-01: What a naming word is to the one before it across a colon is counted from the trees (short-sayings colon, English only: 132 of 141 appos, 0 flat). EWT dev (not counted from): of 81 sentences with a colon 1 row changed, wrong before and after. 'Item: ladder; Price: 40.': the 40 is no longer part of a name. Gap: which word the value hangs on.
files changed since the last record: tables/short-sayings.json, reader/adapters/text/ud-parser.js

## 2027-01-01: closed-forms-en made again from the dictionary of 2026-12-31 (1289 forms, 7 more, none gone; serves the two packs before it too): the same reading, and a new word is no longer looked up again.
files changed since the last record: (none)

## 2027-01-01: who says it when the saying hangs on another doing; a clause joined on after a mark may be anybody's
files changed since the last record: reader/adapters/text/speech-frames.js

## 2027-01-02: a reading's link data is written where the setting names the log: it had been lost since 0aaa983 (no score moved; the same rows)
files changed since the last record: reader/the-fold/pharos-gate.mjs

## 2027-01-02: asking-words: a word of place, time or reason read as a joining word that hangs as an adverb asks (Dutch wanneer: 3 of 3 questions, 1 before; 21 other sentences in 14 languages as before); asking-words.json rebuilt on the pack of 2027-01-01, a word whose meanings are evenly split takes the slot of its first: 190 words gain a slot, none loses one
files changed since the last record: reader/adapters/text/asking-words.js, tables/asking-words.json

## 2027-01-02: Numbers and names, 2027-01-01. (1) A number may keep its dot ('7. Mai 1833') inside a closing bracket, or by the language's habit learned from plain text. (2) A number stays whole across its space ('10 000') where the language's fitting trees write it so at least 5 times and 9 to 1 (tables/number-parts.json: French, Finnish, Latvian): unseen French and Finnish 0 to 55 of 65 read as numbers, words right 751 to 814 of 1,389, 4,177 other sentences unchanged; Latvian dev 0 to 15 of 15. (3) A row says when the verb-class table it needed was not handed in (karakaGap). (4) A name keeps its own dictionary form ('Mina' was given 'myna'): 480 dev sentences of four languages unchanged. Frozen set, (1) to (3) against main at 15cee95, run here degraded: 177 outputs, 170 the same; the other 7 differ only in that gap note and in the credit for the new table. Not run again on the frozen set after the rebases on ae9dc91, 43730fd and d8e6d5d or with (4).
files changed since the last record: reader/adapters/text/karaka-total.mjs, reader/reading.js, reader/adapters/text/word-sorts.js, reader/adapters/text/spans.js, reader/adapters/text/ud-tokenize.js, tables/number-parts.json, reader/the-fold/read-core.mjs, reader/adapters/text/grammar-ud.js

## 2027-01-02: no longer, hardly, scarcely deny by their definition; not only, no doubt, no sooner do not (reading/defined-adverbs: fresh set 20 of 20 and 0 of 20)
files changed since the last record: reader/adapters/text/negators.mjs

## 2027-01-02: hardly and not only in every language, from its dictionary and what English says of the word there (reading/defined-adverbs: eight languages 15 to 26 of 32 found, 8 to 1 of 32 false)
files changed since the last record: reader/reading.js, reader/adapters/text/negators.mjs

## 2027-01-02: a form of a name is that name, not the noun it shares small letters with (dev sentences of six languages: names read as names 2322 to 2347 of 2622, all words 21118 to 21143 of 22236, Czech unchanged)
files changed since the last record: reader/adapters/text/word-sorts.js

## 2027-01-02: What follows a tying word, 2027-01-01. The tagger may be trained with, and a codec may carry, what follows 'to' after each word before it, counted from plain text (scripts/build-follows.mjs). With the codecs now held nothing changes: 2,001 English dev sentences, 17,166 sorts and 14,948 links right of 18,056, before and after. With an English tagger trained so (not in this repository; trees CC BY-NC-SA in part, as the one now held): 17,157 and 14,967; written sentences 30 of 45 things and 45 of 45 doings, against 22 and 43.
files changed since the last record: reader/adapters/text/ud-parser.js

## 2027-01-02: A word trees and dictionary both know only as a name is one (Eva); a bent form keeps to the name its base word is (Lumin)
files changed since the last record: reader/adapters/text/word-sorts.js

## 2027-01-02: A word the first reading classed a name is offered no other word by the second reading ('Otto painted the fence.' was taken for 'attar painted the fence', the dictionary listing 'otto' as a spelling of attar, and the question was answered 'attar'). 250 dev sentences each of spa por nld swe deu fra eng dan by seed 20270107 (2,000), main b1a9b2d: the second reading changed 122 words in 116 sentences, four of them classed names, which this takes away: 'Keene' to 'keen' (wrong), 'Methodists' and 'Motorsports' to their singular (names by the trees), 'Calzones' to 'calzone' (a thing by the trees: lost). The first reading itself is untouched.
files changed since the last record: reader/reading.js, reader/organs/second-reading.js

## 2027-01-02: A word read as one of the small words, that trees and dictionary know only as something else, is that (helium, read as a pronoun)
files changed since the last record: reader/adapters/text/word-sorts.js

## 2027-01-02: After an asking word, the helper 'do' has its subject between it and its verb (tables/short-sayings.json, asked). Two fresh draws of 300 questions with the published English reader: 91 to 265 (the mark of 270 missed), then 93 to 293. EWT dev: no reading changes; asking sentences of UD English CHILDES train: 48 of 3,651 change, 42 better, 4 worse. Other languages have no such count and read as before.
files changed since the last record: tables/short-sayings.json, reader/adapters/text/ud-parser.js

## 2027-01-02: Lookups by a word in the asked table ask for its own key only
files changed since the last record: reader/adapters/text/ud-parser.js

## 2027-01-02: Every word of a saying is weighed by where it stands (organs/word-fit.mjs) and the second reading keeps the reader's settings; first readings unchanged. experiments/meant/README.md
files changed since the last record: reader/reading.js, reader/the-fold/passage-language.js, reader/organs/second-reading.js

## 2027-01-02: What was meant goes on: a word is weighed by which letter was typed, by how a sentence opens under its last mark, and by a definition that is one word; the rows are of what a saying was taken for
files changed since the last record: reader/reading.js, reader/organs/second-reading.js

## 2027-01-02: What was meant goes on to what looks things up: a word that takes no ending is handed on as the word it is listed under; the rows are of the question inside 'tell me ...'
files changed since the last record: reader/reading.js

## 2027-01-02: A question put to the one spoken to is told by its helper standing before 'you', not by its mark
files changed since the last record: (none)

## 2027-01-02: A base form the dictionary does not list a word under is weighed as a guess ('te', the)
files changed since the last record: (none)

## 2027-01-02: A word never met keeps everything it was weighed as, however little believed (sho): no reading changes, only what is kept beside it
files changed since the last record: reader/organs/second-reading.js

## 2027-01-02: The guard knows the field asked of short-sayings.json: a list of words, each of the trees, none twice; the table's own account names it. No reading changes.
files changed since the last record: tables/short-sayings.json

## 2027-01-02: one dictionary name for several held languages (sh: Serbian, Croatian) is turned into the held one (no score moved; the same rows)
files changed since the last record: (none)

## 2027-01-02: A first word the trees never met, read as how the thing was done with nobody doing it, is the one who did it where the language's trees say so (tables/first-word.json)
files changed since the last record: reader/adapters/text/word-sorts.js, reader/adapters/text/grammar-ud.js

## 2027-01-02: a text in the other alphabet of its language is weighed and read in the letters the grammar knows; a word the dictionary does not list is told by the treebank (no score moved unless listed here)
files changed since the last record: reader/reading.js
