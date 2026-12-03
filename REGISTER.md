# Register: what was tried, what stands, where the dead ends are

**Read this before building or testing anything.** Add an entry for every attempt, including failures. Supersede with a new line; do not erase. Paths are relative to the workspace folder. Numbers are **exploratory** unless a `RESULT-*.md` says otherwise. First filled 2026-12-02.

## 0. Resume here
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

## Analyser coverage of the 38 table languages (checked 2026-12-02, listings only)
Apertium repository: 28 (a dictionary found by our check: 26). GiellaLT `lang-*` repository: 13 (ces eng fao fin gle koi lav lit nds ron sms tel tha; licences vary: GPL, LGPL, some unstated). No Apertium repository: hat hrv koi lav nds pcm sms wol wuu ydd (of these GiellaLT has koi lav nds sms). Nothing from GiellaLT is downloaded.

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
