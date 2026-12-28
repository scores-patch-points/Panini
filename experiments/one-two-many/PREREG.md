# One, two, both, many (2026-12-28) — written before any score
Question (the owner's): is there a one / two / many, with "both" as two held together, and is it many after that?
Words come only from the pinned Wiktionary (2026-12-27): a language's BOTH words are the single-token translations of English "both"
(det, pron, num, adj) plus its num/det/pron/adj entries with a gloss exactly "both"; TWO likewise, by the gloss exactly "two".
A word in both sets is dropped. Acute accents are removed for matching. Data: files named *-ud-(train|dev|test) in the treebank list,
codes for one language merged. Seed 20261228, 1000 shuffles. A dictionary's silence is not a language's silence.

A. AFTER BOTH, MANY. Languages with a single-token word glossed exactly "both", "all three", "all four", each over the languages having a word glossed
   exactly "two", "three", "four" (dictionary coverage). PASS if both's share is at least 5 times all three's. FAIL otherwise.
B. BOTH IS A PAIR ALREADY KNOWN. Nouns with a BOTH child against nouns with a TWO child (children with deprel cc* left out: "both ... and").
   given = the noun's lemma occurs earlier in the sentence or in the 5 before it, same document. Score = given minus that lemma's rate of given over
   all its other mentions in the language, so common nouns do not win by being common. D = mean(BOTH) - mean(TWO). Null: labels shuffled among the rows.
   Languages with at least 20 of each. PASS if D > 0 in 80% of them AND D is above its own shuffle 95th in half of them. Fewer than 8 languages: undecided.
C. THE DUAL IS NOT JUST A PLURAL. Languages with at least 100 dual nouns. Successive mentions of one noun lemma within 5 sentences, both non-singular:
   the share with the same number (Dual or Plur). Null: Dual/Plur shuffled among the non-singular mentions of the same lemma, so nouns that
   are always dual gain nothing. PASS if above the shuffle 95th in at least two thirds of the languages. Fewer than 3 languages: undecided.
   Known limit: it shows that two stays two through a text, not that the mentions are one referent.
Descriptive only, no verdict: how often a dual noun carries a BOTH or TWO word; how often BOTH and TWO stand without a noun.
No treebank here marks three or few, so Greenberg's order (three only where two, two only where many) is cited, not tested.
