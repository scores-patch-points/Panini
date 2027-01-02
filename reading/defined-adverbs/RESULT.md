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

## Other languages (each with its own parser; before to after)
| set | denied, found | not denied, called denied |
|---|---|---|
| `set-langs.json`, eight languages (fresh; their parses of other sentences had been looked at) | 15 to 26 of 32 | 8 to 1 of 32 |
| `set-langs-2.json`, six languages not looked at | 7 to 12 of 18 | 5 to 2 of 18 |

Passes. The three misses opened are the tagger's: Dutch "amper" read as a preposition, Italian "dorme" as an adjective, French "à peine" hung on the letters. Also missed: Portuguese "mal" and "nem", Danish "næppe", Ukrainian "ледве", Catalan, German and Swedish "not only" hung on the verb.
