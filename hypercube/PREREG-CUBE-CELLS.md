# Preregistration: four cells

Written 17 Dec 2026, after `RESULT-CUBE-CONTROL.json` (in Turkish, "if" shrinks a clause more than "apparently" does). Nothing below has been computed.

## Question

"If it's raining" puts the rain inside another event **and** stops asserting it. Which is the measurement responding to? If both, separately, these are two axes (alongside/within and possible/actual). If one, they are one.

## Cells

| | asserted | not asserted |
|---|---|---|
| **own clause** | actually, in fact, indeed | maybe, perhaps, possibly |
| **inside another** | because, although, since | if, unless, supposing |

Indonesian: *sebenarnya, memang, sungguh* / *mungkin, barangkali, agaknya* / *karena, meskipun, sebab* / *jika, kalau, seandainya*.
Persian: *در واقع، واقعاً، حقیقتاً* / *شاید، احتمالاً، گویا* / *چون، اگرچه، زیرا* / *اگر، چنانچه، مگر اینکه*.

Turkish is left out: its "because" needs the clause nominalised, which would change more than the cell.

## Design

Clause pairs already extracted by earlier runs (REUSED): the 294 English-EWT pairs of `cube-swap.py`, and the Indonesian and Persian pairs of `cube-four-pairs.py`, up to 400 a language. bge-m3. Shrinkage of a marked clause = weight lost against the same sentence unmarked, averaged over marked-first (`W a, b` against `a, b`) and marked-second-at-front (`W b, a` against `b, a`). A cell's shrinkage is the mean over its three words.

The baseline for both predictions is the **asserted own-clause cell**, which absorbs "a word was added".

## Predictions that can fail, in each language

Paired over clause pairs, 95% interval, 5,000 draws, wholly above 0 to hold.

- F1. **Inside, with the claim kept**: shrinkage(because cell) - shrinkage(actually cell) > 0.
- F2. **Claim dropped, with nothing inside anything**: shrinkage(maybe cell) - shrinkage(actually cell) > 0.

My guess, on the record: both hold.

## Verdict, per language

- F1 and F2: *two separate things.* F1 only: *it is holon.* F2 only: *it was possible/actual all along.* Neither: *neither.*

Every word's own number is printed. The interval is over clause pairs and does not cover the choice of three words; a cell carried by a single word will be called that.
