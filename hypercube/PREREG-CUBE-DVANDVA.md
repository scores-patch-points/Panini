# Preregistration: are dvandvas balanced under embedding ablation?

Written 16 Dec 2026, after `RESULT-CUBE-WORD.json` (alongside/within not shown inside the word, on UD compound labels). Seen beforehand: the first lines and column counts of the SaCTI **train** file, and the readability check below. No compound has been ablated. The test file has not been opened.

## Material

SaCTI coarse labels, `github.com/ashishgupta2598/SaCTI` at `fecb9ef`, `data/coling/coarse/` (Apache-2.0; kept outside this repo). sha256: train `9a7aa8cf`, dev `5ec5d1fc`, test `a5b6b686`. Each instance is a sentence and one labelled compound in it. Kept: compounds with exactly one hyphen (two members) that occur in their sentence; one instance per distinct compound and sentence.

## Instrument, and its known weakness

bge-m3 through Ollama. Checked first on 36 pairs of Sanskrit synonyms: same-meaning beats different-meaning 67% of the time (5 of 36 partners ranked first, chance 1). **It reads Sanskrit weakly. A null here is weak evidence against the claim.**

## Measure

For a compound A-B in its sentence, embed the sentence three times: with `A B`, with `B` alone, with `A` alone. dA and dB are the cosine distances from the first to the other two. **Balance** = min(dA, dB) / max(dA, dB). No fitting of any kind.

## Controls

Dropping a longer string may move an embedding more whatever it means. So the registered score compares a dvandva only with tatpuruṣas **in the same bin of member-length ratio** (shorter member's characters over longer's, ten equal bins): stratified AUC, pairs weighted equally. Reported beside it: the unstratified AUC, and the AUC of length ratio alone.

## Predictions that can fail

On the test file, all dvandvas and up to 2,000 tatpuruṣas drawn with a fixed seed.

- H1. **Dvandvas are more balanced than tatpuruṣas**: stratified AUC, 95% interval (2,000 bootstrap draws) wholly above 0.5.
- H2. The stratified AUC exceeds the largest of 1,000 runs with labels shuffled within length bins.
- H3. **Tatpuruṣas are lopsided the right way**: the head is B, so dropping B moves the sentence more than dropping A. Among tatpuruṣas in which **A is at least as long as B** (so length argues against it), dB > dA in a share whose 95% interval lies wholly above 0.5.

## Verdict

H1 and H2: *alongside/within is visible inside the word by ablation.* H1 or H2 fails: *not shown with this embedder.* H3 is reported separately. Bahuvrīhi and avyayībhāva balance are printed as description only.

The dev file is for checking that the code runs. Nothing may change in response to its numbers.
