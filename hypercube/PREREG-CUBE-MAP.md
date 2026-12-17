# Preregistration: the blank-spot map

Written 16 Dec 2026, after `RESULT-CUBE-CENSUS.json` and before any one/many or inside/outside signature has been computed, or any marker given more than one coordinate.

## Three signatures, one method

As in `PREREG-CUBE-EOT.md`: profiles of the clause from UD gold readings with the mark hidden, one direction per language and contrast from the train file, the signature the mean over languages, **never including the language being scored**. The 45 languages of `RESULT-CUBE-EOT.json`.

| axis | positive end | learned from | hidden everywhere in the profile, the subject included |
|---|---|---|---|
| possible / actual | possible | Fut - Past; Cnd - Ind Pres (verbs) | Tense, Mood, Aspect, VerbForm, Voice, Evident (never features) |
| one / many | many | Plur - Sing on verbs; Plur - Sing on nouns | **every Number value**, plus the above |
| inside / outside | outside | Person 3 - Person 1 on verbs | **every Person value and PronType**, plus the above |

## Coordinates

A marker's coordinate on an axis is the mean over languages of the AUC of verb tokens carrying it against that language's other verb tokens, UD test files, at least 30 tokens in a language and 3 languages. It is **settled** high or low when the 95% interval of that mean, bootstrapped over languages (2,000 draws), lies wholly above or below 0.5, and **open** otherwise. Test files have been read by the earlier cube runs for possible/actual (REUSED for that axis); no number or person signature has been run on them.

Markers: every value of Mood, VerbForm, Aspect, Voice, Polarity, Evident, Person and Number on verbs, and every attested **bundle** of Person, Number and Mood (e.g. first person plural imperative). A marker is **in a corner** when all three coordinates are settled.

## Predictions that can fail

- H1. **Each signature finds its own contrast in languages it has not seen**: the mean cross-language AUC on the test pairs of its own contrasts exceeds the largest mean from 200 sets of random directions. An axis that fails this is not used for any claim.
- H2. **Cells the table already has, and that built none of the signatures, land on the table's side** in at least two thirds of reached cases: Sub, Imp, Pot, Irr, Prosp possible; Perf, Prog actual; Hab, Iter many; Evident Nfh outside and Fh inside; Clusivity Ex outside and In inside.
- H3. **let's.** First person plural imperative (`Person=1|Number=Plur|Mood=Imp`) lands inside, possible, many: each coordinate on that side of 0.5. Reported also with whether each is settled.
- H4. **Not every corner is empty of markers and not every corner is full**: between 3 and 7 of the 8 corners hold at least one marker. Which are empty is the output; no corner is predicted empty.

Number and Person values will tend to score on their own axes partly through agreement elsewhere in the clause. Their own-axis coordinates are shown and are not evidence for anything.

One run, committed script. Practice: dev files.
