# Adverbs that deny by their definition: result (2027-01-01)
English, our own parser, Wiktionary of 2027-01-01. The sets' author is the rule's author; they are not blind.

| set | denied, found as denied | not denied, called denied |
|---|---|---|
| `set.json`, round 1 (fresh) | 0 to 20 of 20 | 2 to 5 of 20, **fails** |
| `set-2.json`, round 2 (fresh) | 0 to 20 of 20 | 4 to 3 of 20, **fails** (1 a fault of the key) |
| `set-3.json`, round 3 (fresh) | 8 to 20 of 20 | 7 to 0 of 20, passes |
| the older 80 sentences (REUSED) | 67 to 70 of 80 right, none lost | |

Still wrong: "no wonder" (its dictionary entry has no meaning in it). "He hardly sleeps when he travels" is left as said, like "had hardly slept when". Other languages' words of this kind ("kaum", "ya no") are not touched here.
Run: `node reading/defined-adverbs/run.mjs set-3.json`.
