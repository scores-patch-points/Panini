# Preregistration: Turkish, with words instead of suffixes

Written 16 Dec 2026, after `RESULT-CUBE-FOUR.json` (demotion holds for free-standing subordinators in Indonesian and Persian and partly in Chinese; barely for Turkish converb suffixes, and not for the same-length suffix). Seen beforehand: that `cube-four-pairs.py` finds 231 Turkish clause pairs joined by *ve*, and five of them. Nothing has been embedded.

## Question

Is the Turkish near-null about suffixes, or about Turkish (or bge-m3 in Turkish)?

## Design

Identical to Indonesian and Persian in `PREREG-CUBE-FOUR.md`, run by the same code: pairs joined by *ve*, compared against *ve*; subordinators *eğer* "if", *madem* "since", *gerçi* "although"; all 231 pairs.

- H1. `a S b`: weight on A up.
- H2. `S b, a`: weight on A up.
- H3. `S a, b`: weight on A down.

Each held only if the 95% interval (5,000 draws over pairs) is wholly on the predicted side.

## Reading it

- H2 and H3 hold (the two that were strong in every language so far): *it works in Turkish with words; the near-null is about suffixes, as this model sees them.* H1 is reported and is allowed to be weak, as it was in Persian and Chinese.
- Neither H2 nor H3 holds: *it fails in Turkish with words too; the suffix result says nothing about suffixes.*
- One of them: *partial.*

## Limits

These are different sentences from the suffix run: a converb clause cannot take *ve* sentences' place. *eğer* normally wants *-sA* on its verb, and the verbs here are left as they are, so some sentences will be odd. A yes could not tell "demotion needs a word" from "bge-m3 does not register the suffix".
