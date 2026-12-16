# Falsifying the placements in `tables/marker-translation.json`

16 Dec 2026. A reading of results that already existed, **not a blind test and not a new experiment**. The placements were made before these results were read. Nothing here was run on a model. The test that would settle them is `PROMPT-EMBEDDING-ABLATION.md`, which has not been run (a session on the owner's machine started it on 16 Dec 2026; no result yet).

Evidence used: the Bateson repository's `UD-INDEPENDENCE-PREREG.md` and `data/ud-feature-cooccurrence*.json` (token co-occurrence over 34 UD treebanks, Cramér's V against a permutation null), and its `LINGUISTIC-MARKERS-RESEARCH.md`. The second was written from pages fetched through a summarising tool and recalled literature; it says so, and everything taken from it is a **lead, not a fact**.

## How the table now holds a placement

A row's placement is its first candidate. A row may hold alternatives that are still live, each with its evidence and a `status` computed from the directions of that evidence (`untested`, `for`, `against`, `mixed`). An axis the live candidates disagree on is `superposed`: it narrows nothing when a figure is typed, and it keeps the candidates that would narrow it. "No placement on this axis" is a live candidate, not an absence. Weights are never typed in. This follows rule 11 (a revision is a new entry, never an erasure) and rule 13. It is the same shape as a marker's region on a semantic map (see `PRIOR-ART-MARKERS.md`).

## What the data say about the axes themselves

| claim the cube makes | what was measured | reading |
|---|---|---|
| one/many is independent of possible/actual | Mood × Number: median V 0.071 over 20 treebanks, 17 below 0.2, none at or above 0.5 | survives, in these annotations |
| inside/outside is independent of possible/actual | Evident × Tense: median V 0.507 over the 6 qualifying treebanks, all Turkish; Evident is annotated on verbs in 11 of 34 treebanks, 8 of them Turkish | **cannot be assessed from UD marks, and where it can, it is entangled with tense** |
| inside/outside is independent of one/many | not measured; Clusivity was counted (4 of 34 treebanks, 191 tokens) and not analysed | untested |
| a person placement is harmless | Mood × Person: median V 0.416 over 20 treebanks, 6 at or above 0.5 | **ties inside/outside to possible/actual through person** (the likely reason, imperatives being second person, was not checked) |

So the middle cube's independence is supported for one pair (possible/actual with one/many), and not for the pairs that involve inside/outside. That is the same ordering the research file reached from the literature, and it was not unexpected.

## Placement by placement

| row | original placement | verdict | superposed with |
|---|---|---|---|
| Number=Sing, Plur | one / many | **survives** (Mood × Number above). Number is a family (dual is not collective); the table leaves Dual open | — |
| Evident=Fh, Nfh | inside / outside | **against**: annotated almost only in Turkish, partly fused with tense, and Fh is read as an annotation default in five treebanks | possible/actual, as epistemic modality (literature only) |
| Person=1, 3 | inside / outside | **against** as an independent placement: ties that axis to possible/actual | no axis: person is its own dimension (literature) |
| Clusivity=In, Ex | inside / outside, basis `meaning` | **basis was wrong.** Nothing in the meaning of "inclusive" says inside in the cube's sense. Changed to `derived`, and many (+1) added: clusivity is non-singular by definition | no axis: a person-by-number product |
| Mood=Imp | possible | **mixed**: listed among irrealis categories, but "to be made actual" | no axis |
| the four kāraka roles | outside/inside, actual/possible, from the Karaka page | **against** (unverified recall): roles are slots on the small cube, not epistemic axes. Their only support was a page marked derived | slot only, no middle-cube axis |
| Tense=Fut | possible | neutral: modal origin of futures is unverified recall; Sanskrit fuses tense and mood | — |
| every other placement | as in the layer file | **untested**: no result bears on it | — |

## What changed in the table

- Clusivity: `inside_outside` and `one_many`, basis `derived`, note on why. (The first correction made from this reading.)
- Eleven rows carry live alternatives, so their weak axes are `superposed`. Nothing was deleted. The original placement stays as candidate 0 with its evidence against it, and the alternatives are marked `untested` or `for` on the strength of literature leads alone.
- Rows with no entry in `marker-candidates.mjs` have one candidate and the status `untested`.

## What this does not do

- It does not show any placement is right. A placement with no evidence against it is `untested`, not supported.
- The co-occurrence measure is blind to two features in different slots, and agreement features share a word mechanically; the Bateson result says so. A low V does not show the axes are real.
- Eight of the eleven treebanks that annotate Evident are Turkish. Any claim about evidentiality from UD is a claim about one language family.
- The treebanks were not sampled blind; the extension was chosen to find Evident.
- Superposition here records disagreement between placements. It is not a claim that the model stores the axes in superposition (see `PRIOR-ART-MARKERS.md`); whether it does is one thing the ablation can show.
