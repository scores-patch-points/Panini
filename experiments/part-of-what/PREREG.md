# Three tests (2026-12-28, written before any score). Data: hand-annotated UD treebanks on this Mac, one copy per file name; and the three books already read (REUSED).

## 1. Felt from the inside (the I/you flip)
Finite verbs (the head's Person, or its auxiliary's), Person 1 or 2 only. Question = the sentence holds a question mark (good evidence when present; its absence proves nothing, so some
questions sit among the statements, which works against finding a flip). Sentences are split in two halves by a seeded coin.
Half A, statements: each verb lemma's share of person 1 among persons 1 and 2 (lemmas with 8+). Top third = "I-verbs", bottom third = the rest-end.
Half B, questions: D = share of person 1 for the top third minus the bottom third. FLIP predicts D < 0; a plain liking for "I" predicts D > 0.
Languages: 30+ question uses in each third in half B. Null: 1000 shuffles of lemmas between thirds inside each language.
PASS: pooled D (mean over languages) below the 5th percentile of shuffles and D < 0 in a majority. If D is above the 95th: the flip is refuted, the plain liking holds. Between: undecided.

## 2. Are possible/actual and part/whole separate?
Clauses with a Mood: actual = Ind; possible = Sub, Cnd, Pot, Opt, Des, Nec, Jus. Place = in another clause or not. phi per language with 200+ possible clauses.
SEPARATE: |phi| < 0.3 in at least 80% of languages. ONE CUT: |phi| >= 0.5 in at least half. Between: tied but not one. My guess: tied in languages with a subjunctive.

## 3. Does part/whole type a referent?
The registered typing test (first half -> second half, 200 shuffles, three folds, three books, REUSED), cuts: place (part/holon/whole/alone), modality, both.
CARRIES if place alone passes its 95th at all three folds AND adding it to modality raises the gain at all three.

## Erratum to 1 (after seeing the mean D, not a valid null)
The shuffle used the last language's counts for every language (late binding), so it was all zeros. Fixed; the rule is unchanged.

## 4. How is the source marked? (owner's claim: in different ways across languages; written before scoring)
Source clause = ccomp (what someone said, thought or saw). Others = every other clause head. Candidate marks, found not listed: any feature value on the head or its auxiliaries
(Mood, VerbForm, Evident, Tense, Aspect, Voice, Case, Polite), and the lemma of any `mark` child. Chosen by highest phi on half A; checked on half B.
A language is read with 100+ source clauses in each half. HAS A MARK if in half B lift >= 2 and it covers >= 20% of source clauses.
CLAIM HOLDS if at least 80% of read languages have a mark AND at least three kinds (joining word, mood, verb form, evidential, case, other) are the best one somewhere.
Limit: ccomp also covers wishes and perceptions, and treebanks tag differently.

## 5. Said against known and wished (2026-12-28, before scoring)
Verbs of saying, found not listed, on half A: a lemma that governs a clause in quotation marks while standing outside them (quoted clause = its ccomp, parataxis or obj, or it hangs beside the
quoted clause as parataxis), 5+ times, and at least 5 times as often as the language's average verb.
Then only clauses with NO quotation marks: ccomp under a verb of saying ("said") against ccomp under any other verb ("other": known, seen, wished).
Marks as in test 4, over head, auxiliaries and joining words, plus "no joining word". Best chosen by |phi|, positive only, on half A; checked on half B. Language codes for one language merged.
Read: 50+ said and 50+ other in each half. HAS A SOURCE MARK: in half B, z = phi*sqrt(n) > 3.3 and lift >= 1.5.
CLAIM (marked, and in different ways) HOLDS if at least half of read languages have one AND at least three kinds are represented. The verbs found are printed to be judged by eye.

## 6. Is what is said more like a free-standing sentence? (2026-12-28; the idea came from test 5 on the same treebanks, so this is not fresh evidence; the measure is new and unscored)
Per language, on half A, learn from the verb's own marks only (no joining words) how a root clause differs from an adverbial or relative one (sum of log ratios, add-one).
On half B, score unquoted ccomp clauses: AUC of said (test 5's verbs) above other. HOLDS if AUC > 0.5 in at least 80% of the languages of test 5 and the mean is 0.55 or more.
