# "Sold in August" was a place

Read from Panini 811165b (2027-01-01). Found behind a question to a person's notes: "When were the tickets sold?" did not take "The tickets were sold in August."

**Earliest wrong stage:** the role table's back-off (`reader/adapters/text/karaka-total.mjs`). The kind of the thing was known ("in", a time: kāla 0.85), then the verb's own count, which mixes times and places ("sold in": place 14, time 6 or so), was laid over it as if it were the finer mark: place 0.54, time 0.42.
**The mend:** the verb's kindless count multiplies by how much more it asks for a role than the same marker does at large, as a place does in `feature-place.js`. A count of that verb with that kind of thing is still the finer mark and is laid over as before.

| measure | before | after |
|---|---|---|
| human role marks, English (UP EWT dev, REUSED, reader's own rows) | 2,140 of 2,918 | 2,143 of 2,918 (+3; 95% of resamples -0.1 to 0.3 points) |
| of them, times | 308 of 445 | 312 of 445 (+0.9 points; 0.2 to 1.8) |
| of them, places | 121 of 196 | 121 of 196 |
| of them, doers by phrase | 93 of 173 | 92 of 173 |
| AnCora role marks, Spanish dev | 4,385 of 6,671 | 4,392 of 6,671 (+7; -0.0 to 0.2 points; times +4) |
| AnCora role marks, Catalan dev | 3,592 of 5,292 | 3,597 of 5,292 (+5; -0.1 to 0.2 points; times +3) |
| `times-and-places.json`, 24 sentences written first, 23 with the phrase on the verb | 19 of 23 | 23 of 23 |

The whole-score gains are small: in each language the interval for all roles together touches zero. For times alone it is above zero in English and Spanish. No role has its whole interval below zero.
