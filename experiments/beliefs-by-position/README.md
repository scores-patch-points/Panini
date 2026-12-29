# Which word a word is, believed only where two hands agree
2026-12-29. Two English Bibles read whole by our reader, each paired with the Hebrew by its own hand. Rules written before any belief was made: PREREG.md. Results: TEST.txt, LOOK.txt, SIZES.txt.
The parts: `chain/word-places.mjs` (panini) sets the places down, `place-totals.mjs` (janus) counts them and pins the count to the full record, `places-held.mjs` (penelope) holds or doubts. They meet only on the log.

Beliefs from 30 books, asked of 9 others:
1. **Held.** Where a clue makes her believe a word is something other than its common meaning, King James bears her out 63.8% of the time, the common meaning 17.2%: +46.6 [31.1, 67.0].
2. **Held for King James.** Clues that only one hand vouched for were worse than the common meaning there: -22.3 [-29.8, -10.9]. In the Berean Bible, whose own hand gave them, they helped (+23.6), and the difference between two hands and one is not shown (+14.7 [-29.1, 30.2]). So one hand's clues are partly that translation's habits.
3. **Held, small.** Counts from the Berean alone, asked of King James: +1.55 [0.13, 2.55] over the commonest answer.

What it does not show. Such beliefs are few: they spoke at 367 of 39,535 King James places in the test books, on 61 words. Without the commonest ("Lord") the gain is 36.8 on 304. For "man", "heart" and "god" they gain almost nothing.
Several pairs are one Hebrew root written as two dictionary words (heart, ear, salvation): a finer cut than a reader may need. The King James was known to the later translators, so the two hands are not strangers. It is all one library: nothing here says it carries to other matter.

Sizes, both Bibles, 421,910 places: beliefs 35 KB, totals 3.3 MB, full record 10.3 MB. The record was 2.4 times the totals at 5 books and 3.1 at 39: it pulls away slowly.
Not kept here: the texts, the pairings, the readings, the record. The scripts expect them beside the folder of ../word-by-own-reading.

`out.mjs` and `sizes.mjs` run janus's own functions and live in janus `eval/beliefs-by-position/` (moved 2026-12-29, unchanged).
