# Register: what was tried, what stands, where the dead ends are

**Read this before building or testing anything.** Add an entry for every attempt, including failures. Supersede with a new line; do not erase. Paths are relative to the workspace folder. Numbers are **exploratory** unless a `RESULT-*.md` says otherwise. First filled 2026-12-02.

## 0. Resume here
State of 2026-12-02, kept as the record. Not the way to Elinor. Hub: scores-patch-points/elinor (private). Reader: readDocument, reader/reading.js, scores-patch-points/Panini. Map: scores-patch-points/scores-patch-points.
| thing | state at 2026-12-02 | how to pick it up |
|---|---|---|
| Spanish retrains with Apertium words | FINISHED: no meaningful gain (D27). Installed parser unchanged | |
| Apertium analysers for all 220 languages | running: 34 tried, 29 built, 5 failed, 30 rule files built | `apertium/build/status.json`, `.done` marks the end; rerun `apertium/build_all.py` |
| Word lists from `.dix` | 81 files so far | `apertium/wordlists/`; builder `apertium/expand_dix.py` |
| Zenodotus PR 40 (trainer keeps relation subtypes) | open, not merged; sent to the "Work assessment and gaps" session | that session decides what lands on main for parsing |
| Installed Spanish parser | retrained with subtypes, installed in the local priors; old one in `priors-data/backup-spa-2026-12-02` | the GitHub priors release `priors-v1` still holds the OLD one |
| Three-stage chain (khora → janus → penelope through the log) | `Panini/chain/chain.mjs` (committed locally); stand-ins `observe.mjs`, `clauses.mjs`, `penelope/` in `beliefs-build` outside git | khora now holds the exact text (NUL·Ground) and the correction lands; move the stand-ins into their repos |
| Commons rule `domains` in the shared Panini log | Rule `be7221f2` adding `panini` in Structure is **in force** (2026-12-02; `opencode` and `panini` assented), so the pronoun proposals are admitted again. | `panini-pharos/commons/commons-cli.mjs <writer> status` |
| Reader move into Panini | plan only (`MOVE-PLAN.md`); sent to "Work assessment and gaps" | waiting |
| Panini commits | pushed through `23973d2` (2026-12-02). Commit as `Claude <noreply@anthropic.com>`, author and committer: the machine's git default is a personal address | each push needs the owner's yes after the privacy check, which must read commit authors too |

**Translation score, 2026-12-02 (exploratory, character overlap with Jowett; chance = turns shuffled):** Meno frozen baseline 21.2 (chance 9.3, 562 turns). Sophist, 24 Nov run 12.6 (chance 7.8, 1146 turns); a second human (Fowler) on the Sophist 43.2 (chance 11.1). No second human Meno on disk. Seen in samples: an opening `οὐκ` ("No") dropped, `ἢ` ("or") written "than".

**Translator fixes, 2026-12-02.** (a) A negator was said only under a verb, so "not taught" and "not me" lost it; now said under any predicate and in "or not". (b) khora's gloss reader threw away a gloss that WAS "or"/"and", so `ἤ` came out "than" and `καί` "even"; fixed in the local khora clone only (the same line is on khora main), with "than" chosen after a comparative. Whole Meno: 250 of 566 turns changed; "not" 207→328 (Greek οὐ/μή forms 293), "or" 0→85, "and" 92→507, "even" 437→31. Limit: a comparative the parser does not mark still gives "or".

**Owner's direction:** accuracy over matching any published translation; manner of Joe Sachs, meaning compounds built from a word's parts ("being-at-work-staying-itself"). Probe: splitting Meno verbs into preposition + headword verb finds 47 of 508 and makes false splits (`ἀπορέω` read as ἀπό + ῥέω). Needs a real word-formation source; do not split by spelling. **Got it 2026-12-02:** kaikki.org Ancient Greek extract (409 MB, `workspace/wiktionary-grc-full/`, sha256 35266c9e…, CC BY-SA 4.0); `fold-translate/build-word-parts.py` → `learned/greek-word-parts.json` (10,386 words with recorded parts). Composes ἀπορία "not-passage", ἀληθής "un-concealment", ἐντελέχεια "in-accomplishment-have". Covers a small share of the Meno's words; adverb particles (γάρ "at-least-so") must be left out. Wired 2026-12-02 as `--style calque` (`fold-translate/lib/parts.mjs`; output `MENO-CALQUE-2026-12-02.md`); plain style output unchanged (0 lines differ). **Endings added 2026-12-02** (`fold-translate/learn-greek-endings.py` → `learned/greek-endings.json`): which English ending a Greek ending takes, measured on one-stem words, apart by stem class; 9 of 322 qualify (e.g. -ια on adjective → -ness, 11 of 162; -σις on verb → -ing, 61 of 302). Dead ends: counting prefixed words let prefixes leak into endings ("-less"); ranking by z-score picked rare junk ("-fish"). Exploratory; 1.96 and a 10-word minimum typed. A part's first dictionary meaning is often the wrong one in context (ἐπίσταμαι "on-stand").

## 1. What stands
| slot | what | measured |
|---|---|---|
| words | Apertium dictionaries (own expander) | Spanish PUD running words known: UniMorph 51.2%, Apertium 99.1% |
| words | Apertium analyser + rules + tagger, run from a local folder (`apertium/env.sh`; nothing installed system-wide) | all words of the test sentence right |
| words | our tagger + Apertium reading, combination counted on first 500 PUD sentences | UPOS 92.66 → 95.89 on the other 500 |
| links | trainer keeps relation subtypes + UD_Spanish-AnCora r2.19 | PUD UAS 87.00 → 88.17, LAS base 78.13 → 79.51, ser-passives 0/94 → 84/94 |
| links | learned Greek parser vs ending rules (PREREG-ENDINGS) | parser .804, endings .554, majority .412 |
| across sentences | the reader's own presence rung (he/she class) | laid out in the layered read as proposals |
| layered read | `reading/layers.mjs`, `CANON.md` | tests pass |
| log governance | `commons.mjs` in pharos branch `work-log` (5b1af6d, local) | 121 tests pass; first real violation caught |

| words | codec mix, no declared language (`reading/codec-mix.mjs`): spa eng por cat ita deu on an unannounced spa/eng/por stream, 5,742 words (exploratory) | word alone 75.3%; power-law history 86.6%; sticky with counted switch rate 94.0% (first word after a switch 76.0 vs 82.0 alone); whole sentence, looking ahead 99.4% |

| words | startle "not this language anymore" (`readNotAnymore`): spa/eng held, Finnish (not held) dropped in; 4,153 words (exploratory) | 28 of 28 Finnish stretches noticed, median 0 words late; 83.3% of Finnish words flagged unexplained; false flags spa 0.1%, eng 0.5% |
| words | activation channel in the log (`codec-activation.mjs`, new kind `activation`) | after an English read "no" reads English 73%, after Spanish 98% Spanish; nothing held 82% Spanish |

| kind of material | line-level startle (`readShift`): novel / legal / table held, program code not held; 1,620 lines, 80 unannounced stretches (exploratory) | stretches noticed: novel 16/18, legal 20/21 (typically on the first line), table 21/21 (1 line late), unheld code 17/20; lines named right: novel 87.5%, legal 73.5%, table 53.4% (45.9% called unexplained); code lines flagged unexplained only 18.7% |

| all levels | the layered read places every parsed word in the hypercube (`reading/cube-parse.mjs`, `cube-show.mjs`): frozen Panini-first observables, per word | counts equal the frozen run over 38 treebanks, 54 cells, 0 differing; one English sentence witnesses 21 of 54 cells |

| all levels | pieces placed at 27 positions x 6 working levels (`reading/pieces.json`, `pieces-show.mjs`): 12 working, 20 partial, 130 empty. Checked (`pieces-check.mjs`): 12 of 14 breaking cases held | **the placement is only partly confirmed**: see D24 |

## 2. Dead ends and traps (do not repeat without new evidence)
| id | tried | outcome | why, and what would justify retrying |
|---|---|---|---|
| D1 | Cube counts add to plain UD relations in predicting translations (scorecard run 2) | gold: +0.001/+0.002 R²; from raw text the cube hurts | cube labels are derived from the UD tree. Retry only with information UD lacks |
| D2 | A raw-text predictor sees Ground/Figure/Pattern above the word | words 33/33; phrases, clauses, Pattern no | a different carrier than first-character surprise |
| D3 | Counting the number of levels of break (three instruments) | first two failed their own checks; third reads only 7/23 systems | label sets too small; needs richer breaks |
| D4 | Ending-only Paninian reader (hand rules) | loses to the parser; does not recover its errors | a rule set using order, agreement, valency |
| D5 | Retraining Spanish on newer data with the old trainer | 0/94 passives: the trainer cut names at the colon | fixed in PR 40. Check `labels` for `:` after any training |
| D6 | 8 held parsers have no subtypes (grc combined, ita-isdt, rus-gsd, kor-kaist, tur-penn, tha, sah, wuu) | they cannot say a passive | retrain with the fixed trainer |
| D7 | Feeding Apertium word classes to a parser not trained on them | word classes up, links flat (UAS 88.67 → 87.82, LAS 80.03 → 80.20) | retrain the parser on combined readings |
| D8 | Building a second pronoun resolver (learned cues) | removed: the reader already has one | search `native/adapters/text` first. Its figures (es 52.9, en 54.5, gold) are a record only |
| D9 | Chain: a correction ("Dana did not sign the lease") | **fixed 2026-12-02 (exploratory).** Cause: the do-support helper stayed in the claim's identity. `reading/support-aux.mjs` measures, per language, which helper only carries tense (negated-only and question-only uses each outnumber plain ones, Wilson 95%, 1.96 typed): English `do` alone qualifies of 95 languages measured. Chain rerun: waiting → held → contested. Rule was chosen after seeing the counts; a looser first rule also caught negative modals (Estonian `tohtima`), which would have equated "may not" with "did not" | `clauses.mjs` lives outside this repo; the table belongs with the codecs when the reader moves; "has not signed" still does not match "signed" (left distinct on purpose) |
| D10 | Meno baseline (`fold-translate/MENO-MECHANICAL-7.md`) | cannot be regenerated: code changed in place, no version control | put `fold-translate` under git; write flags into outputs |
| D11 | Asking another agent by `opencode run` without auto-approval | no output, timed out | paste into the app instead |
| D12 | Rewriting priors JSON with a re-serialiser | reformatted whole files | edit only the lines that change |
| D13 | Apertium's macOS install script | needs the administrator password | use the extracted bundle through `apertium/env.sh` |
| D14 | Apertium disambiguation rules as a linker | rules that link words found in Ancient Greek only; function tags in 20 | untested for coverage or accuracy |

| D15 | Expecting analysers to hand over a full morpheme cut | Apertium output is dictionary form + tags, no boundary; its dictionaries file a stem and an ending (perr|os, cant|aríamos), the ending still holding several morphemes | a segmenting analyser, or splitting endings against paradigms |

| D16 | French in the codec mix | the only French train file on disk (FTB) has no words | needs a French treebank with text |
| D17 | `codec-fold.mjs` (surprise over codecs, on main) | built but the canonical read still uses the language gate | wiring it into the read is the open step |

| D18 | Startle as "dropping history changes the language heard" (two forms) | looser form releases on every disagreement (2,411 startles, equals word-alone 75.3%); stricter form 93.5% vs sticky 94.0%, 22 startles for 150 true switches | no gain for switching between held languages; the useful startle was leaving the followed language |
| D19 | The log orders unchained entries by cause, not clock | the activation recall took the wrong deposit | sort by the entry's own time |

| D20 | Table kind learned from 146 lines of one file | half of another table's lines read as unexplained | needs many tables, or a kind learned from column structure rather than the words in cells |
| D21 | The reader's register chooser (`codec-register.mjs`, genre priors for academic, encyclopedic, government-legal, literature) | exists and was NOT used in the shift run | compare the shift startle with it before building more |

| D22 | Grain per cell in the grid | withdrawn: the table's grain column contradicted the three-mathematics doc | type the other operators by order of difference (only EVA done) |
| D23 | 20 of the 54 cells | have no observable by construction; discourse nearly empty | new observables (clause tree, referents, analysers) |

| D24 | Which of the 27 each of our writers belongs to | the writing code's own declared cell agrees with the placement for 5 of 12 writers; disagrees on read receipt (SIG vs NUL), codec weights (SIG vs NUL), belief test (EVA vs DEF·Pattern), belief state (REC vs EVA·Ground); gender, part-of and activation writes were not placed | decide per writer whether the code's cell or the placement is wrong, before building on either |
| D25 | Breaking cases: Spanish pronoun binding; lowercase names | no bindings in Spanish; "jonathan" not read as a name | the presence rung covers he/she; recaser partial |

| D26 | The pieces map built from memory of today's work | badly incomplete: all five actions it showed empty everywhere (hold, frame, order, join, deliver) have modules declaring them across the suite (`reading/suite-cells.json`); khora and the-fold declare none in this form | census the suite before calling any position empty; then check which declared modules are wired and work |

| D27 | Retraining Spanish with Apertium's word list (or both lists) instead of UniMorph (finished 2026-12-02; unpruned; Spanish PUD, same trainer and data) | UniMorph / Apertium / both: UPOS 92.98 / 92.96 / 93.04; UAS 88.14 / 88.12 / 88.12; LAS full names 76.92 / 76.92 / 77.01; ser-passives 84 / 86 / 87 of 94. No meaningful gain although known words rose 51% -> 99% | a word list used only as a tagger feature does not help; the contextual reading did (D7: UPOS 95.89). Next try: train on the combined readings. The `held` column in those two result files is invalid (the installed parser was scored with the new list) |
| D28 | Greek compounds joined part by part in Greek order, any dictionary meaning | not English words: a blind model rater accepted 2 of 34 | build as English builds: gate every attachment on the English dictionary's recorded building, head last |
| D29 | English attachment gate on word CLASS alone | on 18,732 unseen English words it passes the real affix 76% and another affix 33%; with a wrong-class base it still passes 52% | class cannot say which word takes which affix; needs something about the base's meaning or origin |
| D30 | Prefix meanings taken from any sense of a Greek prefix, or from the English word with the closest definition | picks like "wither-measure", "eu-god", "enter-bring" | only meanings written for this word; the definition match is still the weak route |
| D31 | Second dictionary index keeping only the first translation tag of a sense | a phrase split around "to do" was cut to "have means": ἔχω + infinitive came out "have", not "be able" (2 of 114,952 headwords) | keep the whole split phrase; a "to be X" verb keeps its "be" |
| D32 | Locking one English word per construction label of the second dictionary | 317 of 923 Meno sentences changed, many for the worse ("say" -> "put"): its construction labels are not reliable enough | lock apart only a "be X" sense (100 sentences change) |
| D33 | Two processes writing the shared log under one writer at once (2026-12-02; a background run thought stopped) | the log has no write lock: the binary chain broke at two records and the stored decisions of 2 sentence versions (calque 439.0, 453.0) became unreadable; run texts and manifests intact. Repaired the same day: both regenerated, fingerprints matched exactly, appended; the 2 chain breaks stay on record (audit: 2 faults) | never start a second writer; check the process list; the log needs a lock. A run records the code as it stands when it writes, not when it started: do not edit during a run |
| D34 | The ladder's two gates alone as proof a rung is better | surprise per word accepted "but and wrought" and refused "are you able to"; where the English reads back none of the Greek's links, the meaning gate passes anything | gates refuse some losses; they do not show a rung is right |
| D35 | Reading every second-dictionary label "c. X et Y" as needing both | 274 of 923 Meno sentences change, mostly worse ("say" -> "put", "seem" -> "expect"); narrower forms still unseat "seem" | the label is half read, but the fix must not demote a whole reading; not applied |
| D36 | Choosing a verb for a person by English counts alone | "carry", "say", "separate" became "give" | require the English dictionary to treat it as meaning the same as the verb's own first word |
| D37 | The sense an author is cited under most (LSJ citations), taken by itself | named author, Meno left out: 725 of 923 sentences change; small words go wrong ("not" -> "since"), idiom fragments and Latin surface. Requiring a majority: 452, still wrong | a dictionary's citations are thin per word; let them nominate and a second source admit (below) |

### English-built compounds (2026-12-02, exploratory; code in the local fold-translate folder, not versioned here)
English Wiktionary: 217,434 recorded buildings, 2,457 affixes. Rule: an affix goes on a class only where the low end (Wilson 95%, the one typed number) of its share is at least the usual share for prefixes or suffixes; a suffix is spelled only where English records the spelling, or writing it straight on is usual after that letter; where nothing fits, the dictionary gloss is used.
Held out (affix test, 18,165 pairs): picks the real affix over another 76.1% (coin 50%). Meno: compounds 87 distinct / 216 uses -> 49 / 119; exact words English records 1 -> 13; plain translation identical on all 566 turns. Blind rating by one model on the 34 words built both ways and changed: well formed 2 -> 15 (none lost), meaning guessable 8 -> 15 (10 gained, 3 lost). 19 of 34 still rated not English.

Update, same day (owner's yes): the definition match was dropped except for "not". Meno compounds 49 / 119 uses -> 43 / 112; plain translation still identical. Of the 34 blind-rated words 28 are still built; with the earlier ratings 14 are well formed and 14 guessable (two of the 28 have new spellings, not rated: over-bring, back-send). Dropped: eu-god, eu-luck, offcome, off-destroy, off-go (all rated bad) and pre-put (rated good).

### Writer split into layers; every output version logged (2026-12-02; translator now in a local git repo, not published)
Layers: discourse, reference, constructions, words, clause shape, order, form (one file each). Output byte-identical in 18 comparisons (all 923 Meno sentences in six styles; experimental switches on 223). The layers still call one another while the tree is built: they are not yet separate passes.
Shared log: writer panini.translator, `wording` (SYN·Figure, one version per sentence per style, resting on the version before) and `wording_run` (SYN·Pattern: manifest, text, commits, uncommitted differences, fingerprints of tables, parser and dictionary files, switches). First runs: Meno prose cc39749c, calque 65ad0f3c, 1,846 versions, audit no faults; no new commons violation. Limits: neighbour repos hold files outside version control; large tables are fingerprinted, not stored; the Chinese translator and cached web pages are not logged; per-layer intermediate results are not logged.
Found: FT_EXPECT and FT_ZPRIOR crash when no author style is given (older than the split).

### Sequential layers, then a ladder (2026-12-02, exploratory; translator local)
Sequential passes: each layer closes only what it left open; 18 configurations identical to the earlier writer. This supersedes "not yet separate passes" below.
Owner: "layers of getting closer and closer to natural english that retains the meaning". Ladder: whole clause on every rung (word for word in Greek order; add what English requires; English order; question order; "can"). A rung is taken only if no Greek word is lost, the English read back by the UD_English-GUM codec finds no fewer of the Greek's head links (with kāraka), and word-pair surprise (UD_English EWT+GUM train, Witten-Bell) falls. The surprise measure puts a real sentence below its shuffle in 981 of 998 held-out PUD sentences.
Tried on the Meno's first three sentences only. Sentence 1 ends "You can order to me, [ὦ] Socrates, [ἆρα] is taught the goodness?" (aim: "Can you tell me, Socrates, whether virtue can be taught?"). Sentences 2 and 3 are still not English. Logged as run 15ee64d5. Not measured: the effect of the supplied "is" and the "be" form fix on the other sentences.

### Toward "Can you tell me" (2026-12-02, exploratory)
A verb said to a person takes the word English uses with a bare person (UD_English EWT+GUM counts, synonym guard): 33 of 923 Meno sentences change. Structural rewrites from the roles: question order as English requires it (gated on meaning only), a question particle and ὦ carried by that order and the name; -τός adjectives take an "-able" word the dictionary offers (Smyth §472; 47 uses, 40 "taught" -> "teachable"); a predicate adjective with a subject is no longer made a noun (together 80 sentences change). Not all changes read.
Meno sentence 1 now: "Can you tell me, Socrates, is the goodness teachable?" Sentences 2 and 3 are still not English. Logged as run b8acc29b.

### Word-sense priors picked by surprise (2026-12-02, exploratory)
Owner: "we need to have it steer towards relevant priors based on surprise". Each author LSJ cites is a source (its citation counts per headword, Witten-Bell against all authors pooled). Words are heard as read; a source that saves no bits over the pooled authors is off; the rest weigh by bits saved. The work being read is left out. The sense the switched-on sources cite more than all others together is nominated; it is taken only if Wiktionary offers the same word.
Which source wins: on 9,682 words of the Meno, Plato first of 853 (0.859 bits a word; next Sophocles 0.682); already first on the first 40 words (0.661 against 0.650, thin). New Testament books (own book left out): the New Testament itself rarely saves bits (the dictionary cites it little); Plato or Homer lead. So it picks the nearest well-cited source, not the true author. Herodotus came first on Herodotus, but its own citations could not be left out (one work): not evidence.
Meno, 923 sentences: 182 change (named Plato with the same gate: 245); 532 uses, Plato leading in 344. Mostly "goodness" -> "excellence"; "virtue" is still not reached. Word overlap with Jowett (grader only, crude, differences not tested for chance): none 23.25, named Plato alone 22.70, named Plato gated 24.27, picked by surprise 23.83; control about 5.7. On for the Meno; logged for the first three sentences.

### The whole work read before choosing words (2026-12-02, exploratory; translator local)
Owner: the right word is the one with the closest role structure given everything else; "a good meno translation actually does do a layer where it reads the whole thing". Built: the whole Meno into EOT records (1,793 clauses, 9,683 words), then for each Greek dictionary form its places among the others (to its head, from its dependents, beside its sisters, with the kāraka label). No English chosen. Records and folds are in the shared log (reading d65854632e06; audit.mjs does not yet check this kind).
Is the picture a signature: 26 nouns with 8+ occurrences, 40 random half cuts, same word ranked first from the other half: partners alone 57%, full places 51%, role with partner class only 41%, occurrence count alone 23%, chance 4% (mean 1/rank 0.71, 0.66, 0.58, 0.55, 0.15). So the kāraka roles added nothing over partners here.
ἀρετή: 119 occurrences read (119 forms in the text). Partners: teacher, teachable, knowledge, part, about, at a loss, one, seek, supply. Halves differ in partners more than 99.95% of random cuts; the same cut puts 6 of 26 nouns below the 5% line and 3 beyond ἀρετή: a change of talk, which this cannot tell from a change of meaning.
Reading quality: 15 random occurrences checked by hand (one reader, not a Greek scholar): the word's own head link right in about 10, wrong in 5; many links carry no role (38 of 119 to the head undetermined). Upstream blocker for any role-structure match.

### Correction to the role picture (2026-12-02)
Supersedes two lines above. The fold read only the nine kāraka field, so every relation that is not a kāraka (the genitive's relation, qualifiers, copulas) showed as undetermined. The labels were in the EOT record all along. With all labels read, ἀρετή's link to its head is undetermined in 5 of 119 (not 38) and generic in 12. Rerun: partners alone 57%, full places 45% (was 51% with kāraka only), roles with class only 40%: roles still add nothing over partners here.
Reader on held-out UD_Ancient_Greek-PROIEL test (Herodotus, New Testament; 962 sentences, 85 skipped where tokens differ): right head for every word 76%, genitive of a noun 77% (217), subject of "X is Y" 64% (121). Plato reads worse than PROIEL (Greek reading status, 2026-11-30).
Greek preposition table: the default priors folder lacks the candidate table drafted 2026-11-30 (hand-made from Smyth's senses plus inferred; never ratified); the one loaded holds a single marker. Trial arm only: generic participants in the Meno 284 -> 89 of 9,683; full places 46%. Not adopted: it needs the owner's ratification.

### The vibhakti slot: marker and governed case (2026-12-02, exploratory; Zenodotus branch `vibhakti-slot`, not pushed)
Correction to "the default priors folder lacks the candidate table": the hand-made Greek table is hardcoded on Zenodotus main (karaka-total.mjs); the translator imports a local Zenodotus checkout that is behind main and lacks it. Check which checkout a reader imports before calling a table missing.
Owner: build the case-by-case table "as long as" the slot is useful omnilingually. Slot: (marker | Case of the governed word) -> roles. Where it matters, counted on local UD train files: of 51 languages with case on the governed word and 500+ adposition uses, 38 put a quarter or more of those uses on adpositions that govern 2+ cases (each case 5% or more of the word's uses; both cuts typed in).
Source for any language: English Wiktionary extract (case headers, tags), roles nominated through the declared English marker table, in the dictionary's sense order. Greek (the one extract held besides English): 57 markers, 72 marker+case entries; 186 of 215 prepositional phrases in the Meno use a case entry; generic participants 88 (hand draft 89, stale checkout 284). First role differs from the hand draft in 47 of 215; by eye (not a Greek scholar) neither is clearly better: dictionary better on παρά+dative, διά+genitive, ἐπί+accusative; hand draft better on μετά+genitive "with", διά+accusative "because of", κατά+genitive, ὑπό+genitive. The English go-between is the weak point. Not scored against gold roles (none held). Other languages not built: their extracts are not downloaded.
Dead ends: ranking roles by how many senses nominate them (put "time" first for ἐκ "out of"); a dictionary's "of place" label read as location.

Latin (2026-12-02): kaikki.org Latin extract streamed (1,250,206,785 bytes, stream sha256 7b33773b6fff…), only the 115 preposition/postposition entries kept (`workspace/wiktionary-la-full/`). Built with no code change: 71 markers, 73 marker+case entries; "in" +ablative place, +accusative goal. On gold UD_Latin-ITTB test rows (subtypes removed; 1,923 prepositional phrases): generic role 1,589 with no table -> 84; case entry used 1,741; the case changes the first role only for "in"+accusative (82). Gold agents ("ab"): 0 of 84 given agent, even as a candidate: the dictionary labels that sense "indicating agency", which the builder does not read, and nothing marks "ab" as the passive agent. Role correctness otherwise unscored.

Doer fixed (2026-12-02; supersedes "0 of 84"): the builder reads the dictionary's agency label ("indicating agency", "of cause or agency", "of agency") into an `agents` list of marker|Case; the labeller gives agent when such a vibhakti hangs under a passive head (auxiliary, passive subject, or the head's own Voice=Pass). Latin yields ab|Abl, Greek ὑπό|Gen and ὑπό|Dat; no word typed. Gold rows with subtypes removed, prepositional doers given agent first (rule fired / right): Latin test 84 of 84 (89/84), dev 79 of 79 (94/79), train 1,315 of 1,342 (1,485/1,315); Greek PROIEL test 12 of 16 (12/12), dev 18 of 24 (18/18), train 243 of 351 (261/242). Before: 0, 0, 0, 0, 0, 1. The fix was designed after the Latin test failure; dev was not looked at first. Gold parse and gold features. On the live Meno read the rule never fires: its one passive with ὑπό (βλαβήσονται) is read as active.

### Verb features: the guess weighs counts (2026-12-02, exploratory; Zenodotus local branch `feature-place-counts` on top of PR 38, not pushed)
Fault: the back-off for a verb form kept only WHICH readings its last two or three letters ever took, and the place chose among them alone, so a stray reading won wherever the place was fond of it (Greek -ται had one "active"; βλαβήσονται read active). Fix: the builder files how often each ending of any length shared by two or more forms took each reading (`end`, `wordN`); the reader weighs them (Witten-Bell), times how much more the place asks for the reading than the class does. No typed length or line. Old tables read as before; released tables are NOT rebuilt.
Greek, PROIEL (train table, never released: NC), all verb features right, none / old / new: dev (934 sentences) 69.4 / 79.3 / 88.7%; test (962, REUSED) 69.9 / 77.0 / 88.3%. Voice, test: 90.3 / 90.4 / 94.8%. Passives found of 229: 93 / 104 / 169; passive readings right 97.9 / 81.3 / 84.5%. Head and role of every word unchanged (68.4%). βλαβήσονται: now finite future, still middle: -ήσονται favors passive (43 to 19) but the place (clause complement with marker) tips it (weights 1.53 to 1.28); not adjusted. The Meno doer rule still never fires.
Other languages (test files, up to 300 evenly spaced sentences each, the 300 typed; 37 measured, pcm and spa skipped): mean all verb features right 80.0 / 82.3 / 84.0%; new over old by 2+ points in 13, under by 2+ in 1; voice (13 languages that mark it) 80.3 / 80.4 / 83.1%, none under by 2+; finite main verb 88.8 / 89.7 / 90.0%, 3 over, 1 under. Worse than NO table by 2+: Kazakh and Komi Permyak (all features), Kazakh (finite), English (voice, 84.4 to 82.2).
Published tables rebuilt (2026-12-02; supersedes "released tables are NOT rebuilt"): all 38 rebuilt from the local treebank copies came out identical to the published ones in every older field; only `end` and `wordN` are new; the manifest changed only in sha256 and bytes. A copy already fetched into a reader's codec cache is not refetched.
Gap: the builder cannot build Greek by itself (its parser is the combined one, no treebank named; built here with the treebank forced).

**Moved, 2026-12-26.** Learning, weighing and scoring who is who is Penelope's: what the entries below name as `scripts/` `coref-habit`, `candidate-class`, `reports`, `sieves`, `lists`, `habit-index`, `habits-store`, `number-rec` is now penelope `organs/who/` (with `who-passes.json`), and `sys-conllu`, `predict`, `who-learn`, `who-read`, `who-hold`, `beings-eval`, `noun-eval`, `predict-eval`, `sieve-eval`, `pair-prior-eval`, `belief-eval`, `referent-eot`, `word-knowledge-eval`, `act-eval` are penelope `eval/who/`. What they ask of the reader (the corpus's trees and marks, the kāraka labels, the mention habit, the stand-in scorer) is answered on the log by `scripts/gold-asked.mjs`. `WHO_HABITS_DIR` is her name for the habits folder. The numbers below are as they were measured.

### Who is who: the sieves of Lee et al. 2013 beside the learned ranker (2026-12-03, exploratory, CorefUD dev reused, unofficial stand-in scorer; `scripts/sieves.mjs`, `reports.mjs`, `sieve-eval.mjs`)
All ten passes on khora's mentions and kāraka rows. CoNLL, Greek PROIEL / English GUM: passes 1-9 27.68 / 32.53; passes 1-10 34.65 / 36.26; learned ranker 42.22 / 46.64; ranker with floors from learned reporting verbs 41.70 / 46.68; passes 1-9 then ranker 40.45 / 45.44; passes 1-10 then ranker 35.84 / 35.39. Third-person anaphors traced: passes 1-10 82/321, 288/1010; ranker 149/321, 508/1010.
Joins right of those the gold can judge: speaker 137/158, 117/136; exact extent 52/66, 282/332; strict head A 42/48, 236/336; strict head C 2/9, 39/104; precise constructs 0/1, 118/212; pronouns 117/248, 696/1454.
Dead ends: running the sieves ahead of the ranker lowers CoNLL on both; first-agreeing-antecedent pronouns are right under half the time. Not tried: adding single safe passes ahead of the ranker (speaker, exact extent, strict head A), or their joins as clues to it.
Departures and typed gaps are in the header of `sieves.mjs` (no named-entity types, gender/animacy lexicons, demonyms, stop words, role appositive, given speakers). "to noun" denominators differ where pass 4 adds predicate nouns (English 713 against 687).
Trap: a speech-frame rule that looks only inside the sentence opens nothing in PROIEL (quoted words are the next sentence). Frames plus what each party has heard (old rule, English): CoNLL 46.64 → 46.50 frames → 46.82 with hearing; traced 508 → 511 → 493 of 1010.

### Who is who beside the authors' own sieve software, and what the comparison led to (2026-12-03, exploratory, CorefUD dev reused, unofficial stand-in scorer; `dcoref-eval.mjs`, `RunDcoref.java`, `predict-eval.mjs`, `noun-eval.mjs`)
Stanford CoreNLP 4.6.0 dcoref, gold tokens and sentences, transcript speakers, 10 of 30 English GUM dev documents (not a random pick): CoNLL 53.30; our ranker on the same 10, 48.89 (51.68 leaving verb-carried subjects out of the answer: that key marks none); with the wider admission rule 49.73 / 52.49. Link precision / recall: theirs 77.7 / 51.8; ranker written-only 68.7 / 54.7. Third-person pronouns right of 235: theirs 160, ranker 161. Our re-implementation of their sieves: 41.69 on the same 10, so it is not evidence about their method.
All 30 English (all / written only): ranker 46.64 / 50.61; wider admission (conjuncts of participants, nominal predicates, a verbless sentence's nominal) 48.50 / 52.51; every noun weighed instead of joined on the same word 42.50 / 46.27; plus determiner/modifier/name-part clues 44.56 / 48.47; wider+every+grammar+sieve clues 47.40 / 51.69. Greek (all): ranker 42.22; wider 41.63; every noun 40.34.
Predictive reading over true beings (third person, top choice right, Greek / English): most recent 94/318, 205/1007; expectation before the word 136, 311; word alone 136, 472; both 177, 622. The posterior's top share orders accuracy (quarters 39,50,65,69% / 31,52,73,90%). As clues to the ranker: CoNLL 41.76 / 44.17, below the ranker.
Dead end: weighing every repeated noun with these clues lowers CoNLL on both languages although link precision rises. The wider rule was chosen after reading these documents' misses: needs unseen text before khora takes it.

## Who is who: Panini learns the habits once, keeps them, and reads with the kept copies (2026-12-03, exploratory)
`scripts/who-learn.mjs <corefud-dir>` learns and saves: mention admission (`admission.mjs`: every word of the tree, and every verb-carried subject khora finds, weighed on tree clues), reporting verbs, head kinds and genders, and per admission the sentence reach and the ranker weights. `scripts/who-read.mjs` reads with saved habits only (sha256 checked). Every ninth training document is held out (`who-common.mjs`; typed). Saved in `panini-habits/<corpus>/` outside the repository with a `MANIFEST.json`: GUM and PROIEL are CC BY-NC-SA 4.0, so all are **withheld** from `tables/` and releases.

| CoNLL, unofficial stand-in; gold hand trees | English held out (20 docs) | English dev (30) | Greek held out (1 doc) | Greek dev (5) |
|---|---|---|---|---|
| khora's admission | 46.87 | 46.39 | 34.66 | 41.53 |
| trial hand rule | 49.73 | 48.24 | 35.43 | 42.77 |
| learned admission | 56.90 | 55.51 | 45.04 | 44.54 |
| learned + safe sieves (passes 1, 2, 5) | 57.64 | 56.52 | 45.16 | 45.02 |

Mention heads found / own that are marked, English held out: khora 78.2/74.9%, hand 87.5/76.2%, learned 94.6/93.0%. Greek held out: 77.8/56.0, 79.6/54.4, 80.6/87.0.
Greek's gain is mostly in verb-carried subjects: written mentions only, dev 32.71 → 33.45.
Beside Stanford CoreNLP dcoref on the 10 English dev documents it finished: theirs 53.30 (link precision 77.7, recall 51.8; third-person pronouns 160/235); khora admission 48.62; learned 57.82; learned + safe sieves 58.21 (67.5, 68.0; 158/235). **Not like for like:** ours reads the treebank's hand trees; theirs gets tokens and speakers and parses itself.
Dead end: the hand-written wider admission rule (tried on dev) is beaten by the learned one on unseen text; do not move it into khora.
Not done: the running reading on the log (khora → janus → penelope) loads none of these; for written words the learned habit does not consult khora's participant rule; the next-mention prediction model is not saved (it did not help the ranker); nothing run on our own parser's trees.

## Who is who: khora admits with the kept habit on the log; correction to the entry above (2026-12-03, exploratory)
**Correction:** in the entry above, only the *held-out* arms read gold hand trees. The *dev* arms, here and in earlier who-is-who dev numbers read from the log, use the language codec's **own parse** of the text (English GUM and Greek combined parsers); logged rows match the gold tree in word, head and relation for 72.1% (English) and 69.5% (Greek). So "ours reads the treebank's hand trees" beside dcoref was wrong: both parsed for themselves (ours from sentence text with the gold's sentence breaks; theirs from gold tokens and speakers).
Wired: the habit now takes khora's own judgment as a clue (`takes part` / `does not`); `khora/spine/admit.mjs` asks for it by language (`KHORA_HABITS_DIR`, `PANINI_HOME`), names the gap `no_admission_habit` when there is none, refuses changed bytes; `record.mjs` puts the habit's sha on the run and `takes` on each mention. `admit-eval.mjs` and `link-eval.mjs` admit through it. (2026-12-25: khora loads no reader any more. She asks on the log which words are mentions, `khora.to_admit`, and `chain/admit-read.mjs` answers there, `panini.admitted`; the habits folder is this step's alone. On 400 sentences each of English GUM dev and Ancient Greek PROIEL test the mentions are the same as when she loaded the habit: 1,568 and 1,273.) Relearned, then khora re-admitted and janus relinked the dev documents on the shared log (English: added 1222, withdrawn 1741, unchanged 2387; Greek: 229, 284, 434; same parsers as before).
| CoNLL, unofficial stand-in | English held out | English dev | Greek held out | Greek dev |
|---|---|---|---|---|
| khora's rule alone | 46.87 | 46.39 | 34.66 | 41.53 |
| learned habit with khora's clue | 57.08 | 55.55 | 44.76 | 44.72 |
| + safe sieves | 57.85 | 56.20 | 44.76 | 45.52 |
| mentions read straight from the log, learned ranker | - | 55.55 | - | 44.72 |
The log arm equals the direct arm exactly: the wiring carries the habit. khora's clue itself moved little (English held out 56.90 → 57.08; Greek held out 45.04 → 44.76).
Ten dcoref documents: theirs 53.30; from the log 57.59; + safe sieves 57.81; third-person pronouns 160/235 each.
janus's own links over the new mentions (link-eval): English dev 53.07, Greek dev 39.21.
Not wired: Penelope's weighing on the running log still does not load the saved ranker; no habit for other languages (khora's rule, gap named).

## Analyser coverage of the 38 table languages (checked 2026-12-02, listings only)
Apertium repository: 28 (a dictionary found by our check: 26). GiellaLT `lang-*` repository: 13 (ces eng fao fin gle koi lav lit nds ron sms tel tha; licences vary: GPL, LGPL, some unstated). No Apertium repository: hat hrv koi lav nds pcm sms wol wuu ydd (of these GiellaLT has koi lav nds sms). Nothing from GiellaLT is downloaded.

### Words matched by their places across two languages (2026-12-02, exploratory; code in the local translator folder)
Owner: "find the words that have the same karakas relationships respectively within the bound of a DMD in the two different languages". Hidden words: 1,244 Greek nouns, verbs and adjectives (10+ uses), each looked for among English lemmas of its class by cosine of positive pointwise mutual information over places; partners carried across by dictionary, five folds. Gold parses (UD_Ancient_Greek-PROIEL, all splits; UD_English EWT+GUM, all splits). Typed numbers: 10, 5 folds, window 4, 5 shuffles, 1000 resamples, 95th percentile bound.
Mean reciprocal rank, first dictionary rendering / dictionary word English uses most (second pairing added after seeing bad pairs in the first): chance .033; neighbours .051/.040; partners .060/.047; partners+direction .070/.050; kāraka .075/.062; UD relation .084/.075; kāraka labels shuffled .059/.060. Kāraka over shuffled: +.016 [.008,.024] then +.003 [-.005,.010]: not established. Kāraka under UD relation both times (-.009, -.013). Winner's lead above the shuffled bound: right 1 of 129, 1 of 92.
Control, same code, English against English (GUM words found in EWT): chance .013, partners .302, direction .314, kāraka .358, UD relation .366, shuffled .156; above the bound 117 of 164 right.
So the method works inside one language and does not yet cross these two corpora. Not separated: weak bridge pairs against different books. Dead end until one of those changes.

## 3. Next ideas, not started
- Slots (words, links, roles, across sentences), one bench, this register fed by it (the owner asked how to stop retrying).
- A morpheme layer from analysers: stem|ending from Apertium dictionaries first (closes `no_morpheme_cut` partly); GiellaLT for full cuts if its segmenters do it (unverified).
- A linker on the three conditions of Indian theory (expectancy, fitness, nearness), Apertium readings in, unfilled expectations as log gaps; try on Ancient Greek.
- Watch releases (treebanks, tools, trainer) and flag stale parsers; adopt only if it reads no worse.
- Each reading step writes to the log as it happens.
- Translation-picking test (`PREREG-PICK.md`): preregistered, not built.

## 4. Owner rules that shaped these (short)
Fix at the earliest wrong stage. One reading path. Everything through EOT. No typed-in numbers. Build and try; do not preregister everything (2026-12-02). Reading work happens in the shared log. Pushes, merges, downloads and installs need a yes.

## Licences
Apertium data and anything derived from it is mostly GPL: kept outside this repo until the owner decides. Non-commercial treebanks are never released.

## 2026-12-03 — One front door to one fresh log: a short story runs from plain text to beliefs (exploratory)
- Built: `chain/story.mjs` (each stage its own process, reading the log), khora `spine/perceive.mjs` (one canonical read into EOT; mentions admitted from rows rebuilt off the records), janus `organs/referents.mjs` (who is written into the meaning from what Penelope holds; clauses rest on the joins used). Nothing committed.
- One made-up story, 7 sentences, one teller: 19 mentions, 13 joins held (read by eye: all 13 right), 5 asserted claims; claims said again 0 of 5 on the words alone, 1 of 5 with who written in. One story written by the builder: a wiring check, not a measure.
- Failures, both in the codec: "She hired her brother Daniel last spring" and "Maria hired him last spring" come out Voice=Pass VerbForm=Part, and "spring" as a verb "spr"; so neither hiring is asserted. "He says the bakery lost money" has the wrong clause relation.
- Mentions through EOT: every 4th sentence of English GUM dev (394): 2012 admitted off the parser's rows, 1991 off EOT, 1981 the same. Punctuation is not in the meaning layer. Effect on the coreference score: not measured.
- The default reader's English codec (EWT) is not the one the habits were learned over (GUM); the runner hands the GUM codec to the one reader and names it on the record.
- Open: clauses.mjs and observe.mjs are still stand-ins; names do not carry across tellings; no questions can be asked yet.

## 2026-12-03 — A neural English parser against ours, same sentences, one scorer (exploratory; owner approved the download)
- Stanza 1.15.1, English GUM package (BiLSTM, no large language model; 333 MB of models, PyTorch), local only, outside the repos. Model sha256 (first 16): depparse 3beec5e81673cd10, pos 482ca87139bed02a. Models checked against the catalogue's md5.
- CorefUD English GUM dev, 1575 sentences, 28119 words, gold sentence breaks, each parser cuts its own words; `scripts/parser-compare.mjs` (unofficial). Ours → Stanza: words found 98.72 → 99.79; UPOS 94.37 → 98.16; UAS 81.01 → 92.26; LAS 77.49 → 90.16; sentences with every word right 480 → 761; gold past finite verbs read as past finite 343 → 500 of 512, read as passive 120 → 5. Time for the set: ours 1.3 s, Stanza about 90 s on an 8-core M3.
- Training overlap: these 30 documents are UD English GUM dev; none of their 6+ word sentences is in the local UD GUM train. The UD version Stanza 1.15.1 trained on was not checked.
- Story (`chain/story.mjs` with ROWS_CONLLU): both hirings and "He says the bakery lost money" parsed right; asserted claims 5 → 7; 14 joins. The admission and linking habits are the ones learned over the treebank's own trees (corrected the same day: this line first said they were learned over our parser's rows, which was wrong). The two hirings are still two claims ("her brother Daniel" keeps "brother").
- Not measured: who-is-who on Stanza's parses (habits need relearning); Ancient Greek.

## 2026-12-03 — Penelope wired through the log: the from-log score equals the direct one (exploratory)
- `scripts/who-hold.mjs`, CorefUD dev, our parsers, habits learned over gold trees, unofficial stand-in scorer: English (30 documents) 3968 joins held, CoNLL 55.55 (direct: 55.55); Greek (5 documents) 815 joins, CoNLL 44.72, written only 34.12 (direct: 44.72).

## 2026-12-03 — Who is who with a better parse, and habits relearned over it (exploratory)
- CorefUD English GUM dev, 30 documents, gold sentence breaks, unofficial stand-in scorer; each arm through its own fresh log (khora admits, janus links and offers, Penelope holds; scored from the log).
- Our parser, habits learned over gold trees: CoNLL 55.55 (3968 joins; reproduces the earlier figure). janus links alone 50.99.
- Stanza's parse, the same habits: 58.28 (3975 joins). janus alone 52.18.
- Stanza's parse, habits relearned over Stanza's parses of the 157 training documents: 58.25 (3966 joins). janus alone 52.39. No gain from relearning; Stanza was trained on GUM train, so those parses are in-sample and probably close to the gold trees (not measured).
- One comparison on dev, no test split, no interval. Relearned habits are kept apart (panini-habits-stanza), withheld (CC BY-NC-SA 4.0).

## 2026-12-03 — Correcting a "who is who": only what read it is worked out again (exploratory)
- `chain/story.mjs <rundir> correct <source> <word@s> <word@s|none>`: the telling supersedes the join (basis `told`; a later `hold` leaves it), Penelope judges again only the calls that read a changed being (`reholdBeings`; each join entry says what its judgement read), janus cuts again only those beings' sentences (changed clauses superseded at the same address), claims are tested again, and the overturn is kept as `reading.difference` (SIG·Figure) with the clues that carried the old call. Nothing is learned from the marks yet.
- Seven-sentence story, "She" in s2 told to be nobody: 12 of 13 calls judged again, none other moved, 5 of 7 sentences cut again, 1 claim superseded, 487 of 824,191 learned clues looked up. Told back: the first claim returns.
- Three CorefUD English GUM dev documents (shortest, median, longest), held weighed calls told "none" one at a time, evenly sampled (about 40 each; TYPED), nothing written. Median share of calls judged again: 21 sentences 89.2% (max 99.3%), 40 sentences 23.9% (max 93.3%), 166 sentences 18.4% (max 24.6%). Median share of sentences touched 33.3 / 20.0 / 4.2%. Median share of learned clues looked up 1.4 / 0.4 / 0.2%. Mean time per correction 69 / 20 / 8 ms.
- Missed dependencies: in 121 of 122 corrections no call would still move if looked at; the other one is the one that did not settle (a cycle).
- The short way and weighing everything afresh gave identical calls in 112 of 122 (36/41, 40/41, 36/40; 49 mentions differ in all). Both are settled readings reached in a different order. Which is right more often: not measured.
- Still dense: the whole habit is loaded to use under 2% of it; finding dependents and every stage read the whole log; Stanza runs all its weights on every word. No index.
- Gaps: tellings are not tested against each other (latest stands); a telling cannot name a being not among the mentions; nothing notices a wrong call by itself.

## 2026-12-03 — Indexes, so a correction loads only the clues and log entries it needs (exploratory)
- Habit: `scripts/habit-index.mjs <habits>/<corpus> <habit>` writes a keyed copy beside the habit (node:sqlite, experimental in Node 24; 49.1 MB for English ranker-learned; derived, CC BY-NC-SA, stays outside the repo). Used when present; `PANINI_HABITS_WHOLE=1` reads the habit whole. On the 166-sentence document: load 363 ms → 2 ms, memory after load 465 → 118 MB. The 122 test corrections on three documents gave identical results with it.
- Log: pharos `lib/scoped.mjs` (new; `appendEntries` exported) keeps where each entry lies and gives one document's entries plus the claims it shares; woven writes take `seen` from the index. `story.mjs correct` uses it for tell, recut and believe (`LOG_WHOLE=1` for the whole log). Two corrections on the story wrote the same entries, in the same order, with the same `of` and `seen`, as the whole-log path. pharos tests 138/138, three of them new.
- One correction on a log of 9,474 entries (the story and 30 more documents only perceived), medians of 5: whole 3.91 s, peak 605 MB; indexed 0.41 s, peak 70 MB; 148 entries read. An earlier run of 3 gave 1.84 s for whole against 0.53 s indexed (before the new kind was declared through the index): whole-log timings vary with the machine.
- Index of that log: 943 ms to build once, 0.3 ms to look again, 8.6 MB.
- Still whole: `show`, and every first-reading stage (perceive, relate, hold, clauses, believe); the parser. The scoped view is not the whole causal order (no fold up to a cursor through it), refuses chosen meanings, and does not rehash a habit index.

## 2026-12-03 — First reading through the log index: adding a text no longer loads every earlier one (exploratory)
- `chain/story.mjs <rundir> add <source> <textfile>`: every stage works on the new text alone and reads through pharos `lib/scoped.mjs` (`LOG_WHOLE=1` for the whole log). New in scoped: blobs appended without reading earlier ones, the index follows the binary chain from where it last checked, `count` and `scope`. khora `record.mjs` honours `PHAROS_LIB`; `perceive.mjs` takes the log's count and names the document after the read; janus stand-in `segment` takes `only`.
- A short text added to the story log both ways wrote the same 77 entries with the same `of` and `seen` (order differs among entries of one millisecond). The two story corrections still match too.
- Log of 3,706 entries (story + 3 documents), one run: relate, hold, clauses, believe together whole 1.86 s (up to 372 MB), indexed 0.22 s (up to 66 MB). perceive 4.79 s whole, 4.89 s indexed: it is the parser and reader.
- Log of 44,178 entries (story + 30 documents read one by one), indexed only, two added texts: the same four stages 0.62 and 0.55 s, up to 69 MB; perceive 7.05 and 5.79 s, about 840 MB. The whole-log path was NOT run at this size (disk nearly full, swap nearly full).
- Per-document times while growing (10.6 s at the first, 11.3 s at the thirtieth, up to 125 s between) were taken on a loaded machine (load average about 20, another process holding 5.5 GB): not usable as a curve.
- The log itself: about 200 MB of entries for 31 texts. belief_share bodies 73.9 MB, clause bodies 36.0 MB, janus.possibilities 17.3 MB, observations 13.0 MB. Its index 66 MB (126 MB before claim keys were kept as hashes), built in 5.8 s.
- Gates: pharos 138/138, penelope 4/4, who-is-who and belief tests pass. khora `npm test` cannot run in that checkout (no sibling Zenodotus beside it).

## 2026-12-03 — How much of the log is the same thing written again (measurement only, no format changed; exploratory)
- Log measured: the seven-sentence story plus 10 CorefUD English GUM dev documents (every third of 30), all stages: 14,277 entries, 70.4 MB of entry lines. One log, one run.
- By kind: belief_share 37.1%, clause 15.5%, janus.possibilities 9.1%, belief_test 9.0%, belief_state 8.9%, belief_proposed 8.8%, observation (the texts and readings) 5.3%, penelope.join 3.0%, khora.mention 1.7%.
- 64-character ids: 440,639 written, 16,510 different, 28.2 MB = 40.1%.
- Claim keys (the whole meaning as a string): 2,313 copies of 1,148; 14.1 MB against 5.0 MB once each.
- belief_share `sequence` is a second copy of the shares in the entries it names: 12.4 MB; rebuilt exactly from them for 1,812 of 1,812. A second reading was identical to the first in 86 of 1,812. 12.1% of 151,440 share rows are written 0.0000.
- Rewrites tried on a copy, cumulative: (a) second copy replaced by a short hash 58.0 MB; (b) each claim key once, pointed at (key restored, checked) 39.9 MB; (c) ids named by a number (restored, checked) 25.1 MB = 35.6%. gzip -9 of the original lines as one stream 4.6 MB, of (c) 2.1 MB. pharos's existing binary format (`convertFile`) on the same entries: 63.4 MB.
- Not established: (c) assumes one stable numbering, which a log with several writers does not give; ids are what entries are known by across logs. Leaving out clause meanings as well (20.5 MB on the (a)-(c) copy) needs the stages to work them out again on reading and was not tried. Reading speed after any rewrite: not measured.

## 2026-12-03 — The log in binary, claim keys once per file, the second copy of the odds gone (exploratory)
- pharos (uncommitted, pharos-work): new binary entry codings 3 and 4. A 64-character hash in addr, body or basis is kept as its 32 bytes; an entry's `body.key` is written once per writer file in a TEXT record, and body and addr point to its offset there. Storage only: an entry and its id are unchanged, and ids stay whole (no numbering). Codings 1 and 2 and text logs are still read, mixed in one folder. A pharos without this change reports the new records as undecodable.
- `lib/scoped.mjs` now indexes and appends binary entries (index file `.index.v3.sqlite`); damage is passed over as the whole-log path does.
- `belief_share` keeps `sequence_sha256` in place of the written-out `sequence`; older entries are compared by hashing theirs. A rerun of `hold` on the old log and on the new one added nothing.
- `chain/story.mjs` writes binary unless PHAROS_FORMAT=jsonl. pharos's own default is still text lines.
- Same build as the measurement above (story + 10 documents), all files in the log folder: 71.5 MB → 30.6 MB (entries 25.1, claim keys 4.4, texts and readings 1.1). 14,277 entries each; matched by content and `of`, with times, hashes, the first source's name and run stamps left out: none unmatched. `convertFile` of the old log alone (old `sequence` kept) gave 37.5 MB of entries and keys-with-blobs and restored every file byte for byte.
- Reading the whole log, 3 runs each: 0.67-0.68 s and about 475 MB peak (text) against 0.65-0.66 s and about 355 MB (binary). Building the index once: 0.83 s against 1.07 s; index 24.5 and 24.6 MB.
- Story run, one correction and one added text: text, binary through the index, and binary whole wrote the same 190 entries with the same `of` and `seen` (order differs within a millisecond).
- Gates: pharos 146/146, penelope 4/4, belief, who-is-who and referent tests pass. khora's gate still cannot run in that checkout.
- Not done: the claim's meaning object in each clause is still written; ids are still 32 bytes at every mention; nothing is compressed. The reading-pharos log and other existing logs were not converted.

## 2026-12-03 — Binary is pharos's default (owner's yes; uncommitted, pharos-work only)
- `open()` writes PHB unless `format` or PHAROS_FORMAT says jsonl. A folder may hold both; nothing was converted.
- Text-only readers now read binary too: eoql's `lib:` folder reader and its jsonl decoding, `lib/sig.mjs` Tail, `scripts/reading-status.mjs`, `hypercube/pharos-tools/read.mjs` (which also printed each entry once per writer file; now once).
- Checks: pharos 147/147, penelope organs 24/24, penelope gate 4/4. eoql's folder reader gave 14,277 of 14,277 entries on the 10-document binary log. A default story run, correction and added text matched the earlier text-lines run: 190 entries, none unmatched (run stamps left out).
- Not changed: other copies of pharos (the nexus checkout, the one used as the reading gate, eoql/vendor) still write text and report the new records as undecodable. eoql's own writer still appends text lines. This holds elsewhere only once the pharos-work change is committed and merged.

### The language loop in the read (2026-12-03, exploratory; reader worktree, uncommitted, base 8002414b, 16 behind origin/main)
Owner: "Yes, wire it". `native/the-fold/language-loop.mjs`, called from `pharos-gate.mjs#recordRead` (every door). Ground: the expectation left in the log (kind `activation`). Figure: each word's surprisal. Pattern: how far it moved the expectation; a sentence is heard where the moved belief sits; another language than the one read as is the gap `language_not_as_read`. No codec is switched. Models: word counts from the reader's pos priors (56 languages) plus spelling.
Report half (odd PUD / EWT test sentences): English PUD in reads of 10: 0/500 misheard. Short English web sentences: 36/560 in reads of 10, 37/560 alone. 1 to 3 foreign sentences inside English or Spanish, 20 documents per language: foreign sentences heard as not the home language 39/39 except Turkish named 38/39, Galician inside Spanish 31/39. Surrounding sentences misheard 0/120 each (Galician in Spanish 1/120).
Negative: following only a startle's doubt left surrounding English misheard in 80 / 85 / 167 of 1080 (1/2/3 witnesses, dev). The startle mark fires on 1040/9098 words of plain English: recorded only.
Negative: carrying the expectation always doubled short English misheard right after a foreign read (11 to 22 of 100, dev). Kept only if it saves bits: 15 against 12 of 100 (report), still no better than starting fresh; short reads in a row 36 against 37 of 560. The carried ground is not shown to help.
Superseded 2026-12-27: the read no longer carries the expectation from the log. It marked one text differently by what had been read before and by the seconds since (owner: same question, library, reader and seed give the same answer). A carried state counts only when handed in with its time, and is written in the answer (`reader/tests/language-mark.test.mjs`).
Typed in, named: the assumed language's half share. Cost: about 2 s to load the models once per process. Not done: consequence (did the movement change a conclusion).

Tests (42 files that touch the read doors, 272 tests): loop off and on both 228 pass, 23 fail, 2 skipped, same failing names (failures not investigated); wall time 48 s off, 84 s on. The full suite was not run.

### English verb voice: the published feature-place fix, measured (2026-12-03, exploratory, UD_English-PUD test, REUSED file)
Clean 8002414b vs clean c49ac464, default EWT codec: gold finite past verbs 551, read as passive 211 -> 60; gold passive verbs 406, found 301 -> 335; said passive 578 (301 right) -> 418 (335 right); head+relation 16332/21180 both.
Do not use beliefs-build/Zenodotus as a baseline: it holds uncommitted reader changes (a feature-place.js among them) and showed no difference.
42 door test files on c49ac464 plus the language loop: 272 tests, 228 pass, 23 fail, 2 skipped; failing names identical to 8002414b.
Story run (clerk/neighbor, beliefs-build/story-trace/TRACE.txt): "She signed the contract" joined She to "council" (0.90); Maria, council: gender null, number Sing. The two signing claims never met.

## Mechanical rewrite, shortening and summary: how strong (2026-12-03, EXPLORATORY)
Split: UD_English-GUM dev+test, 60 documents, 2992 sentences (non-commercial: local only). Reader: zeno-main c49ac464 (origin/main) plus the uncommitted language loop (corrected: first written as 8002414b; the checkout had moved before the run). Scripts: beliefs-build/summary-test/ (outside this repo). One run, no stamp.
- Rewrite from the EOT record (khora kernel/eot-realize.js, word order and forms measured from EWT train): word for word 26.8% (1-5 words 72.0%, 6-10 33.0%, 11-20 17.1%, 21+ 3.9%); words returned 96.9%; in order 79.4%; negative-word count equal in 487/487 sentences that had one. Re-read of the rewrite (504 sentences): subject/object links kept 74.8%, every link kept 53.8%, subject and object traded in 4. It is the same words re-ordered, not a paraphrase.
- Shortening (chat/condense.mjs, no name given): words changed in 165 of 2998 sentences. DEFECT: 26 outputs have no letters (a sentence that is all bracket). A bracketed "not" is dropped with its bracket.
- Summary: no document summarizer exists in the reader. Tried a one-sentence pick, F1 of content words against the human summary: random .083, first line .157, first full sentence .159, word frequency .152, recurring core-role heads .130, roles with an earliness weight .180, word frequency with the same weight .189, best possible single sentence .307. Three sentences: first three .233, roles .172, frequency .198.
- NEGATIVE: the roles of the read did not beat word counting at picking sentences (roles-early minus freq-early -.009, 95% -.036 to .013). Falsifier for revisiting: a pick using bound referents (not head lemmas) that beats freq-early with the interval above 0.
- Typed in: words in over half the documents dropped; earliness weight 1/(1+log2(1+place)).

## Natural language into EOT with referents: one passage (2026-12-03, EXPLORATORY, made-up text, read by eye)
Seven sentences about one bakery and its owner. chain/story.mjs, our parser (GUM codec) and Stanza: the same 8 joins. All 8 read as right. Missed: "Lopez" not joined to "Maria Lopez"; "the owner" not joined to her; "the shop" and "The business" not joined to "the bakery". The reader's in-order cast (referents-in-order) joins Lopez and the repeated "bakery", no pronouns. The EOT record carries no referent id; janus writes an identity into a meaning only for a pronoun or name whose being has a proper name, so "it" joined to "the shop" stays "it". Default reader (EWT codec, c49ac464): the lemma of "Daniel" comes out as an e-mail-address string from the EWT training annotation.

## Referent addresses in EOT (2026-12-03, EXPLORATORY; owner: "Yes, add the IDs"; uncommitted)
- janus organs/referents.mjs: every mention's node in a written meaning carries `referent` (a carried subject: `unwritten` on the verb) = the log address of the mention at the root of its held joins. The word stays as a description. Claim keys do not read it. The joins used are in `of`; resegment cuts a clause again when its addresses change. story.mjs show letters them (#A).
- CorefUD English GUM dev, 30 documents, 1575 sentences, our parser, GUM codec, gold sentence breaks, unofficial stand-in scorer (scripts/referent-eot.mjs): khora mentions carrying an address in a clause meaning 7965/7986 (5 words have no node; 16 in no clause meaning or otherwise not found); noun, name and pronoun words in clause meanings 7602/8548 (the rest were not admitted as mentions or were not placed); gold mention heads carrying one 7108/7794 (khora admitted 7121). CoNLL: what Penelope holds 55.46, read back from the addresses in EOT alone 55.37.
- 55.46 here against 55.55 in the earlier entry (3960 joins against 3968): not traced.
- 2316 common nouns share an address with another mention; only 51 of them are on a referent that also has a name. NEGATIVE: the addresses do not join "the owner" to a name or "shop" to "bakery"; the linking is what it was.
- Bakery story: told "It" is nobody, 3 sentences cut again and it/its get their own address apart from the shop; told back, they rejoin. Tests: janus referents 5/5, penelope belief, identity and who-held 17/17, scripts/who.test.mjs 2/2.
- Not done: no entry per referent (its descriptions are gathered only by reading the clauses); addresses are per document; a mention outside every clause carries nothing.

## Joining descriptions to names: traced, two rules and kind induction tried (2026-12-03, EXPLORATORY, CorefUD English GUM dev REUSED, 30 documents, our parser, unofficial stand-in scorer; scripts in beliefs-build/noun-join/, outside this repo; nothing wired)
- Of 332 common-noun mentions of 129 gold entities that also have a proper name: joined to the name 55; offered but not chosen 163; never offered 36; name not admitted 46; noun not admitted 32. Where the noun itself was weighed among the 163 (99), Penelope held none 97 times.
- Of 199 lost joins with both ends admitted: the text states it (apposition or "X is a Y") 6; the noun is a word of the name 26; neither, nor stated elsewhere in the document, 167.
- NEGATIVE, rules added after what Penelope holds (typed rules): apposition/copula 19 joins, 5 of 15 judgeable right, CoNLL 55.46 → 55.42; definite noun that is a word of an earlier name 27 joins, 6 of 21, → 55.38; both 45, 10 of 35, → 55.33. Not wired. Falsifier for revisiting: a rule with more right than wrong added joins on unseen text.
- NEGATIVE, kind induction on the held referents (pooled 4,025 referents; question: does "same licensed kind" separate a description's right name from the others in its document; 144 descriptions, 22.5 name choices each; base rate of right pairs about 5.8%): by role profiles, characteristic sets (39 draws, typed) 7 kinds, one holding 2,330: same kind for 47/78 right pairs and 686/1,275 wrong; the general inducer, run per document, 73 kinds, many with no signature: 129/150 against 1,844/2,300. By role-and-predicate profiles almost no referent is in a kind (291 and 75 of 4,025). Not usable as it stands; not tried over more text.

## Name sorts: best case measured before asking Wikidata (2026-12-03, EXPLORATORY, CorefUD English GUM dev REUSED, 30 documents, unofficial stand-in scorer; nothing downloaded, nothing sent out)
- Name's sort taken from the gold's entity types (better than any outside giver could be); noun's sort = the type it most often heads in the gold train split. 996 definite or demonstrative nouns have no name in their held group (157 never seen in train); mean 2.1 earlier names of the noun's sort; the right one is among them for 42.
- Join to the nearest such name: 545 joins, 23 of 512 judgeable right, CoNLL 55.46 → 51.23. Only when one such name: 190, 7 of 182, → 54.15. Most mentioned: 27 of 512, → 51.24. Perfect choice among them: 50, 50 of 50, → 56.37 (the most this slice can give).
- NEGATIVE: sort alone cannot decide whether a noun points at a name at all. Wikidata not fetched. Not tried: sort as a clue to the learned ranker (can be tried on gold sorts first, no download).

## Standing: what has worked, and whether the pipeline has it (2026-12-03, checked against each checkout's git state)
| result | evidence (split as in its own entry) | where | in a repo's main? | in the running chain? |
|---|---|---|---|---|
| learned admission + linking habit | CoNLL dev 55.55 vs 46.39, held out 57.08 vs 46.87 | khora spine/{admit,beings,perceive,record}; penelope organs; Panini scripts; habits kept outside (NC) | NO, untracked | yes (chain/story.mjs) |
| safe sieves beside it | with transcript speakers: held out 57.85 vs 57.08, dev 56.20 vs 55.55. WITHOUT speakers, as the chain runs: held out 56.78 vs 57.08, dev 55.37 vs 55.46 | Panini scripts/sieves.mjs, tables/who-passes.json | NO, untracked | wired into Penelope's weigher, switched OFF |
| referent addresses in EOT | 7,965 of 7,986 mentions carried; read back 55.37 vs held 55.46 | janus organs/referents.mjs; clauses.mjs (in no repo) | NO, untracked | yes |
| correction redoes only dependents | 122 tellings; see its entry | khora/janus/penelope/Panini chain | NO, untracked | yes |
| log indexes and binary log | pharos tests 146/146; see entries | pharos | NO, uncommitted, checkout 2 behind | yes (local checkout) |
| language loop in the read | foreign stretches noticed 39 of 39; carried expectation not shown to help | Zenodotus the-fold/{language-loop,pharos-gate}.mjs | NO, uncommitted | yes (local checkout) |
| verb features weighed by counts | Greek test (REUSED) all features 88.3 vs 69.9 | Zenodotus | YES (PR 43) | yes |
| neural parse (Stanza) instead of ours | CoNLL dev 58.28 vs 55.55 | optional by environment | script untracked | only when asked |
Not to be wired (negatives on record): sentence pick from roles; name joins by apposition, name word or sort; kind induction as a name-joining signal. The chat reads none of the who-is-who chain.

## Safe sieves wired into the running chain, measured, switched off (2026-12-03, EXPLORATORY, unofficial stand-in scorer)
- Penelope's weigher reads Panini tables/who-passes.json; what a pass joins is not weighed and its basis on the log is `sieve`. The log carries no speakers, so the passes get none.
- English GUM held-out training documents (20, treebank trees, learned admission and ranker): no passes 57.08 (as recorded before); speaker+exact extent+strict head A 56.78; exact extent alone 57.08; strict head A alone 56.78; both 56.80. Dev (30, our parser, through a copy of the log): 55.46 → 55.37.
- NEGATIVE: the earlier gain does not carry to the running chain. The list is empty (off). Penelope's belief, identity and who-held tests 17/17.

## Take away one cue at a time, 36 languages (2026-12-03, held out once; beliefs-build/cue-test, PREREG aba12066927b3072, cue.py 12da66da71ddfdee)
Subject vs object, two nouns under one verb, UD train -> test, annotation labels, logistic regression over named cues. Chance .50.
Predictions on "drop when one cue is removed": P1 English, Chinese order largest HELD (drop .27, .39). P2 ending > order: Estonian HELD;
Russian, Latin, Finnish DEAD; Turkish-BOUN not eligible. P3 little words largest: Hindi, Persian DEAD. P4 order drop falls as drop of
ending+little rises: HELD, rho -.61, p .0001, 36 languages (relatedness not corrected). By its own rule (P1-P3 mostly die) the remove-one-cue
measure is not to be trusted on roles.
After the fact, no verdict: on clauses with the language's rarer noun order, removing order HELPS (Estonian .83 -> .93, n=91 clauses;
Finnish .55 -> .95, n=21; Latvian .85 -> .91, n=66; Persian .10 -> .70, n=5); endings alone there .84-.95 (Basque, Estonian, Latvian, Finnish,
Latin, Sanskrit). Reading: cues agree in ordinary text, so removal costs little; they separate only in conflict. Needs a fresh preregistered test
(dev splits were not opened by this one). Nothing wired.

## Conflict clauses: which mark carries the role where order is the rarer one (2026-12-03, DEV scored once; cue-test, CONFLICT-PREREG f52f06536b0f257f, conflict.py 645857c939ad0d86)
>=20 conflict dev clauses only: Basque (87), Estonian (82), Latvian (55), Polish (41), Sanskrit (31). All else too few (every particle language).
A without order above chance and better than with: HELD Basque, Estonian, Latvian, Polish; DEAD Sanskrit (.90 -> .94, interval touches 0).
B endings beat little words and agreement: HELD Basque .87, Estonian .90, Latvian .91; DEAD Sanskrit (.89 vs agreement .77), Polish (.79 vs .81).
C real endings beat the same suffixes cut from the lemma: HELD 5/5 (.79-.91 vs .63-.73).
D endings beat word identities: HELD 4/5; DEAD Polish (.79 vs .70).
Shows: on conflict clauses in these five, the inflected ending carries role beyond word identity, and order misleads a reader fitted mostly on
usual order. Not shown: anything for particles, Finnish, Latin, Russian, Turkish. Nothing wired.

## A verb form met only one way was never weighed (2026-12-04, exploratory; rules written before scoring, 2026-12-03)
Cause: `applyPlace` weighed a form against its place only if it was met two ways or more, or never: "chased", seen once as a passive participle, stayed
a participle in a clause with a subject and an object, and the claim was never finite. Change: `wordN` counts every form; Zenodotus weighs any counted
form. Same parser, old table -> new, gold UD test files, paired bootstrap over sentences:
plain finite past read as participle: English GUM 47 -> 26 of 665; PUD 73 -> 49 of 864 (PUD had been read before); EWT 12 -> 12 of 516 (no gain).
passives found: EWT 210 -> 216 of 256; GUM 381 -> 392 of 454; PUD 336 -> 347 of 390; Finnish TDT 450 -> 460 of 496.
all verbal features exact: EWT 3455 -> 3481 of 3751; GUM 3631 -> 3696 of 4064; PUD 2607 -> 2672 of 2985; Finnish 3644 -> 3679 of 3896.
Rebuilding the AFRIKAANS table made it slightly worse (exact 1302 -> 1295 of 1375), so only English and Finnish are rebuilt. With old tables the new
code reads identically (Catalan, Danish, Afrikaans: same counts; no published table counts a word the old rule did not already weigh).
Still wrong: "destroyed", "declined" in plain clauses; "Ben bought ..." (the name read as an auxiliary).

## Our reader on rare-order sentences: it trades who did what (2026-12-03, held out once; beliefs-build/rare-order, PREREG f88d31f4d85687eb, rare.mjs cd278fa8880237b1, reader Zenodotus c49ac464)
loadGrammar + rowsOf, UD dev+test; clause = gold nsubj+obj nouns (English with pronouns); "right" = both args on the verb with own label.
usual -> rare order, right (rare n, traded on rare): Croatian .66->.04 (81, .75); Slovak .52->.02 (50, .80); Belarusian .61->.07 (31, .68);
Slovenian .52->.12 (86, .64); Finnish .36->.00 (36, .72); Georgian .43->.18 (57, .54); Latvian .39->.17 (121, .24); Sanskrit .41->.07 (58, .21);
Turkish(other treebank) .18->.00 (22, .23); English .79->.59 (61, .03).
R1 lower right HELD 10/10; R3 lower label-given-attached HELD 10/10; R2 more trades HELD 7/10 (Sanskrit, English, Turkish dead).
Too few rare clauses: German 13, Persian 9, Russian 18. Gaps: lav san slv bel kat tur parsers read without their training lexicon; fin slk hrv do not.
EXPLORATORY diag (diag.mjs, diag2.mjs): gold case separates subj/obj in nearly all rare clauses. The reader's own case was right for 69/72 Finnish
rare args, yet role right on only 5/51 correctly-cased, correctly-attached args: the parse decision ignores the case it holds. Slavic parsers also
misread case often (Croatian 62/162 other). karakaRows repairs nothing: kāraka counts equal label counts in all 9 languages (it follows deprel).
Stage to fix (Zola): the parser's decision (and Slavic case reading before it). Nothing changed or wired.

## Swap vs removal for role, verdicts (2026-12-03, held out; swap-test, PREREG f3ed46904798a104, ERRATUM-1, ERRATUM-2, reader c49ac464)
Rerun after a crash in H6 (one line); all ten representation scores identical to the crashed run. 7 roles, nomic-embed-text, balanced acc:
swap .274, removal .285, mask .317, mask delta .389, bare .273, wrong slot .266, window .648, gold marks .825, window+swap .616, null97.5 .176.
H1 swap beats others DEAD (-.115 [-.171,-.058] vs mask delta). H2 beats wrong slot DEAD (.008). H3 beats window DEAD (-.374). H4 adds to window DEAD
(-.032 [-.066,.002]). H5 passives no verdict (10 slots). H6 role reversal no verdict (unexchanged .283 <= .5). H7 second filler panel survives.
Swapping is dead with this embedder. Dead end: do not rebuild.

## Same-or-different: ten passage pairs through the whole chain (2026-12-03, EXPLORATORY, my wordings; beliefs-build/same-other)
Two routes: the log (claim keys identical) and kernel/eot-claim-match verdict both ways with relation-defs over local Wiktionary.
log: P0 identical, P1 voice right; 8 "cannot tell", none wrong. matcher: right P0 P1 P2(buy/purchase) P5(roles traded); WRONG P8 ("not same" for
a same pair: reads pay against buy as reversed direction; ignores she=Maria); cannot tell P3 P4 P6 P7 P9. Changing P3's source (P9) moved nothing.
First breaks: P4 and P5 READING ("The dog chased the man": chased tagged passive participle, claim not asserted; "Ben bought ...": Ben tagged AUX);
P2(log) no relation of verbs; P3 P6 P9 nothing relates nouns (physician/doctor, automobile/car, vendor/supplier); P8 matcher's transfer frame.
P7 (unrelated) "cannot tell" is a held state, not an error.

## Rare-order parser fix, Finnish (2026-12-03; rare-fix PREREG; Zenodotus c49ac464 worktree zeno-rare, nothing installed)
V1 case-pair features, V2 balance, V3 both. Chosen on unused Finnish train (4217 sents): V3 (rare nouns .13->.24 of 106; LAS 64.46->64.60).
Held out dev+test (read before by the diagnosis, not used to choose), V0 -> V3: rare nouns both right 3/36 -> 10/36 (+.19 [.08,.33]) F1 HELD;
usual 233 -> 237/423 F2 HELD; LAS 68.22 -> 68.64 F3 HELD; traded .36 -> .25 [-.24, 0]. Croatian confirm: training.

## Plain past read as passive participle: the one-sighting rule (2026-12-03; past-fix PREREG; worktree past-fix/zeno, tables past-fix/tables)
Cause: a verb form met only one way in the table's treebank was never weighed (applyPlace); wordN now counts every form. old -> new:
past finite read as participle: GUM test 47 -> 26/665, PUD 73 -> 49/864 (PUD read before), EWT test 12 -> 12/516 (Q1 dead there).
passives found: GUM 381->392/454, PUD 336->347/390, EWT 210->216/256, Finnish 450->460/496; Danish 44->43/48, Catalan none.
exact verbal features: EWT, GUM, PUD, Finnish up; Danish, Catalan flat; AFRIKAANS DOWN 1302 -> 1295/1375 (Q3 DEAD there): not shippable as is.
Fixes "The dog chased the man", "A storm damaged the roof"; "Ben bought ..." remains (Ben tagged AUX: tagger).
Croatian confirm (trained anew V0, V3; dev+test): rare nouns both right 27/81 -> 31/81 (+.049 [.000,.112]) F1 DEAD by its rule (interval touches 0);
usual 393 -> 388/592 (-.008 [-.030,.013]) F2 held; LAS 76.98 -> 77.20 F3 held; traded -.074 [-.155,-.011]; with pronouns 47 -> 57/156 (+.064 [.020,.115],
no verdict set). Verdict: the fix is shown for Finnish only; Croatian leans the same way and does not confirm. Round closed as agreed (one round). Not installed.

## Find, then judge, for someone (2026-12-03, EXPLORATORY; beliefs-build/judge, PREREG acc081f1a9f1d112 incl. fresh.json 5f20..., AMEND-1/2, judge.mjs 965a8e4dc1df578c)
Verdicts only for a declared perspective and listing what they rest on. Dictionary: same only if each word's meaning SAYS it is the other (parsed
definition roots), else one-way = kind; smell recorded on open slots, decides nothing. Reader: trial past-verb fix.
12 fresh pairs, scored once: expected 4 (F9 for the wrong reason: no claim read), wrong 0; existing matcher expected 5, wrong 0.
J1 no wrong verdict HELD. J2 beat the matcher DEAD. J3 no look-alike called same HELD. J4 perspectives differ HELD (F11 only: begin/start same-if).
Misses: reading ("stole" kept as lemma; "bit" read as a noun in F9; "lent" lemma "loan" with the recipient lost in F5/F6); dictionary one-way only
(inspect->examine, find->locate); rule gap (F4 roles traded between kartṛ and apādāna; the matcher gets it); no tie at all for look-alikes (held open).
Old ten (rules made after seeing them): 3 expected, 1 wrong (P8: any claim pair saying not-same sinks the passage, more than the written rule says);
EXACT's difference on P1 is the passive's "by" counted as "which one": a fault in that question. Not routed through same-for.js: typed gap.

## Three reading faults: "stole", "bit", "lent" (2026-12-03; read-three PREREG; nothing installed): NONE of the three sentences fixed
A (GUM codec given UniMorph morphology + lexicon lemma unlisted by the prior gives way): K1 DEAD (GUM test verb lemma 2817->2817/3019; EWT +4, PUD +1).
U (A + tagger/parser retrained with UniMorph POS list, vs V0 retrained without): K2 DEAD (gold verbs tagged VERB 2787->2805/3019, interval includes 0);
K3 held; K4 DEAD (fresh words: now 14/20, A 16, V0 14, U 15; U loses "The wind blew the tent" (blew as ADP)).
Not predicted: U raises word-class accuracy on all three sets (GUM 22718->22921/24847, PUD 17235->17380/18732) and LAS on GUM +1.2, PUD +1.0.
Why the three remain: "stole" and "lent" need the right lemma (steal, lend) to have been SEEN in GUM train before either rule uses it (priorLemma's
attestation condition and the new rule's) - a lead, not changed after seeing; "bit" stays NOUN even with the list (53 noun sightings, no verb).

## Kinds from content-removed argument slots, 45 treebanks (2026-12-03; sub agent; beliefs-build/kind-ablation/REPORT.md, PREREG + FREEZE; UD syntactic relations as gold, not kārakas)
Project inducer (terrain-induction.js, formerly kindInduction), settings chosen on English/Latvian TRAIN against gold; its own null licensed kinds on dealt-out features.
Dev once: kinds beat shuffles 45/45 (median AMI .124); balanced acc marks .44, position .36, content .28, chance .25. Removing each language's leaned marks costs
more than unleaned ones (+.080 [.028,.118]) - carried by ending languages (+.161, 17/19), not shown for order/adposition/verb-mark; on 27 dev files not read earlier P2, P5 intervals include 0.
Rare order .590 vs position .434. Raw vs lemma suffix DEAD. Cross-language (15 PUD, 105 pairs): excess correspondence gold .293, mark kinds .012, position .114:
P8, P9, P10 DEAD. runs/ holds treebank-derived (some non-commercial) material: not for release.

## The dictionary's lemma where training is silent (2026-12-03; read-four PREREG 6b2ef476323283fb): DEAD END, do not rebuild on UniMorph alone
Rule: VERB/NOUN/ADJ lemma listed by UniMorph for no reading of the form gives way to a listed one. All predictions DEAD. Gold lemma accuracy DOWN on all
four sets and classes: all words GUM 21862->21782/23058, EWT 18421->18341/19908, PUD 16363->16283/17013, CHILDES 38480->38029/46106.
Fresh words 12->17/24 but lost "saw" (noun -> see) and "sheep" (-> shoop). Fixes "lent"->lend; "stole" unchanged (tie steal/steale); "bit" -> lemma bite.
Cause: this prior does not list a base word as a form of itself and carries archaic, slang and phrase entries (come->cum, man->"every man for himself",
red->rede, day->daytrade, mouse/mice reversed against gold). It is not clean enough to overrule a lemma. Nothing installed.

## One pair carried all the way (2026-12-04, EXPLORATORY; beliefs-build/one-pair, PREREG eca160b22cf4024f, ties.tsv af0f1864a1e6a112, judge.mjs 4f107606a90c5508; installed reader)
"The physician purchased an automobile" / "A doctor bought a car". 9/9 cases: cannot tell (only car/automobile open) until W says both "an automobile
is a car" and the reverse; then same for W, not for V; sold -> not same; denial -> not same; nurse, truck, song never same. The nine were designed on
this pair's own traced ties: not a generalisation measure.
New tie BARE (a dictionary meaning has a part, between ; or ,, that is just the other word): on 40 unseen word pairs tied 16/20 same pairs (old
both-ways rule 6) T2 HELD; 1/20 look-alikes (lend/borrow, lend #5 "To borrow") T1 DEAD (old rule ties it too). Conditional on the named meaning.

## New passage pairs through the same path (2026-12-04; new-pairs PREREG 3744b07fac7f39e3, pairs 1f013b1b7fe9e362, rules one-pair judge 4f107606a90c5508 unchanged; installed reader)
20 pairs written before lookup. OPEN and TAKER: expected 5/20, wrong 0. Without the BARE tie: also 5, wrong 0. Existing matcher: expected 7, wrong 1 (N20 future "same").
N1 no wrong verdict HELD; N2 beat matcher DEAD; N3 BARE adds a passage DEAD. One of the 5 (N17) hollow: no claim read.
8 of 20 pairs had a side with NO asserted claim (N6 7 10 11 17 18 19 20): reading is the block. BARE never reached a deciding slot.
Diagnostic after scoring: of the 11 claimless sides, 10 are a plain past read as participle by the installed reader (the 11th is "will land").
The trial past-verb fix (not installed) reads 8 of those 10 finite; "destroyed", "declined" remain. Its code is inert with old tables (wordN there
holds only forms already weighed), so it can ship with new tables for English/Finnish only and leave Afrikaans as it is.

## 20 new pairs, reread with the past-verb fix; natural logic; steps in the cube (2026-12-04, EXPLORATORY; new-pairs/judge-cube.mjs, runs-pastfix)
Owner: "zoom out, what would fix this ... prior art ... put them in the cube". Claimless pairs 8 -> 3 (left: destroyed, declined, will land).
Expected 6/20 (was 5), wrong 0; matcher 7, wrong 1. Natural logic (MacCartney & Manning 2007): a one-way dictionary tie in plain affirmed slots now
says which side entails which (shut->close, sparrow->bird, rose->flower) instead of only "cannot tell". Each verdict per perspective written to the
pair's log as sameness_proposed DEF·Figure -> sameness_test EVA·Figure -> sameness_state REC·Figure (Penelope's belief convention), writer panini.
Rules written after the first scoring of these pairs: not a fresh measure.

## WordNet as a second giver (2026-12-04, EXPLORATORY, reused pairs; beliefs-build/wordnet/ties.py, new-pairs/judge-wn.mjs)
Local Princeton WordNet 3.0 (nltk_data zip, no download). Same synset -> same under that sense; antonym -> opposite (natural-logic negation, not same);
hypernym path <=3 -> one way. Siblings under one hypernym NOT used as opposite (teenager/youth and tourist/visitor are siblings there).
20 new pairs with the past-verb fix: expected 9/20 (was 6), wrong 0; existing matcher 7, wrong 1. New: N3 shut/close, N14 prize/award + denial,
N19 uncle/aunt opposite. author/writer, prize/award, singer/vocalist, complete/finish tied; novel->book, cow->cattle one way.
Seen-pair caveat: rules added after these pairs were scored twice. Fresh pairs needed.

## SICK, 500 test pairs, scored once (2026-12-04; beliefs-build/sick500, PREREG 0a22f80bc5776e2d, gold 19de813b7482a886; trial past-verb reader, judge-wn)
First use of SICK (CC BY-NC-SA, test only). 500 judged, 5 with a side unread. TAKER perspective, A->B:
ours: ENTAILMENT 69 answered, 78.3% right; CONTRADICTION 29 answered, 62.1% right; rest abstain (402).
existing matcher: ENTAILMENT 54 at 83.3%; CONTRADICTION 56 at 83.9%. word-subset baseline: ENTAILMENT 46 at 65.2%. Base rates .282 / .148.
S1 HELD (+.41 to +.59 over base), S2 HELD, S3 HELD (ours minus words [-.036, .298]). The matcher answers more and is more often right on contradiction.
After scoring: of 11 wrong CONTRADICTION answers, 9 are opposite fillers or verbs on INDEFINITE referents that SICK calls
NEUTRAL: "not same" there is right for same/other, wrong as contradiction (our mapping, not the judge). 1 real reading fault: in two reordered coordinated
subjects the first conjunct is taken as the whole subject. Next: mapping by definiteness; read coordination as a set.

## Penelope: what a belief holds under (2026-12-04; penelope/organs/atms.mjs + atms.test.mjs, uncommitted, not wired)
Assumption-based TMS written from de Kleer 1986 (no code copied; no maintained library exists). Labels = minimal consistent assumption sets; nogoods
from contradictions; holds(node, perspective) names the set it rests on, missing() says what a person lacks. From the log: each standing saying is an
assumption, inferences justify, affirm+deny of a key is a nogood, retractions support nothing. 6 tests pass (textbook cases, physician/doctor for W
and not V, log adapter); other organ tests 29 pass, 0 fail, 1 not run. Next: Penelope's consider()/standingOf() read their states from it.

## SICK fresh 500: our parser vs Stanza (2026-12-04; sick500 PREREG-2 c6ba1f641b546f02, gold2 ba02036e55aa52f5, ERRATUM-2; scored once)
Same chain and judge; "a X"/"a Y" opposites scored as not-entailment (fixed before). Sides unread: ours 10, Stanza 0 (P2 held).
ours: answered 115, right 96 (83.5%). Stanza: answered 122, right 104 (85.2%); P1 HELD (more answers, rate diff [-.024, .058]).
Old matcher (its own reader, the same in both arms): 133 answered, 105 right (78.9%). Ours-then-matcher: Stanza 190 answered, 148 right (77.9%)
vs matcher alone 105: P3 HELD. Reading Stanza adds a little (+8 right); combining the judge with the old matcher adds most (+43 right over the matcher).

## Definition ties: "is the same as" vs "is a kind of" (2026-12-04, EXPLORATORY, seen material; new-pairs/judge-wn.mjs, before: judge-wn.before.mjs)
A definition alternative (split on ";" only) is read by the reader: the word at its head (or an alternative joined to it) with nothing hanging on it
says SAME; at the head with modifiers says KIND (one way); a WordNet same outranks a one-way definition reading. Fixes "man #15 A person, usually
male, ..." being read as same. Word pairs (40 + 4): same pairs tied same 18/22 (2 now one-way: present/gift, inspect/examine), look-alikes tied same
1/20 (lend/borrow, unchanged), one-way on look-alikes 2 (give/take, ask/answer: both wrong). 20 new pairs: 8 expected (was 9), 0 wrong; N3 guard/
sentry now "the second implies the first" (sentry #1 "A guard, particularly on duty ..."): more exact than the earlier "same". "Rests on" now names
the reader the log recorded for each pair.
Penelope wired (same day): beliefs.mjs judge() now reads from the ATMS (each source's latest saying an assumption; affirm+deny a nogood; "drop each
source" = perspectives trusting all others). Adds `under` (the claim's label: minimal source sets) and holdsFor(entries, key, sources) with missing().
Unchanged behaviour shown: beliefs tests 7/7 before and after; all Penelope organ tests 29 pass, 0 fail; the old ACCEPT.md case runner gives
identical PASS/FAIL lines before and after (3 of 12 both times: that runner's low score predates this and comes from its reader, not Penelope).

## Who is who by activation, ACT-R's retrieval rule (2026-12-04, EXPLORATORY; Panini/scripts/act-eval.mjs, uncommitted): NO GAIN
Activation = base level (recency and frequency of a being's mentions, d = 0.5 typed, ACT-R's standard) + spreading from the anaphor's cues (sex,
role), S taken as ln(pool size). Rank handed to the learned ranker as clues. CorefUD English GUM, same split as word-knowledge-eval:
held out: CoNLL 57.08 -> 56.93, third person 431 -> 425 of 716, he/she 132 -> 132 of 175. dev (reused): 55.55 -> 55.75, 511 -> 519 of 1022,
he/she 172 -> 177 of 295. 13 short passages: identical to plain (2 right); the clerk story still joins She to council.
Reading: recency already sits in the ranker's own clues; the cue that would help ("she" wants a female being) is silent for most names and nouns,
so spreading has nothing to spread. Activation does not supply knowledge the givers lack. Not wired.

## Map: case marks -> kārakas -> cube cells, Ancient Greek and English (2026-12-04, sub agent, read-only; spot-checked)
Live labeller karaka-total.mjs (KT). Cases reach the cube only as FEATURE cells (kernel/cube.js CELL_OF_GRAMMAR: Nom SEG·Figure, Acc CON·Figure,
Gen CON·Pattern, Dat CON·Ground, Voc SIG·Ground; called "measured" there but the cited source says "declared theory"); arcs take cells from the UD
relation (universal-grammar.js); prepositions are CON·Pattern markers. NO code maps a kāraka to a cell. Greek: all ties hand-written; preposition
roles keyed by lemma ignoring case (μετά, διά, ὑπό wrong for some cases); Greek passive subjects come out kartṛ (parser lacks subtypes); genitive
of agent/time/object and instrumental/locative dative are gaps. English: KT plus opt-in panini-roles.mjs; agent/object genitive of a noun made from
a verb (2.3.65) implemented nowhere. Four other duplicate case->kāraka tables disagree in places (karaka-map.mjs reads passive "he" as kartṛ).
Unmerged branch vibhakti-slot (c5d56166) adds marker|Case keys from Wiktionary, unscored. No gold kāraka roles held for either language.

## One role table, learned, English (2026-12-04; beliefs-build/roles-gold, learn.mjs frozen before test; gold UD trees, roles step only)
Gold: Universal PropBank 1.0 English EWT (human), mapped ARG0 kartṛ, ARG1 karman, TMP kāla, LOC adhikaraṇa, CAU hetu, PRP/PNC prayojana; arguments
hanging on their predicate. Active subjects set apart: Pāṇini makes them kartṛ (svatantra) whatever PropBank says (PropBank calls 399 of 1496 test ones
ARG1). Table = mark (relation | marker word | case | word class | voice | predicate class) -> kāraka, majority from train, backed off only where unseen.
TEST, scored once: live karaka-total 1857/2856 (65.0%) -> learned table 2526/2856 (88.4%). karman 77 -> 95%, kāla 35 -> 86%, kartṛ (passive agents
etc.) 11 -> 73%, hetu 58 -> 72%, prayojana 38 -> 39%; adhikaraṇa WORSE 76 -> 64% (the table cannot tell time from place under "in": the live
labeller's WordNet time nouns did). Next: the noun's kind (time/place) as part of the mark; then into the vibhakti slot (PR 42); then remove duplicates.
Then (dev only; test already used once): the noun's kind from WordNet lexicographer files (time / place / thing) added as part of the mark
(learn-kind.mjs): dev 88.2 -> 90.8% (live 67.6%); kāla 95.5%, prayojana 76%, adhikaraṇa 68% (live 72%), kartṛ 64%.
Wired (same day; branch role-table in worktree beliefs-build/zeno-roles = PR 42 vibhakti-slot + origin/main acd1941d; uncommitted): karaka-total.mjs
asks the learned table (roles-<stem>.json + noun-kinds-<stem>.json, priors) first for a predicate's arguments, never a subject (voice and Pāṇini decide
those), under a noun only when train shows that noun heading a frame (1050 action nouns: Pāṇini 2.3.65, learned); "defer" falls through to the rules.
Dev through the wired labeller: 67.6% -> 85.0% (table alone deferring 86.3%). Earlier test 88.4% was an earlier table (test now seen). The table's
majority over "defer" brought the true-ARG-other claims to 443/2363 wrong-class claims on dev.
karaka-total tests: no table 11/11; with table 8/11 (two only change the reported route, same role; "died of hunger" table says karman, the hand test
wants it undecided). Removed: karaka-sniffer.mjs and phasepost-sniffer.mjs (+ tests; nothing imported them). karaka-map.mjs STAYS: nest-from-read.js
and row-recovery.js import it (its passive-"he" bug remains). ud-parser.js CASE_KARAKA stays (trained parsers depend on it).
FOUND: PR 42 itself, merged with current main, breaks 3 speech/quotation tests (quote-frames, speech-frames) that pass on main; not yet traced.
Verb in the mark (same day; roles-gold/learn-wb.mjs): keys add verb|relation|marker(|kind); distributions smoothed general -> specific by Witten-Bell
(as feature-place.js; nothing typed), an adverb's own lemma most specific. Dev 86.3 -> 89.0% (marks-only in-sample ceiling was 89.2%); test (seen
before, not fresh) 88.7%; wrong claims on non-mapped roles 443 -> 312 (dev). Not yet wired (zeno-roles still has the verbless table).
ARG2-4 still unscored: 1032 verb+argument pairs in train (be.ARG2 4809 = predicate attribute, not a kāraka; go.ARG4 destination; tell/give/send ARG2
recipient; put ARG2 place; use ARG2 purpose). Mapping them needs each frame's thematic roles: PropBank frame files (VerbNet links), not downloaded.
Numbered roles through PropBank frames (same day; benchmarks/propbank-frames, CC BY-SA 4.0, 11,197 rolesets; roles-gold/learn-frames.mjs,
vn-karaka.json = a DECLARED 18-entry map VerbNet role -> kāraka by Pāṇini's definitions, typed by Claude, giver named; experiencer, attribute, result,
goal and others left out). ARG2-5 now scored where the frame's VerbNet role maps. Dev: 3259 arguments, live 64.9% -> table 88.1%; sampradāna 69%
(live 53), apādāna 63% (60), adhikaraṇa incl. destinations 80% (52), karaṇa 5 cases only. Test printed alongside (seen before for the old roles;
numbered roles first scored here).
Wired the frame-aware table (verb + marks, Witten-Bell general->specific) into karaka-total on branch role-table (uncommitted). Through REAL parses,
dev (3259 arguments; right = hung on its predicate AND gold kāraka; roles-gold/parse-eval.mjs):
              old labeller   learned table   attached to the right predicate
 gold trees   64.9%          86.9%           100%
 our parser   48.5%          64.3%           78.5%
 Stanza       55.6%          74.9%           88.2%
The table adds ~16-20 points whichever parser reads; the parser caps it (ours loses 21.5 points of arguments to attachment, Stanza 11.8).
Same day: (1) Stanza made the story chain's default English reader (Panini chain/story.mjs, local, uncommitted): not configured -> a refusal that
says how; PARSER=ours opts out. Checked on the clerk story: runs, codec on the record "stanza-gum:3beec5e81673cd10"; "She" still joins the council.
(2) The 3 "PR 42 breaks" speech/quotation tests are NOT PR 42: they fail on untouched origin/main acd1941d too whenever janus/penelope siblings sit
beside the checkout (48 tests, 3 fail); the earlier comparison copy had no siblings, so they were skipped (37 tests, 0 fail). Pre-existing, untraced.
Same day: local janus (beliefs-build/janus) fast-forwarded to origin/main 00a9138 (link writer); its 8 local changes untouched. The reading gate
(zeno-roles native/the-fold/pharos-gate.mjs) now builds kāraka edges FROM THE EOT RECORDS (the labeller's arcs, with the route), not from the
reader's own parse; its private role rules ("to"/"from", re-attachment) removed; no roles on any arc is a named gap. Clerk story with Stanza: 8
karaka entries (SYN·Pattern) now on the reader log (were 0). Pronoun bindings still 0 when the caller hands in its own rows (untraced). Gate tests:
pharos-roles 7/7; antistrauss-pharos and pharos-reading each fail 1 test, the same ones that fail on untouched main.

## Merged to main (2026-12-04)
Penelope assumption sets: penelope PR 30. Stanza the default English reader: Panini PR 3. Learned role table: Zenodotus PR 48, its data PR 49.

## Sameness for someone, on main (2026-12-04; chain/same.mjs + janus organs/word-ties.mjs + penelope organs/asker.mjs, sameness.mjs)
Ported from the local experiment (judging rules unchanged; smell nearness dropped from the printout). Run end to end from these branches, Stanza reading
the passages, on one seen pair: nobody's say gives "same (if)" on three ties; an asker who accepted them gets "same", one who trusts them too; refusing the
doctor ties moves both to "cannot tell"; a person who refuses the car tie gets "cannot tell" until their own two car sentences are read. All in the pharos.
Gaps: dictionary definitions are parsed with our GUM codec while passages are read with Stanza; opposites, kind-of, converses are not per person; English only.

## Languages that never write the indicative (2026-12-05; EXPLORATORY; branch mood-marking, with janus unmarked-mood)

janus counted a main clause as asserted only with Mood=Ind, so in languages whose annotation never writes it nothing was ever asserted, gold trees included. `reading/mood-marking.mjs` lists them from the treebanks (releasable licences only; one sighting of Mood=Ind keeps a language out): 84 measured, 24 listed (`tables/mood-marking.json`). With the table, on up to 60 treebank sentences per language (dev, or test where no dev; exploratory, no preregistration), main clauses asserted from GOLD trees went from 0 to between 20 and 59 in the 23 listed languages that have a parser; English, German, Spanish, Finnish unchanged; claim match unchanged everywhere. Korean is NOT listed: Korean-PUD writes the mark, Korean-Kaist (the parser's treebank) never does, so Korean still asserts nothing. Limits: a command written with no mood mark counts as asserted; questions are not told apart here (that is the act of the message); there is no gold "asserted" label, so this is coverage, not accuracy.

## Reading across languages: where it stands and how fixes are judged (2026-12-05; all EXPLORATORY, one run unless said)

Read before building a capacity, a table or a test for another language.

**State of the chat's reading (UD gold trees as the answer).**
- Claims (predicate, polarity, doer, thing) matched on 200 sentences: chat reader EWT dev 64%, PUD 62%; the Stanza path 72%, 77%.
- Past verbs read as passive: cause was configuration, not code: the reader had no `ud-featctx-eng` table. Given it (`FOLD_FEATCTX_DIR`): EWT dev / PUD 7.4 / 15.1% -> 1.1 / 2.9%. With every table installed, Kazakh got worse (1.2 -> 6.2%), so only eng and fin were turned on.
- 242 treebank languages tried: 78 parse; median claims matched 47%. Of the 78, all nine kārakas are ever assigned (gold trees) in 4: English, Chinese, Ancient Greek, Sanskrit. Coverage, not accuracy.
- The chat's own claim comparisons matched words, not referent addresses; the speech gate passed a false claim about one of two same-named people. Fixed in the chat's working copy, not committed at the time of writing.

**Role tables for other languages** (`build-vibhakti` over Wiktionary definitions of a treebank's own `case`/`mark` adpositions; `build-noun-kinds` from the Open Multilingual Wordnet; Zenodotus PR 51).
- Spanish gold trees: participants of unknown role AnCora 30 -> 12%, PUD 34 -> 15%; 9 of 13 sampled roles acceptable (one reader's judgement). Time nouns moved 51 phrases place -> time.
- Japanese by the same route: 2 of 7 sampled acceptable. The definitions describe grammar and do not translate.
- The Wiktionary REST service refuses a few dozen requests in a row (429, or a reset). Stop; do not push on.

**Finding what needs work** (`reading/slot-surprise.mjs`: our EOT grammar's slots; predictions written before each run).
- Surprise alone ranks lexical choice (which subordinator, article, tense). It is not competency.
- Surprise x consequence, and left-undecided x consequence, put the role slot first or second in Spanish and Japanese. (The undecided count includes the reader's own "unknown role": partly by construction.)
- Single-slot probes miss locks. Japanese states nothing: filling Mood alone closed 0 of 82, VerbForm alone 0, both 82. A pair probe found exactly that pair on held-back sentences; every other pair 0.
- A slot the reader ignores scores no consequence however much it holds (Japanese particles). "Held but unused" ranks them first in Japanese, 4th in Spanish, and also ranks word class high: not specific.
- SPENT: sentences with index ending 9 of ja_pud and es_ancora-ud-train were read once for this. Do not call them held out again.

**Judging a fix** (the part that failed first).
- Closing the loop once on Indonesian kept nothing: the only check (gold `obl:tmod`/`obl:agent`, 75 phrases) could not move, because the reader already read all it could see. Check that a check can change before trying a fix.
- Never admit a fix for leaving less unknown: a wrong table does that too.
- `reading/translated-grade.mjs`: roles on obliques against the same PUD sentences in English. Misaligned pairing scores far lower, so it sees something. "The whole table beats 20 scrambles" ADMITTED the Japanese table judged mostly wrong: too low a bar. DEAD as an admission rule.
- `reading/marker-bar.mjs`: judge each marker on half the pairs (better than removed, no other single role better, above the 95th percentile of misaligned pairs), test on the other half. Four predictions written first, all held:

| PUD, test half | none F1 | whole table precision / F1 | kept markers precision / F1 | kept |
|---|---|---|---|---|
| Spanish | .021 | .39 / .41 | .45 / .43 | 6 of 13 |
| Japanese | .000 | .33 / .28 | .48 / .29 | 3 of 10 |
| Indonesian | .150 | .47 / .47 | .52 / .48 | 7 of 16 |
| Italian (table built for this run) | .000 | .42 / .43 | .46 / .44 | 9 of 14 |

  Planted wrong entries were rejected 253 of 261 times, others 163 of 269. Kept in Japanese: から, で, まで; the quotative と, which the whole table read as "with", was rejected. Precision against English is still about one half; the bar is strict and costs recall. One fix after the first run, before judging the predictions: the grader had been dropping a language's shipped marker table (erratum, Indonesian "none" .000 -> .150).

**Not done.** No loop proposes its own moves: which fixes belong to which gap is declared by hand. Where there is no translation and no gold, a slot has no check: leave it a typed gap. "Time or place" is not a slot of the EOT grammar; it hides inside the role choice. Nothing above was installed from the marker bar.

## Learning marker roles straight from translations (`reading/marker-project.mjs`; 2026-12-05; EXPLORATORY; rules stamped before the run)

One role per adposition, chosen on half the PUD pairs against the English reading, kept only past the marker bar, tested on the other half. No dictionary.

| PUD test half | no table F1 | learned precision / F1 | kept markers | judged dictionary table F1 |
|---|---|---|---|---|
| French | .000 | .41 / .41 | 11 of 28 | |
| German | .075 | .38 / .40 | 13 of 38 | |
| Swedish | .000 | .55 / .46 | 13 of 37 | |
| Portuguese | .000 | .43 / .45 | 5 of 7 | |
| Russian | .203 | .18 / .21 | 2 of 38 | |
| Spanish (reused) | .021 | .36 / .42 | 9 of 21 | .43 |
| Japanese (reused) | .000 | .30 / .34 | 4 of 19 | .29 |
| Indonesian (reused) | .150 | .55 / .52 | 14 of 34 | .48 |
| Italian (reused) | .000 | .37 / .40 | 8 of 29 | .44 |

- Predictions: learned beats no table where ten or more markers were learned: HELD. Precision above .45 in three of five new languages: FAILED (one). Beats the judged dictionary table on the reused four: FAILED (two of four). At least 12 of 20 sampled roles acceptable (one reader's judgement): FAILED, French 7, Spanish 7.
- Why it fails when read: one role per marker cannot say "in April" and "in Romania" (time read as place, the commonest error); idioms and verb-governed adpositions get a place; English "according to" teaches a recipient. Agreement with English is far above what reading the roles shows.
- DEAD as it stands: one role per marker learned by agreement. Not installed. Next that might move it: the role learned per (marker, kind of noun), with kinds from the Open Multilingual Wordnet, on languages not yet read.

## Epoch apart from place, and aspect as a first trace of durée (2026-12-05; EXPLORATORY; predictions stamped before)

Wording (owner): not "time". EPOCH is the dated stretch a thing happened in (ground, beside place). DURÉE is the lived unfolding (not a participant, so not a kāraka).
Idea tested: the role is "setting"; whether it is an epoch is the KIND of the noun, not something the marker decides. Gold `obl:tmod`, all subtypes hidden;
learned on train, scored on dev+test; balanced accuracy. Nouns: Open Multilingual Wordnet, filed strictly most under noun.time.

| epoch against every other oblique | gold epochs | marker alone | noun kind alone | noun where filed, else marker |
|---|---|---|---|---|
| Danish DDT | 30 of 1312 | .91 | .65 | .89 |
| Indonesian GSD | 129 of 1397 | .95 | .87 | .93 |

- P1 (noun beats marker) FAILED in both. Epoch against place could not be run (Danish has 4 gold places in dev+test; Indonesian none).
- The gold cannot test the idea well: `obl:tmod` is tied to the form by annotation habit (Danish: 29 of 30 are bare phrases; Indonesian: 126 of 129 take *pada*). So the marker "knows". A test needs gold that labels epoch and place by meaning, over the same markers. DEAD as a test: `obl:tmod` for marker-versus-noun.
- P2 (noun-then-marker no worse than noun) held. P3 (under 70% of oblique head nouns filed in the wordnet in at least half the languages) held: Danish 52%, Indonesian 76%.
- Aspect (a first trace of how one action unfolds, nothing across sentences): the reader's aspect matches gold on at least 80% of aligned verbs in 10 of 15 aspect-marking languages (Slovenian 94% ... Russian 59%), 80 sentences each. P4 held. In several of these aspect is a property of the verb itself, so this is largely dictionary knowledge.
- Not built: anything that reads durée that changes what follows.

## Smelling epoch from place by meaning (2026-12-05; EXPLORATORY; predictions stamped before)

Smell = nearness of a local embedding (nomic-embed-text) of the bare noun to the average of wordnet-filed time nouns against place nouns. It only nominates.

| held-out wordnet nouns, balanced accuracy | English | Spanish | Indonesian | Japanese | Italian | Danish |
|---|---|---|---|---|---|---|
| smell | .94 | .80 | .74 | .70 | .70 | .60 |
| kinds shuffled | .47 | .50 | .52 | .70 | .42 | .59 |

- P1 (.75 for English and Spanish) HELD. P3 (English highest) HELD. P2 (every shuffle under .65) FAILED: Japanese real equals shuffled, Danish nearly so: no signal there with this model.
- Same preposition, Spanish "en" (AnCora train and PUD; dev/test not on disk, a change from the prediction), read by one reader: 8 of 20 epoch nominations and 11 of 20 place nominations right. P4 (14 of 20 each) FAILED.
- Why: two choices only, so everything that is neither ("en parte", "en respuesta", "en broma") is pushed into one; 1402 of 2064 smelled as epoch. The bare noun cannot hear the idiom. Not tried: a "neither" side; smelling the whole phrase.

## Smelling the whole phrase, with a third answer "neither" (2026-12-05; EXPLORATORY; predictions stamped, labels made and stamped before any guess)

Spanish phrases headed by a noun under "en" (AnCora train, sentences not read before), 60 at random, labelled epoch / place / neither by one reader first.
Averages learned from other sentences of the same bank, each phrase taking its noun's wordnet filing (no hand labels in training).

| guesser | right of 60 | epoch found | place found | neither found |
|---|---|---|---|---|
| always "neither" | 34 | 0/13 | 0/13 | 34/34 |
| bare noun smell (averages from only 31 nouns a kind: weak footing) | 36 | 7/13 | 10/13 | 19/34 |
| wordnet filing of the noun | 42 | 6/13 | 3/13 | 33/34 |
| whole phrase smell (175 phrases a kind) | 50 | 10/13 | 12/13 | 28/34 |

- All four predictions HELD (phrase beats noun smell; beats wordnet; at least 36 of 60; finds at least half of "neither").
- Misses seen: a bare year (en 1897) smelled "neither"; events used as settings (en la guerra, en la etapa) smelled place.
- One language, one sample of 60, one labeller who also built the test. Smell nominates; it is not wired in and decides nothing.

## Phrase smell beyond Spanish: DID NOT HOLD (2026-12-05; EXPLORATORY; predictions stamped; labels stamped before any guess)

Same method. French-GSD is not on disk and French-FTB's text is blanked, so Portuguese (CINTIL train, "em") replaced French before anything was drawn; Italian (ISDT train, "in"). 60 phrases each, one labeller. Erratum: the first scoring run learned nothing (a variable overwrote the wordnet map); fixed, labels unchanged.

| right of 60 | always neither | noun smell | whole-phrase smell | wordnet filing of the noun |
|---|---|---|---|---|
| Portuguese | 47 | 32 | 38 | 56 |
| Italian | 43 | 27 | 43 | 46 |
| Spanish (previous run) | 34 | 36 | 50 | 42 |

- P1 (phrase smell beats wordnet) FAILED in both. P2 (at least 36 and beats always-neither) FAILED. P3 (finds half of "neither") held. P4 (beats noun smell) held.
- The Spanish win does not generalize. Where most phrases are neither (47 and 43 of 60, against 34 in the Spanish draw), the cautious wordnet is hard to beat.
- Averages stood on less here (105 and 131 phrases a kind, 175 in Spanish); whether that is the cause was not tested.

## A clause under "shall" can be claimed by janus too (2026-12-14; EXPLORATORY; branch claude/helper-mood, with janus claude/helper-mood)

janus asserted a clause only with Mood=Ind, and the English treebanks write no mood on any modal, so nothing under "shall", "must", "will" was ever asserted: none could be matched or contradicted. `grammar-ud` already asserted them and held back the pack's hedges ("may might could would"). `reading/helper-mood.mjs` counts the helpers that never carry a mood (60 languages write the indicative; 5 have one: eng mar pcm sin tat; only eng has a pack) and marks each from the pack; `tables/helper-mood.json`; janus reads it and asserts under a non-hedge. The count uses the treebanks that regenerate `mood-marking.json` byte for byte.

Stamp: Panini base 66b4371, janus base fbcb77d, Zenodotus f8ab7876, English parser sha256[:16] 123043199b65bdd5.
- 17 wordings written for this, each pair compared by janus clause key and polarity: 8 as expected before, 15 after. "may"/"might"/"would" flips stay unflagged; "shall X" is not "X".
- English UDHR, cut into the reader's 102 sentences: sentences with an asserted clause 47 -> 63, none lost.
- Tests: janus 34 -> 42 pass (the one failure needs kin-lexicon.json, as before); Panini's suite 61 -> 63 pass, same 7 failures (one location-dependent test run on its own with janus/priors linked); the-fold's eot-claims tests 12/12 with the table unset and set.
- NEGATIVE: a contradiction by the subject is still missed ("No officer shall enter" / "An officer shall enter": the determiner stays in the key while it flips the polarity). Falsifier: that pair read `contradicts`.
- NEGATIVE, upstream: the parser reads "The city provides water." as a noun phrase, so no clause.
- DOWNSTREAM, not measured live: penelope counts asserted clauses as testimony. In UD_English-EWT gold, main clauses under a non-hedge modal are 1,226 against 9,049 indicative (+13.5%). Nothing changes until FOLD_HELPER_MOOD is set.
- TYPED GAP: mar, pcm, sin, tat have such helpers and no pack; left unasserted (`hedges_unread`). "can" and "will" are claims because the pack does not list them as hedges; that list is declared, not measured.

- NEGATIVE, found on the source itself, not caused by this change: the slavery article still matches no fragment of itself. The parser hangs the second "slavery" on the first clause across the semicolon, and janus reads a parataxis clause as part of the clause before it, unasserted. Falsifier: "No one shall be held in slavery or servitude." read `same` against the whole sentence.

## Summary as parthood: cutting a claim, and naming a whole (2026-12-14; EXPLORATORY; branch claude/summary-mereology, with janus)

janus `parthood.mjs`: a span is a part of a source when its claim tree is the source's with branches cut and nothing added. A cut is judged: unsafe under a denial or inside a total quantifier (it claims more), for an adverbial clause (a condition cannot be told from a reason), and for naming a whole that gathers cut parts. The pack's new `both` / `either` say which words join a set. Claim keys are unchanged (208 clauses, byte for byte).

- 20 wordings written for this: 14 as expected, none called a summary that should not be. All 6 misses were the parser, not the relation: it reads "The library lends films." and "The city repairs roads." as noun phrases. Reworded in the past tense, 3 of 6; the other 3 are two more parser misreads and a part-level contradiction that is not built.
- NEGATIVE, upstream: the UD-EWT parser tags "The school closes." NOUN NOUN, in `grammar-ud` too; `ud-featctx-eng` does not change it. Falsifier: "closes" tagged VERB.
- Ties (`reading/part-whole-givers.py`): WordNet 3.0 gives 100,026 lemma pairs, the hyperlexicon's Wiktionary holo/mero 1,286 more (101,312 in all). Between lemmas, not senses ("member" is also part of a body), so a tie is evidence only.
- NEGATIVE, corpus (`reading/part-whole.mjs`; encyclopedic and textbook texts, 93 files, 918,286 tokens): 280 path shapes beat 999 reshufflings (0.35 expected by chance), but of 14,887 pairs they found only 12 are held-back seed pairs (rate 0.0008 against 0.0004 for any two nearby nouns, 2x). A sample reads as relatedness, not parthood (law/nature, woman/man, conclusion/premise). Not used. Falsifier: a held-back rate that makes the pairs usable as ties.

## A verb read as a noun: "The school closes." (2026-12-14; EXPLORATORY; branch claude/tagger-predicate)

`reading/tagger-noun-verb.mjs` scores a tagger on a treebank's own tokens. Held out: dev = EWT dev + GUM dev + PUD (4,576 sentences); EWT test (2,077). Stamp: Panini 66b4371, released parser sha256[:16] 123043199b65bdd5, lexicon f6741a37aea662e9; local UD copies.

| model | 3rd-sing present read as noun, dev / test | after a common noun | predicate invented where gold has none | UPOS |
|---|---|---|---|---|
| released | 13.3% / 10.0% | 32.5% / 25.0% | 25 of 770 / 16 of 662 | 95.1 / 94.9 |
| + 20k silver sentences + clusters (6 December, no lexicon) | 7.6% / 5.8% | 17.2% / 13.9% | 16 / 12 | 95.9 / 95.2 |
| + 100k silver (6 December) | 6.8% / 5.8% | 17.2% / 11.1% | 23 / 22 | 96.1 / 94.7 |
| tagger only: 20k silver + clusters + lexicon | 6.7% / 5.3% | 12.7% / 13.9% | 15 / 12 | 96.2 / 95.3 |

- Stage: the tagger, from its training data. Finite past is under 1%; the failure is the -s verb. After a pronoun it is 1.9%, after a common noun 32.5%. In EWT train, an s-word the lexicon allows as a verb, right after a common noun, is NOUN 737 times and VERB or AUX 373. A lexicon entry of "V" alone is outweighed by the ending and the full stop.
- `tagWithPredicate` (2026-11-20) already targets this. Only the-fold's reading path calls it, it needs a word after the verb (so not "The school closes."), and on EWT dev it invents a predicate in 56 of 549 verbless sentences.
- NEGATIVE: two tagger features (a verb already tagged; a later word the lexicon allows as one) did not help. Plain EWT: dev 14.6 -> 13.7%, test 9.5 -> 11.1%. With silver + clusters + lexicon: dev 6.7 -> 8.9%, test 5.3% both. Not kept. Falsifier: a lower rate on both splits.
- NEGATIVE: the silver + clusters model is not a full fix. "The city repairs roads." is still four-square noun, and it newly reads "feeds" as a noun in "The school feeds pupils and teachers.".
- NOT RELEASED, the owner's call: a silver model needs a licence check (Stanza-labelled sentences; clusters of Stanza's word vectors) and a new pinned priors asset. Any number under it is a new reader stamp. The EWT train on this machine (fa6b2c9fc048273e) is not the file the released model records (d68e06122a702464).

## Word neighbourhoods as a smell for verbs, and the released parser with a new tagger (2026-12-14; EXPLORATORY; branch claude/tagger-predicate)

Neighbourhoods: left and right neighbour counts from 24M tokens of corpus text (first-person voices first; no court, penal or non-commercial source), PPMI, rank-100 SVD, spherical k-means at 64 and 512. Tagger trained on EWT train plus 34,059 sentences (marginalized and global-south voices two to one; no court, penal or non-commercial source) labelled by Stanza's gum models, with the lexicon and these neighbourhoods. Stamp: training file 8b547d36514e8ce1, neighbourhoods aa2becf8db08a6ea, hybrid 79c0d2d9345c823b, released 123043199b65bdd5.

| held out | released | full retrain | released parser + new tagger |
|---|---|---|---|
| 3rd-sing present read as noun, dev / EWT test | 13.3% / 10.0% | 6.7% / 5.3% | 6.7% / 5.3% |
| predicate invented where gold has none, dev / test | 25 / 16 | 22 / 20 | 22 / 20 |
| UPOS, EWT test | 94.9% | 95.4% | 95.4% |
| head and relation right, EWT test / GUM dev | 81.5% / 78.7% | 80.4% / 80.7% | 82.1% / 80.5% |

- NEGATIVE: retraining the whole parser on the added sentences attaches words worse on EWT test than the released parser. Their heads are Stanza's, in GUM's conventions. Falsifier: a full retrain matching the released score.
- NEGATIVE: "The city repairs roads." is still four nouns; in this text "repairs" is mostly a noun. On EWT test the new tagger invents a predicate in 4 more verbless sentences.
- NOT RELEASED, the owner's call: the Stanza labels (a model trained on a non-commercial treebank), and a new pinned priors asset.
- The combination was chosen after seeing the full retrain's EWT test score, so its EWT test figure is not a one-time test. Attachment on two sets not looked at before the choice (head and relation right, released to hybrid): EWT dev 80.7% to 81.6%, PUD test 81.3% to 82.9%.

## The row labels measured: a role board, role tables for Spanish and Catalan, two repairs (2026-12-25; eval/roles; marks committed before code; held-out scored once)

Every row gets one relation of a closed set (karaka-total.mjs); everything downstream binds through it. Until now nothing scored it outside English. `eval/roles` (MARKS.md, maps.json, score.mjs, library.mjs) scores it on role marks and by checks that need none. Stamp: main a988ada, published priors, the reader's own rows (`rowsOfFor`), seed 20261225, intervals by 1,000 resamples of sentences.

| role marks | main | with the role table (scored at its own commit, before the passive tables) | split |
|---|---|---|---|
| English (Universal PropBank on EWT) | 2,149 of 2,918 (73.6%) | the same rows, no label differs | dev, spent: a REHEARSAL |
| Spanish (AnCora ArgTem) | 2,230 of 6,624 (33.7%) | 4,352 (65.7%); +32.0 points [30.9, 33.2] | test, HELD OUT, scored once |
| Catalan (AnCora ArgTem) | 2,045 of 5,295 (38.6%) | 3,404 (64.3%); +25.7 points [24.5, 26.9] | test, HELD OUT, scored once |

- The tables: `tables/roles-spa.json.gz`, `tables/roles-cat.json.gz`, by `scripts/build-role-table.mjs` from the train part (CC BY 4.0). Ladder on the same test rows, Spanish / Catalan: rules 34.8 / 38.6; relation only the same; relation and marker 46.0 / 52.1; every grammar mark and no word 50.7 / 58.6; full 65.7 / 64.3. Full minus relation-and-marker +19.7 [18.8, 20.8] / +12.2 [11.1, 13.2]. 200 deals of the counts among keys of one shape: 97.5th centile of the gain -1 / -96 against 2,122 / 1,359. No role with its whole interval below zero (Catalan kartṛ other than active subjects -3.0 [-7.2, 1.1]).
- COST: a mark the map gives no kāraka (manner, attribute, extent) is given one of the nine more often: Spanish 27.2% to 38.7%, Catalan 32.6% to 43.0%.
- On the trees' own rows the same tables give 77.2% and 81.8% (main 39.0%, 47.3%): the rest of the gap is the parser.
- English was not rebuilt: no unseen English marks exist here, and its source licence (CDLA-Sharing-1.0) is not one `fitting-trees.mjs` admits. FOUND: the 2026-12-04 wiring writes "null" in a key where its builder wrote "-", so that table's fullest grammar key is met only by a word that has a case. Left as it reads; not judged.
- Who or what made AnCora's ArgTem marks is not in its read-me; the tables say so.

Checks that need no role marks (dev text of each codec's own treebank, 47 languages with a dev file here):

| check | pooled |
|---|---|
| a subject the trees mark passive is done-to / is the DOER | 789 / 670 of 1,817 (43.4% / 36.9%), 24 languages. Doer: Italian 56 of 62, Catalan 41 of 47, Bulgarian 115 of 141, Spanish 21 of 26, Latin 129 of 200 |
| an agent phrase is the doer | 278 of 426 (65.3%) |
| a plain subject stays the doer | 6,624 of 8,898 (74.4%) |
| one verb, one filler, two constructions: the same slot | 361 of 665 (54.3%); no claim 220 of 885 |
| the Universal Declaration beside English: same slot where the surface relations differ / match | 13 of 46 (28.3%) / 138 of 161 (85.7%), 10 languages |
| an asking adverb its table holds carries the table's slot | 328 of 350 (93.7%), 11 languages |
| library sample (18,833 files in the frame, 2,400 read by seed, 142 windows, 38 languages): a participant is given one of the nine | 5,143 of 6,287 (81.8%) |

- The two repairs. (1) A head is passive when ANY child carries a passive subtype (was: auxiliary or subject only): Spanish test +74 of 6,624 (+1.1 [0.9, 1.4]; karman +77, kartṛ -3); subjects beside such a child done-to 20 to 59 of 82; plain subjects called done-to +3 of 8,898 (three reflexive verbs the parse marks as passive). (2) The question-word step is asked before the learned role table, and the table's own-word key is not asked for a word the question-word table holds: `karaka-wh.test.mjs` 2 of 5 to 4 of 5 under the priors; English dev, 24,838 rows: no label differs, 90 routes do.
- NEGATIVE, kept out: making the learned table silent about an asking word where the language has no question-word table (what the fifth `karaka-wh` test asks under the priors). Spanish dev, 31 asking and relative adverbs with a mark: 29 right with the adverb's own word, 3 without. The test stays red under the priors and passes with none. Falsifier: a language where the table's own word is wrong more often than not.
- FOUND, not fixed: the reader's language step, on Declaration files that name their own language: 44 of 45 right for languages it knows; for 348 it does not know it names one it knows 224 times. 39 codec languages are not settled on their own Declaration file.
- `karaka-map.mjs`: the second, unused map from case and relation to role is removed; the nine English names stay.
- After the passive tables below, the first row of the table above reads 922 / 537 of 1,817 (50.7% / 29.6%), alternation 392 of 665 (58.9%), a plain subject stays the doer 6,615 of 8,898 (dev text; Italian, Bulgarian and Latin unchanged: no table).
- The passive the parse does not mark (`scripts/build-passive-subject.mjs`, `tables/passive-subject-<stem>.json.gz`, karaka-total.mjs step 2a): of the 670 doer-slot passives above, 644 are plain subjects with no passive-marked child in the reader's parse. A table a language counts, from the reader's own parse of the fitting sentences beside the trees, how often such a subject is passive given its head's lemma, helpers, verb form and voice. 19 languages (16 treebanks refused by licence, Italian, Latin and Hindi among them; 20 mark no passive subject). HELD OUT, the 19 test files, scored once, every subject of a verb in 400 seeded sentences a language: agreement with the trees' voice 5,401 to 5,477 of 7,742 (+1.0 points [0.7, 1.3]); trees passive done-to 405 to 498 of 772; trees plain doer 4,996 to 4,979 of 6,970. No language's whole interval below zero; 200 deals: 97.5th centile -74 against a gain of 76. The share rides on the row (`karakaVoice`). NOT a feature rule: in Latvian the reader's `Voice=Pass` heads have 55 passive and 91 plain subjects. The tables rest on the parser that made them: they were counted under priors-v1. Under the priors with the release taggers-relearned-2026-12-25 in place (dev only, not re-scored on test): +57 of 7,304 (+0.8 [0.5, 1.0]), trees passive done-to 371 to 448 of 692, no language shown worse; Catalan role marks, dev, 2,238 to 3,643 of 5,367.
- AFTER another fleet's word-cut and word-sort changes landed the same day (main 0c4b8c2; dev text, published priors; in brackets the labeller of a988ada on the same rows): English role marks 2,143 of 2,918 (73.4%) under both; Spanish dev 4,383 of 6,671 [2,252]; Catalan dev 3,546 of 5,367 [2,195]; the passive tables +59 of 7,304 subjects (+0.8 [0.6, 1.1]), no language shown worse; a subject the trees mark passive is done-to 936 [800] of 1,817 and the doer 549 [685]; alternation 392 [361] of 666. Whole suite there, published and local priors: 629 tests, 612 pass, the same 2 fail.
- The passive tables against role marks they never saw (Spanish and Catalan dev, spent): of 118 marked subjects the tables moved to done-to, the marks call 114 done-to and 4 the doer. 20 of the 114 are subjects the trees call plain, so the count against the trees' voice above is the harsher one.
- The English table's key fault named above, repaired in a REHEARSAL on spent English dev: 2,149 to 2,149 on the reader's rows (difference 0, [-0.3, 0.3]); 2,476 to 2,480 on the trees' rows. Not changed.
- Role marks on this machine beyond the three languages: UD_Estonian-EDT carries a preliminary argument layer (`Arg=verb_Arg_n`), under CC BY-NC-SA 3.0, which the door for table builders does not admit. No other treebank here carries role marks (Hindi and Urdu carry vibhakti and chunk marks).
- Tests: main 553 tests, 534 pass, 4 fail (three in `karaka-wh.test.mjs`, `givers-ratchet`). Now, under the published and the local priors alike: 566 tests, 549 pass, 2 fail (`givers-ratchet`, and the one `karaka-wh` test kept red above), 15 skipped.

## The whole recipe (2026-12-25): can anyone learn again what an install reads?
One agent's run on one Mac. `scripts/relearn.mjs`, `scripts/codec-recipes.mjs`, `scripts/find-commits.mjs`, `scripts/ledger.mjs`; `bank/LEDGER.tsv` and its neighbours.
- **Not yet, not to the published bytes.** The ledger has 969 rows, and one start and one read of an install, watched, opened no learned file without one. 178 rows name no builder; 75 name one that is in none of six checkouts (this one, Zenodotus, Khora, Janus, Penelope, Tekne); 122 state no licence; 135 were scrubbed after learning (the scrub ran spaCy's small English model inside Presidio).
- **Codecs.** 78 of 83 name a fitting file, and for all 78 a commit of the treebank that holds that very file was found by hash; for 37 it is NOT the commit in `bank/PROVENANCE.tsv`. The five without: cmn (its joined treebank is in no public repository), deu, fra, jpn, spa (they name none). The command takes 62; it refuses 15 as non-commercial, and those five, and English (it states no cap and no held-out rule).
- **A trap.** Since the relation names were cut at the colon by default, `train-ud-language.mjs` had no way to keep the subtypes (nsubj:pass) that 64 of the 83 published codecs hold and the passive reading needs. `--subtypes=1` keeps them; the recipe says which. The clock is gone from what the trainer writes.
- **One language whole.** Afrikaans, drawn by seed 20261225 from 14 small ones. Three runs in three empty folders: 9 of 9 files the same bytes. Against the published: the cutter the same; the tagger the same but for scrubbed addresses (12,642 marks equal, 8 placeholders for 14 addresses); the parser NOT the same, for today's trainer has 117 kinds of mark and the published parser 73. On the dev file, by the trainer's own count, 77.6 attachment with relation against the 77.5 the published one records; not a held-out claim.
- **Cost.** Afrikaans (1,315 sentences): 89, 90 and 113 s of processor time, 1.1 GB of memory, 28 MB of disk. One point, so no total is promised: carried over to the 244,150 sentences of 78 codecs it would be about 4.6 to 5.8 hours of one worker. The published codecs' own records add up to 23.6 hours by the clock. The dictionary, the library index and the saved readings behind `saying-verbs-eng` are in neither figure.
- **Machine hands not said before.** Javanese and Marathi trees were made by a program and then corrected (their read-me files); ten treebanks' dictionary forms were made by a program. BookNLP taught part of `whom.json`. `word-links.json` learned from sets most of which say their parses are automatic. `bank/NEURAL-HANDS.tsv`.
- **The reader opens a file outside every install.** `reader/adapters/text/exemplar-pool.mjs` looks in the home folder for `eo-lexical-analysis`, vectors from an embedding model, and lays the nearest cell on a row as `phasepost`. On the machine that has it, "forgot" in one test sentence got NUL|FIGURE; with the folder named away it got none. `readDocument` gave the same bytes both ways on three short English passages. So rows can differ between that machine and any other. Not changed here: it is a reading file.
- **`denial-direction.json` has no caller.** `carried` in `reader/spoke.mjs` is called by its test and by nothing else in the seven repositories of an install, and needs nomic-embed-text running. So no rebuild was made; whether it goes is the owner's.
- **What bge-m3's leans buy the pronoun weights** (EXPLORATORY, spent texts: learned on 13,747 words, read on 3,260): first choice right 54.8% with the leans, 54.2% without, 54.1% with the leans dealt among the candidates, 49.7% by the share alone. With against without, z 1.17: not shown to help. The lessons BookNLP taught are in all of these. A table without the leans needs fresh texts before it may replace this one.

## One weighing for every word that points back (2026-12-25; `reader/adapters/text/points-back.js`, `tables/points-back.json`; marks frozen before the held-out text was read; scored once)

He, who, a doer no word says, the man, a name said again: each is weighed on every earlier mention and on "nobody yet" by one table, learned from texts marked by people in 12 languages. No path of its own for any kind, no list of words. The entry on the log is `panini.word_links`, as before, now for every such word and with its `kind`. `word-links.js` stays for its other readers.

| held out once, 10 languages not English, 1,184 cases, languages alike | before | now |
|---|---|---|
| first choice right | 25.4% | 33.5%, +8.1 [5.9, 10.4] |
| right / wrong / open | 25 / 12 / 63 | 29 / 8 / 63, wrong -4.0 [-5.7, -2.2] |

- With khora, janus and Penelope of the same day; the call (over a half) is Penelope's. Under that same call the old weights give 26.4%, 24 / 11 / 65.
- English (120): first choice +0.8 [-4.7, 6.6], no gain shown; wrong calls 25% to 12%.
- NEGATIVE: how one doing follows another (Hobbs; Kehler and Rohde), five hidden relations learned by expectation-maximisation, adds nothing: real less dealt -0.3 [-0.9, 0.2]. Not in the table, not credited.
- NEGATIVE: part of or kind of (136 cases), a whole doing (145), pointing forward (39), left unsaid (37): none right. Latin: no gain.
- Kept apart: 474 library cases labelled by models: 1.1% to 1.5%. The nearest mention gives 33.1% there and 15.8% on the marked ones.
- GAP: Kehler and Rohde 2013 and Hobbs 1979 were not read by the builder.

## 2026-12-25: what a doing owes (`tables/owed.json.gz`, `reader/adapters/text/owed.mjs`, `reader/organs/owed-step.mjs`; `eval/owed`)

How strongly each slot of a doing is expected to be filled: a counted share, one recipe for 66 languages, no list of slots a doing takes. Key: what the reader sees (word, form). Outcome: what the trees say is filled. Fitting sentences 3,000 a language at most, 203,551 doings. Slots here are the raw ties (subject, object, second object, oblique, clause as object, clause beside); the named kārakas saved a little less (9.8% against 10.3%, dev).

Held-out `fold-2`, read once (claim `voids.owed`), 3,571 doings, 21 counted languages, bits a slot, languages equal, 95% intervals over sentences:

| | saved over tie and form | over each doing's yes-or-no frame | deals beaten |
|---|---|---|---|
| all | 11.7% [0.063, 0.087 bits] | 4.9% [0.021, 0.039] | 200 of 200 |
| object | 20.0% [0.127, 0.210] | 9.6% [0.048, 0.097] | 200 |
| the four others pooled | 11.9% [0.053, 0.080] | 4.7% [0.014, 0.035] | 200 |
| **subject: FAILED** | 1.5% [-0.008, 0.032] | 0.9% [-0.011, 0.024] | 200 |

- Clause beside also failed alone (0.1%). Both are carried as `tested_failed`; on dev the subject had passed (2.6%).
- English, Spanish and Catalan left out: all 11.7%, object 19.9%. Eight of eight languages with 100 or more doings on the right side (English, Finnish, Croatian, Icelandic, Latvian, Naija, Persian, Vietnamese: three families and an English-based creole; Turkic, Japanese, Thai and Wolof only through smaller samples, all on the right side). No held-out text was left for Spanish or Catalan, and Chinese was not read.
- Hiding a filler and reading again (a check on the same thing): the hidden slot was the more surprising in 74.0% of 1,688 pairs, object and others, key unchanged; 63.2% when a slot the reader filled with another word counts as wrong.
- MISSED on dev, not put to held-out text: telling a subject that is meant and unwritten from one that is not (Spanish 0.51 area, Catalan 0.79; person and mood alone 0.65 and 0.72); whether a passive's doer is written (interval touches zero); sending the reader back (61% of the chosen gaps were her own misses against 40% at matched gaps, 1.5 times where twice was the mark).
- NO KINDS of emptiness were found: groups in five amounts gained less than in 107 of 200 deals.
- "Doings that behave alike" across languages adds almost nothing (0.2% of the bits on dev). Kept because it was in the frozen recipe.
- Falsifier: a fresh fold where the object does not beat the yes-or-no frame.

## What a word that points back is owed: somebody already known (2026-12-25)

"They." with nobody told, "the president" with no president before: `panini.word_links` puts such a word on nobody, and puts a newcomer there too. What was missing is how strongly an earlier one was OWED. `tables/given-owed.json`, `reader/adapters/text/given-owed.mjs` and the step `reader/organs/given-owed-step.mjs` (entry `panini.given_owed`) say it for every word that could point back, from its form and the word itself, never from what stands before it. Janus sets it beside the weight on nobody (`janus.nobody_given`). No kind, no verdict, no line drawn. From 2026-12-26 the hub starts both for every saying (the reader's stage `given` of `chain/saying-read.mjs`, which sets the asker's talk down as one read; janus's stage `nobody`). No reply reads them yet.

Marks were written before code. Held-out: one document in five by hash, 568 documents, 88,403 words, nine languages, read once. Languages weigh the same; 95% intervals from documents drawn again.

- Share of bits saved over language and sort of word: all 14.6 [13.1, 16.5]; nouns and names alone 10.9 [9.2, 12.0]. Over that and how common the word is: 17.1 and 15.3. Over forms and words rounded to yes or no: 11.1 and 10.8. Better than 200 of 200 deals.
- Hiding: the start of each document thrown away. A word whose earlier ones all went with it was owed more than a newcomer in the same text in 78.8% of pairs [76.9, 80.7]; sort alone 64.1, middle deal 60.5, the weight on nobody alone 50.7. Nouns and names: 76.5 [74.5, 78.8]; sort alone 60.7.
- The harder pair, no mark set: against the first MARKED mention of another one, 70.8 [67.8, 73.8].
- Finding the thrown-away among all words (4.6 in 100 are): average precision 19.6 for nobody x surprise, 9.4 for nobody alone, 12.5 with one amount a sort. Useful for asking; far from a verdict.
- Languages: ca en es fr hu pl ru by the reader's own rows; ko and no by the sets' trees, for no reader of theirs is here. By language over sort: 3.0 (French, 4 documents) to 32.3 (English). A language left out of the counts: better than one share for all in 8 of 9; Hungarian 14.5% WORSE. Over sort of word it is worse for Korean and Polish. So where a language was never counted the amounts are weak, and the entry says `counted: false`.
- A share is how often such a word was MARKED: a set's habit of marking is in its language's counts, and a noun left unmarked counts as having no earlier one.
- The first idea, text the reader lost, was dropped: in one library window in each of 12 languages every written character was in a record.
- Falsifier: fresh marked documents where nouns and names do not beat sort of word.

## A word denied in its own letters: backed out (2026-12-26)

The change above met its marks on treebank sentences and then turned meaning round on ordinary ones: Persian "نگهداشت" (kept) and other forms of "to keep", and Armenian "չեզոք" (neutral) and "չարչարվեց" (suffered), were read as denied, because they begin with the letters that deny elsewhere. With the relearned Armenian tagger the precision on Persian and Armenian also fell. It is backed out whole: the two languages read as they did before. No mend was made: the Armenian dev file is spent, so a second form could not be measured on unread Armenian. A second form would need to know that what is left after the first letters is itself a word, and fresh marked text.

## Parsers from sources that permit commercial use: trained and scored, none made the default (2026-12-28)

Asked: can the non-commercial parsers be replaced. Each input's licence was read at its pinned commit (`bank/COMMERCIAL-LICENCES.tsv`). Replacements are trained only on CC BY and CC BY-SA sources, pinned like the others (`bank/COMMERCIAL-RECIPES.tsv`, `bank/pins/`), and are not published. Held-out sets were committed before training (`bank/COMMERCIAL-HELD-OUT.tsv`; one change, before training: Polish PUD moved into training). Scores: `bank/COMMERCIAL-SCORES.tsv` (`scripts/score-commercial.mjs`, gold tokens, punctuation not counted, relations without subtypes, one run, one seed). Attribution and share-alike duties are per model in the recipes. No model was changed or replaced as the default.

- LAS on the outside sets (neither model's treebank trained), old then new: Ancient Greek PTNK 62.2 then 55.1, Euthyphro 56.9 then 57.1; Hebrew PostRab 49.4 then 59.1; Italian PUD 84.8 then 78.5, Valico 79.1 then 76.0; Latin Perseus 35.2 then 38.3; Ukrainian Zhelekhivka 59.9 then 56.6; Polish LFG 80.1 then 74.2.
- LAS on the old model's own treebank is mostly far lower for the new one; part of that is annotation convention, which these scores cannot separate from error.
- No replacement: Bulgarian, Estonian, Basque, Hungarian, Urdu. Arabic, Hindi and Tamil rest on a few hundred to 1,000 sentences; their scores on the old treebank's test are poor (Tamil TTB 55.0 then 10.8).
- Greek leaves out the AGDT files whose header names a Gorman as annotator (the owner excluded the Gorman trees); that leaves out most of the hand-parsed classical prose. Not tried: the same with them in.
- The converter's structural rules were once chosen by reading UD Perseus train (`scripts/grc/agdt2ud.mjs` says so). Its dev and test files, PROIEL's and PTNK's are opened only to keep held-out text out of training.
- Scored and not committed (no pin): Polish with LFG added (GPL 3.0) and Galician with TreeGal added (LGPL-LR); their rows in the scores say so.
- The history of this repository was rewritten on 2026-12-28 while this ran: the commit ids named by the pins filed before it (every trainer and tagger commit) are on no ref. Each has a new commit with the same `reader/` and `scripts/` files (e53184a is 1045dcb, f6b5b2b is 860d3df, b3941f6 is 18610e1, ae3ec5c is 5358bcb, e6e56e9 is defa88d, 8a733a4 is 7cfe84c, 50461f2 is 371f18a). The old pins were not edited.
- The same day the pins, the recipe table and the scripts that named the old ids were moved to the new ones; all 96 pins name commits on main and every input was fetched again and had its sha256. `reader/tests/pins-on-main.test.mjs` fails when a pin or recipe names a commit main cannot reach.
