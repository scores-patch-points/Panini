# One reading, on the hub: result (2026-12-21)

Marks: ONE-READING-PREREG.md (956d60c). Every sentence set here is REUSED: these numbers say the wiring carries what was already measured, not that it reads new text better.

| mark | result |
|---|---|
| C1 negation gold (80), front door only | Stanza 66 to 73, own parser 65 to 69; none lost in either. PASS |
| C2 story chain with no parser of its own, 184 pairs reread | set 1: force 16, frame 15, many 15, denial 13 of 16 each, as the last run; set 2: 24 of 24 and 1 of 16; set 3: 19 of 28 and 2 of 20. PASS, with two notes below |
| C3 other languages | nine of ten probed give the same rows byte for byte; the tenth (Portuguese) has no parser here, before or after. PASS |
| C4 Panini tests, givers | the same 3 failures as before; 247 reported and 352 own, of 404 each, as filed. PASS |
| C5 lesion | a reading on the hub: the parser is not asked; removed: it is. PASS |
| C6 Elinor's behaviour check | 97 of 97 lines unchanged. PASS |
| C7 gate | catches a planted bypass; two files inside Panini stay named as OPEN. PASS |

## Notes on C2
The story chain had been going round a repair the front door already made: it filed "wept" under go, "lent" under loan, "wore" under ware, "fed" under fead. 21 rows differ in the 184 pairs, and those are now right.
- p86: the same verdict; the reason now says "shred" where it said "shredded". The scorer compares the reason too, so it prints 95 of 96.
- r43 ("wept" / "Never once ... did the witness weep"): "not same" became "cannot tell". The earlier verdict was right for a wrong reason (weep read as go). The denial there is still missed: the parser hangs "never" on "once".

## Givers through the front door (no mark was set)
251 reported (bare 247) and 350 own (bare 352), of 404 each. English is identical. Spanish +3 and -2, Hebrew +1: their codecs split words themselves. Elinor reads those languages this way now.

## Still wrong
"Nobody but X" and "no longer" with our own parser (69 of 80; right with Stanza), "no doubt / no wonder", "not only X but also Y", "hardly", and every denial carried by meaning ("failed to", "without").
Where a denial lands is settled for English only; the reader says so for any other language.

## Not on the one path yet
- Panini: reader/the-fold/pharos-reading.mjs, reader/the-fold/read-quality.mjs.
- Bateson: say/book/book.mjs, say/onepath/onepath.mjs, and older experiments that load a model (answer.mjs, described.mjs, learn-stop.mjs); none is loaded by the live chat.
- the-fold: frontier/janus-read.mjs.
- The library's older checkout (native/reading.js) is a full old copy of this reader. The newer checkout re-exports this one.
- Penelope's kit still takes an older English parser from that copy.
