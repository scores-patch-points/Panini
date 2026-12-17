# Preregistration: is *how* "what kind", pointed at the verb?

Written 17 Dec 2026, after `RESULT-CUBE-QUESTIONS.json` (every stable question word without a coordinate is a *how*). The idea tested here was formed after seeing that result. Seen beforehand: how many languages each English sense below has translations into. **No translation has been compared with another.**

## The claim

*What kind of dog?* asks for the Pattern of a thing. *How did it run?* asks for the Pattern of a doing. If they are one question pointed at a noun and at a verb, languages should build the two words alike.

## Material

Translation tables of the English Wiktionary (kaikki.org extract on disk, CC BY-SA; not copied into this repo), by sense:

| | Entry and sense | Languages |
|---|---|---|
| MANNER | *how*, "in what manner" | 153 |
| KIND | *what kind of* (all its translations) | 30 |
| PERSON | *who*, "who? (interrogative pronoun)" | 236 |
| PLACE | *where*, "at what place; to what place; from what place" | 172 |
| TIME | *when*, "at what time, as a direct question" | 161 |
| REASON | *why*, "(interrogative) for what reason" | 196 |
| THING | *what*, "what? (interrogative pronoun)" | 247 |

## Measure

In each language, **likeness** of two senses = the largest, over their translations, of (length of the common prefix) / (length of the longer word), lowercased, in the script given. Identical words score 1. Words that merely share a question prefix (English *wh-*) score something with every class, which is why the test is a comparison between classes.

## Predictions that can fail

Over languages that have MANNER, KIND and the comparison class: likeness(MANNER, KIND) - likeness(MANNER, X), paired, 95% interval bootstrapped over languages (10,000 draws).

- H1 to H4. The interval is wholly above 0 for X = PERSON, PLACE, TIME, REASON, each.

## Verdict

- All four hold: *how is closer to "what kind" than to any other question tested.*
- Some: *partial*, naming which. None: *the idea is not supported.*
- An interval wholly below 0 is reported as reversed.

Printed as description: the same against THING (where *how* leaked in the last run), how many languages use one identical word for MANNER and each class, and up to 15 languages' own words.

## Limits

30 languages at most, weighted to those with active Wiktionary editors and to Indo-European. Prefix likeness misses shared suffixes and roots that are not initial. Related languages are not independent.
