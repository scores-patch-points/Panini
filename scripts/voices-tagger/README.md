# How the voices-first training set and word neighbourhoods were made (2026-12-14, EXPLORATORY)

The results and their limits are in `REGISTER.md` ("Word neighbourhoods as a smell for verbs"). `R` is the folder
holding the sibling checkouts, `S` a working folder.

1. `smell-count.mjs <left-out-sources.txt>`: word and neighbour counts from raw Zenodotus text, voices first.
2. `smell-cluster.py <S>`: those counts into `WordClusters@1`.
3. `compose.py <Zenodotus> <parser-run folder> <S>`: earlier silver sentences, grouped into voices and other.
4. `sample-voices.mjs`: more sentences from the voice files.
5. `parse-voices.py <S>`: Stanza labels for them (`STANZA_PYTHON`, `STANZA_MODELS`).
6. `build-voices-train.py <S> <parser-run folder>`: EWT train plus silver, voices two to one.
7. `train-full.mjs <train.conllu> <out.json.gz> <clusters.json>`.

It does NOT run as it stands. Not in this repo: the silver sentences from the earlier parser run, the list of
voice files (made inline and not saved), and the labelled output. The Stanza models that label were partly trained
on non-commercial text: whether a model trained on their labels may be released is undecided, and none is shipped.
