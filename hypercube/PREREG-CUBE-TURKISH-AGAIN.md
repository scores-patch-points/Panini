# Preregistration: Turkish again, with grammatical sentences

Written 16 Dec 2026, after `RESULT-CUBE-TURKISH-WORDS.json` (flat when pooled; post hoc, only *eğer* moved the predicted way) and `RESULT-CUBE-READS.json` (exploratory: bge-m3 identifies *eğer* as "if" 24/24, *madem* 54%, *gerçi* 46%). Seen beforehand: the number of pairs `cube-turkish-pairs.py` finds (526) and ten of them as built. Nothing has been embedded.

## What was wrong before

*eğer* was used without its conditional suffix, which is ungrammatical, and *gerçi* without the *ama* it normally takes.

## Material

Pairs (a, b) of adjacent short verb-final sentences from the Turkish UD treebanks, none of them a clause from the earlier *ve* run, lowercased. The conditional is formed on the final verb by rule. 400 pairs, fixed seed. *madem* is not retested.

## Conditions and predictions

Measure unchanged (bge-m3, weight on a = dA / (dA + dB); deleted texts are bare a and bare b). Each sentence is compared with one of identical shape. Paired, 95% interval over pairs, 5,000 draws, held only if wholly on the predicted side.

| | Sentence | Against | Weight on a |
|---|---|---|---|
| E1 | `eğer a-sA, b` | `ve a, b` | down |
| E2 | `eğer b-sA, a` | `ve b, a` | up |
| E3 | `a, eğer b-sA` | `a, ve b` | up |
| G1 | `gerçi a, ama b` | `a, ama b` | down |
| G2 | `gerçi b, ama a` | `b, ama a` | up |
| S1, secondary | `a-sA, b` | `a, b` | down |
| S2, secondary | `b-sA, a` | `b, a` | up |

S1 and S2 are the suffix with no word at all.

## Verdict

- E1 and E2 hold: *demotion replicates in Turkish.* One of them: *partial.* Neither: *it does not replicate in Turkish, with grammatical sentences.* E3 is reported; postposed conditionals are marked in Turkish.
- G1, G2 get their own line. The reading check gives no reason to expect them to hold.
- S1 and S2 both holding would say a suffix alone can demote.

One embedder. The two clauses come from adjacent sentences and need not make sense together.
