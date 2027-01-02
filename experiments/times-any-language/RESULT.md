# Questions and times in any language

Read from Panini 6d57180 (2027-01-01). Found behind questions to a person's own notes: once English ones answered, the same notes in Spanish, German, French and Portuguese answered none.

Four faults, each at its own stage, earliest first.

1. **Whose language is it** (`tables/language-vouch.json`). Only English had a counted floor, so a Spanish note was left unread and "Lukas reparierte das Fenster." was read as English, whose dictionary holds most of those words. Floors are now counted for the other languages with a treebank here (the same recipe and seed), and a reader names the languages a text may be in (`options.languages`). Nobody who names none sees any change: English alone is asked, with the same passage size.
2. **Is anything asked** (`asking-words.js`). "Quando a Joana vendeu o carro?": "quando" was read as a word joining the main doing to nothing, and "quem" as a relative of nothing. "Was reparierte Lukas?": what was mended did the mending. The table was also rebuilt from the dictionary of 2026-12-31 (5,280 words; 91 added, 9 gone), which has Portuguese "quando".
3. **What names a time** (`tables/noun-kinds.json.gz`, new, `scripts/build-noun-kinds.mjs`). The role tables of Spanish and Catalan say of themselves that no lexicon of time and place nouns was held, so "en agosto" was a place. What a noun is first explained by ("März": "March") is a time or not, in 203 languages. The two tables were learned again from the same trees with it.
4. **A language with no role table** (`karaka-total.mjs`). Every phrase with a marker was left without a role. The marker's own definition (`tables/markers-by-gloss.json`, used until now for "the money is under the bridge" alone) names it, and a time under it says when.

## Roles, the reader's own rows, right of all marked (score.mjs gold, dev files, REUSED)

| language | before | after | times before | times after |
|---|---|---|---|---|
| Spanish (AnCora) | 4,392 of 6,671 | 4,550 | 613 of 1,066 | 696 |
| Catalan (AnCora) | 3,653 of 5,367 | 3,757 | 601 of 948 | 656 |
| English (UP EWT) | 2,159 of 2,918 | 2,159 | 312 of 445 | 312 |
| German (UP 2) | 309 of 812 | 395 | 0 of 210 | 35 |
| French (UP 2) | 1,060 of 1,921 | 1,286 | 0 of 376 | 154 |
| Portuguese (UP 2) | 834 of 1,484 | 953 | 3 of 236 | 48 |
| Finnish (UP 2) | 448 of 1,186 | 481 | 0 of 253 | 33 |

The last four were not looked at while it was built, but for choosing between three ways of filing a time (below). Their marks were carried over from English by a program, not laid by people. Every whole-score gain's 95% interval is above zero. Doers fall by 4 of 485 in Spanish and 1 of 156 in Catalan; both intervals reach zero.

**Which lexicon.** Spanish, with the wordnet's list (Open Multilingual Wordnet, no German in it) 4,452, with the dictionary's 4,467, before fault 4 was mended. English words filed by any sense, by the first sense alone, or by the first sense unless it is unknown or neither: 4,543, 4,529, 4,550 in Spanish; the first alone was lowest in six languages of six.

## Asking words, on the trees' own questions (asked.mjs)

Trees, fifteen languages' train files: an asking word of place, time or reason stands as a joining word on the main doing of a question 14 times (12 in English, 2 in Indonesian).
Changed by the mend: Dutch 48 words in 2,508 questions, nearly all "Wanneer", which becomes the adverb its trees have (they write no asking mark, so the strict count says 1 right, then 2); Portuguese 16 words in 182, 1 right, then 11; French 3 in 300; German, Spanish, Swedish and Romanian none.
"What" beside a name is the object in 26 of 29, beside a pronoun in 209 of 228, beside another noun in 108 of 156: only the first two are mended, and a noun whose article too is in the doer's case.

## Notes (notes.json: written by hand, three to seven questions a language; asked through Tekne's step; before: Panini 6d57180 with Tekne 4d2df03, so Tekne's own mends of the same day count in the difference)

| | before | after |
|---|---|---|
| English | 1 of 6 | 6 of 6 |
| Spanish | 0 of 5 | 5 of 5 |
| German | 0 of 4 | 4 of 4 |
| French | 0 of 4 | 3 of 4 |
| Portuguese | 0 of 4 | 4 of 4 |
| all with an answer | 1 of 23 | 22 of 23 |
| questions the notes do not answer, one a language | 5 of 5 left unanswered | 5 of 5 |

## Typed gaps

- "Marie a vendu la voiture en août": the month is hung on the car. "Was kaufte der Mann?": the article is read in another case, so nothing is mended.
- "Quando è stata venduta la macchina?": the Italian passive is read as active.
- A word explained in a longer wording ("the eve of a feast") is no time. Greek's question mark is not known as one.
- Turkish and Basque were counted and not kept: 1.1% and 2.2% of passages fell on the wrong side, over the recipe's one in a hundred.
- A language with no treebank here has no floor and its notes stay unread; the reader says so (`no_floor`).

### Found 2027-01-01, in the whole chat

- Mended: Dutch "wanneer" read as a joining word that hangs as an adverb (asking-words.js); Dutch "waar" and 189 other words whose meanings split evenly had no slot (build-asking-words.mjs).
- Parse: "Lucas repareerde het dak in maart" hangs the month on the roof, as the French one above; "in Gent" too. "When" and "where" then find nothing.
- Later than the parse, stage not yet found: "Waar slaapt Emma?" (notes: "Emma slaapt in de tuin.") is parsed rightly, with its slot, and gets "Waarom?". Any "waar" question with no answer found gets that reply, and not "Ik weet het niet".
- Later than the parse, stage not yet found: Russian notes are answered 0 of 2 ("Анна поехала в Москву." / "Куда поехала Анна?") though that pair is parsed rightly. Whether Russian has a floor was not looked at.
- Language: "Куда поехал Иван?" in a talk in Russian is answered in another language ("Не знам").
