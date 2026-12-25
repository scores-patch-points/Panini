# Which gold-free signals tell the truth

**Bottom line.** MISSED. No signal reaches the bar pooled (the mark asked 3 of 5), under either set of priors. One signal carries real news: the round trip. Where it holds, 16.8% of sentences are wrong on root or subject; where it fails, 47.2%. Its ratio at equal length is 1.80 (published) and 1.81 (local), far above its dealt line of 1.07, but under 2.0. It is shown honest in 18 languages. The dictionary signal tells nothing. The loop may use only the cells of `HONEST.tsv` that say yes: 19 of 415.

## Words

- **Signal**: a test the reader runs on a sentence by itself, with no trees (gold-free: no human-marked answer).
- **Accusation**: the signal says "this sentence may be read wrongly". It never says how to read it.
- **Wrong**: by the trees, the reader's root (main predicate) is not the trees' root, or a subject of the trees is not read as subject of the same word.
- **Ratio**: how many times as often accused sentences are wrong as unaccused sentences of the same language and the same length (Mantel-Haenszel over exact lengths).
- **Dealt line**: the same accusations shuffled among the language's sentences by seed, 200 times; the 198th ratio in rising order. A real ratio must be above it.
- **Select**: the dev file of a treebank (the board's split, at most 300 sentences a language). No held-out sentence is read here.

## The five signals (`scripts/signals.mjs`)

| signal | accuses a sentence when | silent when |
|---|---|---|
| dictionary | a word's class is less likely with the dictionary's sorts for it than with no dictionary (`tables/word-sorts.json`, the language's own entry) | no entry, no dictionary, or no word held |
| same | read again with the closing mark cut off and every letter lowered, the reading differs (the mark is the reader's own last word when the reader classes it as a mark) | nothing to cut or lower |
| trip | read, said back by the language's own way back (`ud-grammar-<stem>` in the priors), read again: the ties differ | the priors hold no way back |
| rivals | the parser's three best parses do not hold the same root and subject ties | the beam gives one parse |
| person | a subject and its verb (or the verb's helper) both carry a person and the persons differ | no such pair |

One mechanism for every language. No language is named, no word is typed, no pattern is matched on text. The signals change no reading and write no table.

## Run it

```
# the accusations (numbers only, one file a language; one language a process, one after another)
node scripts/signals.mjs --split=select --priors=<priors folder> --out=<folder>          # needs HL_DOOR, UD_TREEBANKS and a read's environment
node scripts/signals.mjs --text=<file, one sentence a line> --language=<stem> --priors=<priors folder> --out=<folder>     # text without trees
# the honesty tables, from the accusations and the board's scores of the same sentences
node scripts/signal-honesty.mjs --run=published:<signals folder>:<board scores folder> --run=local:<signals folder>:<board scores folder> --out=eval/signals
node --test eval/signals/signals.test.mjs
```

`--split` reads the board's split door (`eval/scoreboard/splits.mjs`; until the board lands, hand its path with `--splits=`).

## The tables here

- `HONESTY-published.tsv`, `HONESTY-local.tsv`: every signal, pooled (`ALL`) and by language: sentences, how often it can speak, accused, wrong among accused, wrong among unaccused, the ratio, the dealt line, and whether it passes.
- `HONEST.tsv`: language by signal, "shown honest" under both priors (ratio 2.0 or more and above the dealt line). **The loop may let a signal point at sentences only in a cell that says yes.** A signal never labels a sentence and never teaches a table.

The bar (2.0), the 200 deals and the 99th percentile are typed lines from the plan of 2026-12-25, fixed before any score. They are declared, not measured.

## Result (select, main `23bc565`, 2026-12-25)

83 languages, 15,585 select sentences, 42.3% of them wrong on root or subject. Published priors; local in brackets where it differs.

| signal | can speak | accused | wrong among accused | wrong among unaccused | ratio at equal length | dealt line | passes |
|---|---|---|---|---|---|---|---|
| dictionary | 9,651 | 6,633 (6,635) | 47.4% (47.3%) | 38.5% | 1.03 | 1.07 | no: under its own dealt line |
| same | 15,214 | 8,318 (8,313) | 47.6% | 36.2% (36.1%) | 1.16 | 1.05 | no |
| trip | 15,284 | 13,040 (13,036) | 47.2% | 16.8% | 1.80 (1.81) | 1.07 | no |
| rivals | 15,375 (15,374) | 4,856 (4,858) | 42.9% (43.0%) | 42.0% (41.9%) | 1.18 | 1.06 | no |
| person | 1,589 (1,588) | 281 (280) | 57.3% (56.8%) | 42.0% | 1.22 (1.21) | 1.19 (1.20) | no |

The raw shares are not length-matched: long sentences are both accused more and wrong more. The ratio column is the fair one.

- **Shown honest by language, both priors** (`HONEST.tsv`): the round trip in arb, dan, est, eus, heb, hin, isl, ita, lat, lav, lit, pol, ron, rus, slk, ukr, wol, ydd; person in bul. Nothing else. The Bulgarian cell rests on 3 accused sentences (2 wrong): it passed the rule as fixed, and is most likely chance.
- **English**: under the local priors the round trip (2.10, line 1.69) and the rivals (2.13, line 1.67) pass; under the published priors they do not (1.81 against a line of 1.83; 1.72 against 1.81). So English is not shown honest.
- **The round trip accuses 84% of sentences.** It points almost everywhere. Its news is in the sentences it clears, not in the ones it accuses.
- **The same-reading test** fails in 8,318 of 15,214 sentences that have a closing mark or a capital (54.7%). That is a count of the fault itself, with no trees needed.
- Same bytes twice: 82 of 83 languages gave the same bytes under the two priors folders (which differ in the English parser only); eng, tur and hin were logged a second time under the published priors, same bytes; the tables were made twice, same bytes.

### What was learned (the builder's reading, an agent's judgement; the figures below were looked at after the fact on select and are not part of the mark)

- **The rivals do not rival.** The beam's three best parses differ at the tail. They disagree on root or subject in 46% of sentences of 1 to 5 words and in 19% of sentences over 40 words, where the reader is wrong most. The beam's best parse is also not the reader's own reading (the reader takes its greedy parse), and the signal as planned never compares the two.
- **The dictionary speaks against right readings.** It holds helper words, case words and articles under open sorts (verb, noun, adverb), so a rightly read helper is "less likely with the dictionary". It accuses 69% of the sentences it can speak for.
- **Counting accusers gives a slope.** No signal accuses: 8.6% wrong (717 sentences). One: 31.7%. Two: 42.6%. Three: 51.4%. Four: 55.6%. Five: 69.6% (23 sentences). Not length-matched.
- **The round trip follows the root more than the subject**: ratio 2.09 against a wrong root alone, 1.68 against a wrong subject alone.
- **The measure has a blind spot, fixed before the scores and left as fixed.** Where no unaccused sentence is wrong there is nothing to divide by, so no ratio and no "honest". Spanish: 41 sentences pass the round trip and none of them is wrong (French: 33, none wrong); neither is counted.

### Next to try

1. Turn the round trip round: use "the round trip holds" (and "no signal accuses") to pick sentences that are probably right, and point the loop at the rest by how many signals accuse. Fix that measure before scoring, on a fresh fold.
2. Rivals that differ where it matters: the best parse under each candidate root, compared with the reader's own reading.
3. The dictionary test only where the table's own entry has learned the class from that sort (the weighed tagger's margin), not the bare share.
4. A measure that can score a signal whose cleared sentences are never wrong (a difference of shares at equal length, not a ratio).

## Limits

- Select only. Main's own tables had their weights fitted on select, so main reads select a little better than new text.
- "Wrong" is root or subject only. A signal that finds a wrong class or a wrong feature, with root and subject right, gets no credit.
- About 400 language-by-signal cells are each tested against a 1-in-100 line. A few can pass by chance. Small languages (under 30 select sentences) can hardly pass or fail.
- The round trip can fail because the way back is weak (word order, forms), not because the reading is wrong.
- No native speaker and no second checker looked at any accusation.
