# Calibration of the surface-finding method: can ants, embeddings and ablation recover a slot table whose answers we already hold? Preregistration (2026-12-01, nothing run)

Owner, 2026-12-01: "do it" (the plan to find, for a codec, the surfaces of each position of the grammatical hypercube by ants, embedding nomination and ablation; first a calibration on a table whose truth is known). Positions: 6 layers x 27 phaseposts (`PREREG-RECURRENCE.md`, `RESULT-RECURRENCE.md`: 111 of 162 are empty under the only typing). This run is NOT about the empty positions. It asks whether the method finds anything at all where the answer is known.

## The truth held out
`tables/ud-whslots-<code>.json.gz` (Panini): 52 question adverbs in 13 languages (cat 1, ces 9, eng 6, gle 2, hat 1, hye 8, ind 6, lav 3, lit 5, ron 5, slk 3, slv 1, wol 2), each with the slot its Wiktionary gloss names: **place** (adhikaraṇa), **time** (kāla), **reason** (hetu), **source** (apādāna), **manner or degree** (kriyāviśeṣaṇa; the two merged here for power). That gloss is the giver. **The method never sees a gloss, a table entry, a dictionary, or the word's English translation.** It sees the language's treebank TRAIN text only (the same file the Panini tables were built from) and the language's UD annotation of everything except the question words' own slot.

## The task, per word, leave one out
Candidates: the lemmas the table lists (52). For each, name its slot from {place, time, reason, source, manner-or-degree}. One prediction per word, made from corpus evidence in the same language only. (Candidates are given, so this is classification of a known surface, not discovery of the surface. Discovery is a second, later test.)

## The three nominators (each fixed here; none tuned after seeing the result)
- **N1, the ant trail (complementarity).** For a word w, over the clauses it stands in (its head and that head's dependents), count which adjunct slots the clause already fills. A question word fills a slot, so the clause lacks a filler of that slot. A clause's filled adjunct slots are typed by `karaka-total.mjs` from the *marker and case tables* (adhikaraṇa, kāla, hetu, apādāna, karaṇa) and by UD relations (advcl with a mark: hetu), never from `ud-whslots`. For each slot s: depletion(w, s) = 1 - P(clause has an s-filler | w present) / P(clause has an s-filler | verb present, no question word). The trail for (w, s) is that depletion with the standard error of a proportion; the nominated slot is the largest significantly positive depletion (one-sided, 5%); none significant: no nomination. Manner-or-degree has no filler type in the table; it is the nomination when no other slot is depleted and the word has at least 10 clauses.
- **N2, the embedding (nearness only).** The words that fill slot s in this language (the lemmas of the obl/advcl dependents typed s in the corpus, by N1's typing) give a centroid per slot. The nomination is the slot whose centroid is nearest the word's own vector, using the multilingual sentence embedder the chat already runs (the-fold embedder). If that service is not available on the day, N2 is a typed gap and the verdicts below use N1 and N3 only. N2 nominates; it never decides.
- **N3, ablation (the judge of N1, not a nominator).** Remove the nominated word's clauses from the corpus and recompute the slot's overall filler rate; compare with removing the same number of random clauses (200 draws, seeded) of verbs without a question word. A word's nomination is **carried** when the removal changes the rate by more than the 95th percentile of the random removals. A nomination that is not carried counts as no nomination. (The earlier strong form of the removed-unit sniffer was falsified; nothing is licensed from ablation alone.)

## Scoring and what kills it (one run)
- **Metric:** accuracy over the words with a nomination, and coverage (the share of the 52 that get one), for each of N1, N2, N1+N3 (N1 carried). Per slot: recall.
- **Baselines:** (a) the majority slot of the 52; (b) the same nominations with slot labels permuted among words (1,000 permutations, seeded); (c) word frequency only (the most frequent word of each language gets its language's majority slot); (d) N1 on `known-wrong` controls: 20 ordinary adverbs of the same corpora that are not question words (the method must give them no nomination more often than it does the question words).
- **Supported** (the method carries slot information where the answer is known): N1+N3 accuracy above the 95th percentile of baseline (b), above baseline (a) by at least 10 points, with coverage of at least 40% of the 52, and fewer than half as many nominations on the 20 controls as on the question words (as a share).
- **Killed** if accuracy is at or below the median of (b), or at or below (a), or the controls are nominated as often as the question words.
- Anything between is **not supported** and reported as such. N2 is reported beside, and is **supported** on its own only on the same terms.
- **Power:** 52 words, four classes, majority about one third. Only a large effect (accuracy near 0.55 or more) can be told from chance; a smaller true effect will read as not supported. The result will say so.

## Reports, not tested
Per language accuracy and coverage; the words nominated wrongly (so each error can be read); the 20 controls.

## What each outcome would mean
- Supported: the method is allowed to be pointed at a language with no table and at the empty positions; its output there is still only a nomination, licensed only by a held-out test against a null for that language (the codec rule).
- Killed or not supported: the evidence this method reads (slot complementarity, filler-centroid nearness) does not carry slot information in this form; the next thing to try is a different giver (a parallel text with a language that has the table), not a bigger run of the same.

## Not claimed
That a recovered slot is true of the word (its truth is a gloss, one giver); that the method finds surfaces not already named (candidates are given here); anything about the sentence and discourse layers (no giver).
