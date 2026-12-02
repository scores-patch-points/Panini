# Type the positions from Pāṇini's whole apparatus first, then find the holes. Preregistration (2026-12-01, written before any count; the typing table is a draft for the owner to correct before it is frozen)

Owner, 2026-12-01: "we should definitely build it with Panini's theories first and then find the gaps in the hypercube", and "he has more than just the 6 kārakas". Today's recurrence test (`RESULT-RECURRENCE.md`) typed observations with one table (`kernel/universal-grammar.js`): 51 of the 162 positions had a witness, and the structural reason was that relations went only to the Structure cells. This test types the same observations with **Pāṇini's apparatus** instead, and reads the **holes** it leaves as the work list for the emergent ladder.

## What "Pāṇini's apparatus" is taken to include (beyond the six kārakas)
The kārakas with the two the labeller already adds (hetu, kāla, prayojana; 1.4.23 to 1.4.55 for the six and hetu); the seven vibhaktis and the vocative (2.3), and the case chosen by a governing word (upapada-vibhakti, 2.3); karmapravacanīya, gati and upasarga (1.4.59 to 1.4.97); nipāta; samāsa (the four compounds); kṛt and taddhita formation; the verb endings and their ten tense-mood classes (the lakāras) with voice (kartari, karmaṇi, bhāve); sandhi; the rule metalanguage: saṃjñā (definition), anubandha (marker letters), pratyāhāra (abbreviation), lopa (zero), āgama and ādeśa (augment and substitute), utsarga and apavāda (general and exception), vipratiṣedha (conflict: later wins), anuvṛtti and adhikāra (carrying a rule forward; a governing heading). Sūtra numbers are from memory and are not relied on; each row of the table names a *category*, and the number is a pointer to check.

## The typing table (draft; frozen by a commit before any count, and then not changed)
A row is: a Pāṇinian category, the **layer** it lives at, its **operator** (one of the nine), its **grain** by the rule below, and the **observable** in UD gold that counts as a witness. Rows I could not tie to an observable are listed as **no observable** and are gaps by construction (they are findings, not omissions).
**Grain rule** (from `universal-grammar.js`'s own header, so not tuned): Ground = what sets the clause's frame (tense, mood, voice, case frame, boundaries); Figure = a participant or a unit; Pattern = agreement and concord.
| layer | operator | Pāṇinian category | observable (a witness is one occurrence) |
|---|---|---|---|
| morpheme | SIG | pratyaya: an affix is present | token whose form differs from its lemma |
| morpheme | NUL | lopa: a letter lost | token whose lemma has letters its form lacks |
| morpheme | INS | āgama / ādeśa: a letter added or replaced inside | token longer than its lemma where the lemma is not a prefix of the form |
| morpheme | SEG | sandhi: a cut at a junction | a multi-word token (one surface form of two syntactic words) |
| morpheme | CON | vibhakti, vacana, liṅga concord | a head and dependent sharing a value of Case, Number or Gender |
| morpheme | SYN | kṛt: a verbal derivative | VerbForm in Part, Conv, Ger, Gdv, Vnoun, Sup, Inf |
| morpheme | DEF, EVA, REC | saṃjñā, vipratiṣedha, anuvṛtti at the level of sounds | **no observable** |
| word | SIG | pada: a word that carries an ending (subanta or tiṅanta) | a NOUN, PROPN, ADJ, PRON, NUM or DET with Case; a VERB or AUX with Person or Tense |
| word | NUL | zero copula, zero pronoun | a nominal predicate with no copula; a finite verb with no nominal subject |
| word | INS | nipāta, upasarga | a token with UPOS PART or INTJ or an adverb without features |
| word | SEG | a pada boundary | the boundary between two tokens |
| word | CON | karmapravacanīya and gati: a word that relates | a token with UPOS ADP or SCONJ or CCONJ |
| word | SYN | a word made of words (taddhita, a lexicalised compound) | a `compound` or `fixed` or `flat` relation under one token |
| word | DEF | saṃjñā: a named class | an appositive or copular naming relation (`appos`; a copula with a nominal predicate) |
| word | EVA, REC | | **no observable** |
| phrase | SYN | samāsa (tatpuruṣa, dvandva, bahuvrīhi, avyayībhāva) | a `compound` or `flat` relation |
| phrase | CON | vibhakti selection by a governing word (upapada) | an `nmod` or `obl` with a `case` child |
| phrase | SEG | the edge of a phrase | the leftmost and rightmost token of a phrase subtree |
| phrase | SIG | a marker that licenses a phrase | a `case` or `mark` relation |
| phrase | DEF | an apposition (one referent, two names) | `appos` |
| phrase | REC | a phrase inside a phrase | a nominal subtree containing a nominal subtree of the same head class |
| phrase | NUL, INS, EVA | | **no observable** |
| clause | CON | the six kārakas and hetu, kāla, prayojana (the participants' relation to the action) | `karaka-total.mjs` labels in the nine |
| clause | SIG | voice and mood marking (kartari / karmaṇi / bhāve; lakāra) | Voice, Mood, Tense, Aspect features on the predicate |
| clause | SEG | a clause boundary | a clausal relation (`advcl`, `ccomp`, `acl`, `csubj`, `parataxis`) |
| clause | NUL | an omitted participant (ellipsis, `orphan`) | `orphan`, or an empty node |
| clause | SYN | a clause that combines participants under one action | a predicate with two or more core arguments |
| clause | DEF | a defining clause (copular or naming) | a copular clause with a nominal predicate |
| clause | EVA | an evaluative or comparative frame | `advmod` or `amod` with Degree Cmp or Sup |
| clause | REC | a clause inside a clause | a clausal dependent of a clause |
| clause | INS | a causative or an adjunct brought in | a `ccomp` or `xcomp`, or a predicate with a causative verb form (Voice=Cau) |
| sentence | SEG | sentence boundary, the pause | one sentence = one witness |
| sentence | CON | coordination, subordination between clauses | `conj`, `cc` between clauses, `mark` on a clause |
| sentence | SYN | the sentence as one whole (vākya: ākāṅkṣā, yogyatā, sannidhi) | the `root` of a sentence |
| sentence | REC | the same clause type repeating inside the sentence | two clauses of the same relation in one sentence |
| sentence | NUL, SIG, INS, DEF, EVA | | **no observable** |
| discourse | SIG | address and call (sambodhana; pluta, the prolated vowel for calling) | `vocative` or `discourse` relations |
| discourse | SEG | a break in the text | a paragraph or section break where the treebank marks one (`newpar`, `newdoc`) |
| discourse | the other seven | | **no observable** (Pāṇini's grammar treats the sentence as its upper limit) |

## Observations and the run
38 treebanks (the Panini set), TEST split, every sentence, each witness counted once. The matrix is **6 layers x 9 operators = 54 cells**, filled by this table; the three grains are assigned by the grain rule above and reported as the 162 positions, but the **tests are on the 54**, because the grain rule is the writer's and the operator-and-layer assignment is the part Pāṇini's apparatus decides. A cell with no observable is empty by construction and listed.

## Hypotheses (one run)
- **H1 (recurrence at the operator-and-layer level):** every one of the 9 operators has a witness at every one of the 6 layers. **Killed** by any empty cell; the empty cells are the **gaps**. The expected result is that H1 is killed: the table above gives 34 of the 54 cells an observable and marks the other 20 as having none (morpheme 3, word 2, phrase 3, sentence 5, discourse 7; the clause layer has all nine).
- **H2 (an operator recurs at two or more layers):** for each operator, the number of layers with a witness. Reported; **the claim "the 27 recur at every level" is judged for each operator by this count**, with the old universal-grammar typing's count beside it.
- **H3 (is this typing doing more than chance):** the number of populated cells against a null in which each Pāṇinian category's operator is permuted among the nine (1,000 permutations, seeded, layers kept). **Supported** only above the 95th percentile.
- **Reported:** the 54-cell matrix, the 162-position matrix by the grain rule, the witness counts per category, how many cells are empty by construction and how many empty although an observable exists (a finding), and the comparison with the old typing's 51 of 162.

## What the gaps are for
Every cell with no witness is a **target for the emergent ladder** (`PREREG-EMERGENCE.md`): a position the theory names that this typing, and the treebanks, do not reach. It is not an error of the theory. A cell empty although its observable exists is a separate finding: a position the typing reaches in no language here.

## Not claimed
That the table is Pāṇini's own (it is the writer's reading of his categories for UD observables, to be corrected by the owner before it is frozen); that a witness is an instance of the operator (the observable is a proxy: a witness for SYN at the phrase layer is a compound relation, not a proof of synthesis); that the grain assignments are right; that the nine operators are the right reading of his metalanguage.

## Before the run
The owner reviews and corrects the table. The table is then committed as `panini-typing.json`, its sha256 recorded here, and no row is added, removed or changed after the first count.

## Frozen 2026-12-01
Owner: "Freeze table as drafted". The table above is committed as `hypercube/panini-typing.json` (schema `PaniniTyping@1`), **sha256 145e92bf7d0213e6149ddc72fd0dc1ed364d814a701ea5af0e4ba70774478d49**: 54 rows, 34 with an observable and 20 without, exactly as drafted. One thing was added at freezing, and is recorded in the file: the draft had no grain column, so each row's grain was assigned from the stated grain rule (Ground, Figure or Pattern) at that moment, before any count; the tests are on the 54 operator-and-layer cells, so the grains do not touch a verdict. No row is added, removed or changed after the first count; a later change is a new preregistration.

## Correction 2026-12-01 (after the first run): the grain rule
The grain rule stated above ("Ground = what sets the clause's frame; Figure = a participant or a unit; Pattern = agreement and concord") was taken from the header of `universal-grammar.js` and contradicts `THE-THREE-MATHEMATICS.md` §III, where grain is the order of difference (Ground the reference, Figure the difference from it, Pattern the difference it makes to the next ground). The grain column of `panini-typing.json` is therefore withdrawn (the file and its hash are unchanged) and the 162-position reading of `RESULT-PANINI-FIRST.md` should not be used. **The verdicts are unaffected: they were on the 54 operator-and-layer cells.** A grain-by-order-of-difference typing is part of `PREREG-PANINI-EVA.md` for EVA and would be needed for every other operator before any 162-position claim.
