# Construction pipeline: result (2026-12-24, EXPLORATORY)

Plan, pass marks and three amendments: `PLAN.md` (each written before the run it affects). Landed on main as an experiment folder on the owner's yes of 2026-12-24; nothing is installed and nothing under `reader/` changed; `elinor-whole` was only read. No model. Machine load was 50 to 110 the whole time (other sessions), so times here are upper bounds.

## Prior art, and the scores I could verify
| what | does | last score on record | who calls it |
|---|---|---|---|
| Panini `reader/kernel/eot-realize.js`, `eot-rich.js` | meaning to words: order from measured tables, form from a table plus regular endings, marker words; no marks inside a sentence | installed English grammar file: order agreement 0.76, form-table hit 82.4% (300 held-out EWT sentences). REGISTER 2026-12-03 (GUM): word for word 26.8%, in order 79.4% | `train-ud-language.mjs`, Penelope `say-eot.mjs`, `derive-say.mjs`, Zenodotus `claim-realize.js` |
| Zenodotus `claim-realize.js` | a clause rebuilt from copied spans by closed alternations | read only, not rerun | Penelope `derive-say.mjs` |
| Penelope `say-eot.mjs`, `derive-say.mjs` | the live "say" step; six gates | 300/300 soundness (our notes; not rerun) | the chat |
| voice run today, `~/nexus/voice-third/gen.mjs` | many wordings of one meaning; a three-token gate from a few books | did not catch "Harry was so not fortunate"; about half its rewordings not good English | nothing |
The "84% / 0.78" in our notes is not written anywhere I found; the grammar file says 82.4% / 0.76.

## Part 1: the installed realizer, stage by stage (600 library sentences, 131 books, seed `construct-1`)
| | all 600 | English only (489, learned test) |
|---|---|---|
| comes back exactly, marks and capitals too | 5.2% | 4.7% |
| same words in the same order | 16.5% | 14.9% |
| **order** right | 23.3% (agreement 0.745) | 18.6% (0.738) |
| every **form** right | 62.8% | 66.9% |
| a **mark inside** the sentence (all are lost) | 71.3% | 74.0% |
| sentences with a wrong inflection | 173 | 24.5% |
| sentences with a wrong function word | 46 | 6.5% |
| sentences with a/an wrong | 31 | 5.5% |
| sentences with a wrong capital (first word aside) | 148 | 24.7% |
| word choice; words dropped or added | 0; 0 | 0; 0 |
With the right order handed in, 62.8% come back; with the right forms handed in, 23.3%. **Order is the largest loss, then marks inside the sentence, then inflection, then capitals, then a/an.** Inflection faults are mostly irregular verbs the form table misses because the reader's features differ from the table's ("heared", "finded", "bringed", "sended"); function-word faults are mostly contractions written out ("n't" to "not"), which is still English.
By hand (my readings, 60 by seed, shown without the original or the stage): 11 not English or scanning noise at source; of the other 49, **11 good English (22%)**. The papers-and-law shelf holds charters in many languages; Amendment 3.

## Part 2: the strict check
`check.mjs`. Learned from the saved readings of 2,757 training books (2,988,425 sentences, 72.4 million tokens): runs of three tokens, neighbour pairs around a head, and which written form of a lemma stands before which word. It refuses what is *missing where the library would have written it*, and names the table, the pattern and the word. Two designs failed on development books first and are kept as readings: "seen fewer than C times" (accepts only 86% of real sentences at best) and "a run against its halves" (cannot see a swap); Amendments 1 and 2. Frozen settings: `frozen.json`.

| pass mark (held-out, run once) | result | |
|---|---|---|
| A. real held-out sentences accepted, at least 95% | 4,832 of 5,051, **95.7%** | met |
| B. two neighbouring words swapped, refused at least 70% | **65.4%** | missed |
| B. a/an swapped, at least 90% | **97.7%** | met |
| B. a function word replaced by another of its kind, at least 50% | **19.5%** | missed |
| B. a comma moved, at least 40% | **34.7%** | missed |
| C. voice-run sentences I marked bad (45), refused at least 60% | 10 of 45, **22%** | missed |
| C. voice-run sentences I marked good (35), refused at most 15% | 2 of 35, **6%** | met |
| D. dialect speech (WPA narratives, 4,020 sentences, held out of training) accepted within 10 points of ordinary prose | **90.3%** (5.4 below) | met |
| D. early modern (Shakespeare, Marlowe, 3,300 sentences, held out) | **91.1%** (4.6 below) | met |
| E. table under 50 MB | 24.2 MB raw, **4.0 MB** brotli, loads in 1.2 s; built in 1,040 s here | met for shipping; not for building on a phone |
When it refuses a corrupted sentence it points within two words of the fault 87 to 100% of the time.
- "Harry was so not fortunate." still passes. "Reid told a day or two me.", "a hour", "an hawk" are refused; their right forms pass.
- What I marked bad in the voice run is mostly a comma or dash in the wrong place. The check sees a third of moved commas.
- The held-out books include some not in English (Catalan plays the read-ahead kept as English), so A and B are a little noisy.
- Dialect: it refuses real speech such as "dey's full of evil doings" and "an' did", because the form table holds the commoner spelling against the rarer one even when the rarer one is written hundreds of times. Tried after the held-out run (so not a result): refusing a form only when it was seen fewer than 3 times raises acceptance (ordinary 96.2%, dialect 91.7%, early 91.4%) and lowers a/an refusal to 86.5%, because the library itself holds "a hour" 16 times.
- The saved readings hold no questions (the read-ahead leaves them out), so the check has never seen a sentence end in "?" and refuses it. It must be taught from questions before use in chat.
- Typed gaps (hand-set, not measured): the 20-to-1 ratio in the form table, the 5 and 200 sightings before the form table speaks, keeping a closed-kind word as itself at 50 sightings and an adverb at 2,000 in 600 books.

## Part 3: the cheapest fixes
On the Part 1 sample (600):
| | order right | every form right | same words in order | accepted by the check |
|---|---|---|---|---|
| installed realizer | 23.3% | 62.8% | 16.5% | |
| + forms from the library's own readings, a/an from the form table | 23.3% | 81.7% | 19.0% | 62.8% |
| + order tables from the library, candidates ranked by the check | 30.7% | 62.8% | 21.0% | 72.0% |
| + both | 30.8% | 81.7% | 25.3% | 75.5% |
| + both, and swaps the check asks for | 30.7% | 81.7% | 25.0% | 89.5% |
- Order: +7.4 points, pass mark (5) **met**. The gain is the pair table (which of two dependents comes first) measured on the library: alone it gives 31.2%. Swaps the check asks for make more sentences pass the check and none more right.
- a/an: 35 faults to 16, 54% gone, pass mark (80%) **missed as counted**. Of the 16 left, 8 are Irish and other non-English text, 4 follow a word the order moved, 1 corrects the source ("a information"), 2 are scanning noise, and 1 is a real miss (a word cut at a line end).
- Pronunciations: the slim dictionary pack does not hold them (`project.mjs` drops sounds). Not needed for a/an: the learned table gets 97.7%. I did not measure what keeping them would cost.

End to end on a fresh sample (300 English sentences, 71 other books): order right 23.3% to 30.3%, every form right 69.3% to 84.0%, same words in order 17.3% to 25.3%; accepted by the check 87.7%, refused with no acceptable candidate 12.3%; read back by the real reader with the whole claim the same 23.3% to 28.3% (mean share of the claim kept 77.2% to 81.1%).
By hand (my readings; 60 sentences, both wordings mixed and unlabeled; 5 not English at source): **good English 12 of 55 (22%) before, 26 of 55 (47%) after**; pass mark (+15 points) **met**. 15 better, 1 worse ("and on he went" became "and he on went", and the check accepted it).
**The check is not yet strict enough to be the last gate:** of the 48 after-sentences it accepted in my hand set, I marked 24 bad.

Good after: "She was no longer cheerful and full of jokes but stolid and heavy-hearted taking no interest in any thing except her boy Archie." (before: "Was no longer she cheerful but taking no interest in any thing except her boy stolid and heavy-hearted Archie and full of jokes.") "The school brought my disgrace every day to my mind and made every hour for me a bitter one." (before: "The school bringed ... and maked ...").
Bad after, accepted: "I concealed myself by the same Vessel and returned to Virginia and determined be not to carried by the Captain to my master." was refused; "The box was heavy but was so Archer and it wobbled ..." was accepted.

## Stages and owners (written up, not built beyond Panini's part)
1. What to say, and what follows: Penelope chooses, Janus has settled.
2. Order and grouping of claims; who is called what (name, description, pronoun): Penelope. Kept thin: longer text comes from what she expects next, not a routine.
3. Words for nameless referents in the target language: Panini and the dictionary.
4. Form: the library's form for the word under its features, then fewer features, then the installed rules (`formOf`).
5. Order: candidates from measured tables (`linearize`), library pair table first.
6. Surface: a/an and the like from the form table; marks inside the sentence are **not built**; capitals are not held by the meaning.
7. Strict check: `judge`; refuse with a reason, fall to the next candidate.
8. Read back by her own reader: the claim must survive.
`construct()` returns a `trail` of what each stage did; on the log that is what lets her walk back down. A seed per reply would choose only among wordings that pass 7 and 8.

## What I would fix next, in order
1. Marks inside the sentence (lost in 74% of sentences): the meaning layer drops them; keep where each stood against the tree, as the voice run began to.
2. Order within a clause: the pair table helps; the rest needs the words themselves, not their kinds (both orders exist for most kinds, which is also why the check passes them).
3. The check: teach it from questions and speech; make the form table judge only lemmas whose form the next word really decides; add word-level evidence for neighbours.
4. Capitals: keep them in the meaning (a proper name's lemma), not guess them.

## Where the quoted sentences come from
Every library sentence quoted here is from a public-domain book in the library: Venture Smith's narrative (1798), W. G. Eliot, *The Story of Archer Alexander* (1885), the DocSouth narrative filed as `neh-story`, José Rizal's memoirs in the Gutenberg translation (no. 30278), the WPA slave narratives (a United States government work), A. H. Abel, *The American Indian as Slaveholder and Secessionist* (1915) and M. L. Putnam, *Fifteen Days* (1866) for the two voice-run faults. The hand-read sentences themselves are not in git; the mark files hold numbers only.

## Ran and read
Ran: everything in this folder (`part1.mjs`, `vocab.mjs`, `learn.mjs`, `learn-grammar.mjs`, `tune*.mjs`, `final.mjs` once, `voice-check.mjs`, `part3.mjs`, `aan-left.mjs`). Read only: `claim-realize.js`, `say-eot.mjs`, `derive-say.mjs` headers, REGISTER, the voice run's plan. Not looked at: the archived khora chat engine. Not run: Panini's gate (no file under `reader/` was touched).

## Files
- In the work folder (not in git): `PLAN.md`, `RESULT.md`, scripts, `*-output.txt`, hand marks (`part1-hand-marks.json`, `voice-80-marks.json`, `part3-hand-marks.json`) with their blind files and keys, `frozen.json`, `tables-train/` (the learned table; sha256 of `runs-B3.keys` 9f0b04d549a609bd…, `dep.keys` ed7a4a15276d21a4…, `forms-before.json` c23c534c82d77616…), `grammar-library.json.gz` (237fd1caa3ec6b03…), `vocab.json` (57c54e4be05861e2…), `splits.json`.
- In Panini: `experiments/construct-pipeline/` (this folder): the scripts, the plan, this result and the frozen settings. Placed under `experiments/`, not `reader/`, because the saved readings are named by the content of `reader/`; a file added there would orphan them.
