# number-rec: the number on a name is a held designation, and it is conceded only where it makes a difference

Branch `feat/number-rec`, off `origin/main` 969c37e. Written before the organ exists. Asked by the audio-editing session (relayed second-hand: "this is exactly the kind of signal that should REC or designation of NES as singular"). Not a yes to push or merge.

## What was traced first (EXPLORATORY, DEV, the one interview, read many times)
The interview is 211 sentences, 85 they/them/their, gold by the audio session (38 are NES), unchecked by the owner. Baseline `COREF_FIX=` (full arm, current main): **20/85 right, NES 0/38**.
- NES is admitted (21 of 21 mentions), always `Number=Sing`, and offered to 32 of the 38. Not admission, not janus's offers, not the sieves.
- Nothing in this path refuses on number. janus offers every earlier mention in reach with no number filter and `holdBeings` has no refusal. Number enters only as three learned clues in the ranker: `number:differ`, `B number all differ`, `witnessed difference` (Penelope's `differenceOf`). The comment in the audio session's script that Penelope "refuses it outright" is true of `reader/organs/coref.js` `antecedent()` and not of this path.
- Cause, by changing only NES's number: unknown 3/38, plural **8/38** (others 20 → 22). So number is a real block, and worth 8.
- Not number: 6 are past the reach (8 sentences), 15 go to another noun, 8 go to a chain of "they" that reaches no name. **Ceiling for this fix on this interview: about 8 of 38.** Anything above that is not this mechanism.
- Exploratory form (dev, seen): NES conceded at sentence 48; Metro, Commission, Council and J.D. opened once, never conceded. All 85: 29/85, NES 8/38, the other 47: 21.

## The mechanism (DMD, Bateson's: the difference that makes a difference)
The number on a name is a designation: a difference the parser marked. It is a difference that makes a difference only if holding it the other way changes what the reading concludes. No score, no count, no share, no threshold.
1. **DEF.** At a plural third-person anaphor `a`, for each name `N` whose number is singular and which is offered: judge `a` as held, and judge `a` again with `N`'s singular let go (`Sing,Plur`, which agrees with both). If the held answer is not `N`'s being and the second answer is, the singular on `N` made a difference here: open `N` provisionally.
2. **EVA.** Later anaphors are judged under the provisional release.
3. **REC.** If a later anaphor in a **different sentence** also lands on `N`'s being only because of the release, concede: `N`'s mentions carry `Sing,Plur` from then on, and everything that rested on the singular is judged again. "Again" is the structure of the word, not a typed count. A designation opened and never made a difference again stays exactly as held.
4. Left to right: a concession at sentence k uses only sentences up to k. (Tested by truncation, below.)
5. Not "names have no number". A name with no such anaphora keeps its singular, and `Sing,Plur` still agrees with he/she/it.

Typed gaps, stated: the release is `Sing,Plur` (a convention of the reader's feature syntax); the pass uses the ranker's own shares to see whether the answer changed, so it is only as good as the ranker; the reach (8) is the ranker's.

## Where it lives
`scripts/number-rec.mjs`, a pure organ: it is handed the mentions, offers, the ranker's score and `holdBeings` (nothing imported from another repo, rule 15). Wired as one more arm in `scripts/who-read.mjs`. The REC belongs in Penelope's beings eventually; that is a typed gap, not done here.

## Splits
- DEV, REUSED: the interview. Everything above is exploratory on it. It cannot support the claim.
- HELD-OUT: the 20 GUM training documents the saved habits never learned from (`n % 9 == 4`), gold trees, read once. Of 153 plural they/them/their in gold chains, **23 are in a chain that also has a singular-marked name**, across 9 documents (GUM_podcast_llms 6, voyage_chatham 4, bio_higuchi 3, voyage_socotra 3, ...). That includes people with a singular "they" (Emily, John, Higuchi). 23 is small: it can confirm a large effect and nothing subtle.
- Not available: GUM's test split is not on this machine. A second interview text is a typed gap, asked for from the audio session.

## Measures (held-out, scored once)
Right = the held chain of the pronoun reaches a mention in its gold entity.
- T (target): the 23. Baseline vs arm, paired, exact McNemar.
- Others: the other 130 plural they. Baseline vs arm, paired, exact McNemar.
- Concessions: every name conceded, and whether its gold chain has a plural they. A concession on a name whose gold chain has none is a **false REC**.
- All third-person pronoun mentions: right/wrong before and after.

## Falsifiers (stated before scoring; any one is a negative result and is recorded)
1. T: arm right ≤ baseline right.
2. Others: more pronouns made wrong than made right, with exact one-sided p < .05.
3. Any false REC on held-out.
4. A negative-control test below fails.
5. The truncation test fails (a concession depends on text after it).
6. Dev: NES does not reach the 8 a free plural gives, or the other 47 get worse.

## Predictions
Interview (dev, REUSED): about 29/85, NES 8/38. Held-out: small gain on T (a handful of the 23), zero change on the 130, no false REC. I expect the held-out lift to be too small to be significant; if so that is the finding, not a pass.

## Tests, written first and failing
- A named utility (singular) taken as "they" twice in different sentences is conceded at the second; the first alone is not.
- Negative control: a singular person with a plural "they" for a group nearby is not conceded; a person with "he" is not; two "they" for a group named earlier, with the person between them, do not flip the person.
- Other wordings, not the ones it was built from (a board, a company, a team, a school named by a proper name), conceded; and a place named once with one "they" stays.
- Truncation: cutting the text after sentence k leaves every concession at or before k identical.
- Re-run: same input, same concessions, nothing written twice.
- No hand-set number: the file contains no typed count or threshold (checked by grep in the test).
- Omnilingual: it works over the reader's marks (Number, PronType, Person), not words; a language with no number mark yields no concession and a stated gap.

## ERRATUM 1 (before any held-out scoring; found by the tests, not by held-out data)
Step 1 above judged each name alone. With two names in reach (a test with "Someone" then "Acme") both were credited for the same "they", so a name could be conceded only because a rival was. Corrected: the singulars of every name in reach are let go together, and the difference is credited only to the name the ranker then chooses; held as before otherwise. Nothing else changes. The dev numbers quoted above were found with the uncorrected form and are re-run with this one before being quoted.
