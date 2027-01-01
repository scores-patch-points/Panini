# "When was the fence painted?": the fence did the painting

Read from Panini 14dbda3 (origin/main, 2027-01-01). The fault came from a question to a person's own notes: "When was the plumber paid?" and three like it found nothing (0 of 4), though the notes said it.

**Earliest wrong stage:** the English codec's parse. "was" is tied to "painted" as a copula (or hung on "when"), so "painted" stands in a place with no helper, is read a plain past (feature-place.js), and the fence is the doer. EWT train holds 8 passives asked with the helper before the subject.
**What already said otherwise:** `tables/predicate-witness.json`, `helper.takes`: beside "was" the trees give a verb a present participle (136), a passive participle (279) or a base form (6), never a past tense. `helperForm` left copulas out, and any helper that takes more than one form.
**The mend:** `helpedReading` (ud-parser.js). Among the forms the helper takes, the likeliest for this word, of the readings it or its longest shared ending was met with; a finite helper hung on a part of the verb that has no subject of its own is the verb's. No new counts, no word named.

Trees, our own tags and parse, only the rows it changes, right by the trees before and after (`score.mjs`; EWT dev is REUSED, the rest met here for the first time but looked at while the step was made, so EXPLORATORY):

| trees | verbs changed | before | after | helpers changed | before | after |
|---|---|---|---|---|---|---|
| EWT dev, 1,901 sentences | 17 | 0 | 12 | 10 | 0 | 6 |
| PUD, 1,000 | 19 | 0 | 16 | 17 | 1 | 13 |
| GUM test, 1,452 | 14 | 0 | 13 | 15 | 1 | 10 |
| LinES test, 1,119 | 17 | 1 | 13 | 8 | 3 | 3 |
| Romanian RRT test, 729 | 2 | 0 | 1 | 0 | | |
| Danish DDT test, 559 | 0 | | | 0 | | |

English together: verbs 1 -> 54 of 67, helpers 5 -> 32 of 50.

Most of what stays wrong is a word the tagger called a verb and the trees an adjective ("should I be embarrassed"): wrong before, wrong after.

ParTUT writes no voice on its participles, so it cannot score this. CHILDES calls "you're finished" a plain helper where EWT calls it a passive one (helpers 8 -> 4 of 14 on an earlier form of the step).

Whole reads (`whole.mjs`), the passives whose subject is read as the one done to:
- `built-on.json` (the step was built on these): 5 of 17 -> 17 of 17.
- `fresh.json` (written before its first run; its weighing was mended after that run): 6 of 18 -> 16 of 18 at the first run, 17 of 18 now. The 14 others in it read as before or better.

A finite helper hung on a non-predicate part of a verb (`hung.py`): EWT train 0 in 12,544 sentences, GUM train 1 in 11,314, Romanian, Swedish, Danish and Czech tests 0 in 22,700, Spanish GSD 14 in 14,187 (mostly descriptions and places).

Cost: of the 49 made-up copula questions (`reader/tests/data/short-sayings.jsonl`, held) one fewer has its copula called one, a participle the trees file as an adjective; that floor is 44, was 45.

**Typed gaps.** `what_subject`: "What was stolen?" has no role on "What", before and after. `no_place_table`: a language with no `ud-featctx` table is read as before (German, French, Spanish, Swedish). `voice_not_written`: where a participle writes no voice (Romanian), a copula on it stays one. `codec`: the parser still learns these askings from 8 trees; this step reads over it.
