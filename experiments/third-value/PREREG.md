# Is the third value a join of the two poles, or a thing of its own? (written before scoring, 2026-12-28)
By counting: if each of three axes may take one pole, the other, or both, there are 27 cells = 8 corners + 12 edges + 6 faces + 1 centre.
That is arithmetic. This test asks whether language treats "both" so. "Both" could be: a MIX (now one, now the other: lies between the poles),
a SUM (both at once: what the first adds plus what the second adds), or its OWN thing (neither predicts it).
Data: UD treebanks, one per language (the one with most sentences), at most 20,000 sentences. No word lists. Marks and tree shape by people/UD, not by our reader.
PLACE. Clause = head by UD relation. P = it hangs in a clause as ccomp/xcomp/advcl/acl/csubj; H = a clause so hangs in it. alone=neither, part=P, whole=H, holon=both.
 Profile = log-odds of yes/no features (own grammatical marks; which kinds of dependents it has, clausal ones left out; its part of speech; its relation is left out). Features on 1%-99% of clauses.
 Predictions of holon: sum = part+whole-alone; mix = log-odds of the half-and-half blend of part and whole; part; whole; alone. Error = root mean square over features.
 Languages with 200+ of each of the four. SUM holds if it has the lowest error in 2/3 of languages; MIX likewise. Otherwise neither.
 Also reported: noise = sum's own error between halves (holon in even sentences against holon in odd). "Fully" only if the winner's error is under 1.5 x noise in half the languages.
NUMBER. Nouns: singular, dual, plural, 200+ each. Profile = case, gender, animacy, relation, kinds of dependents. Dual's position t along singular->plural, and its distance off that line over the
 length of the line. BETWEEN if 0.1<t<0.9 and off < 0.5; OWN if off >= 0.5; else AT A POLE. A verdict needs 4 of the languages in 5 (or all, if fewer than 5).
HABITUAL is marked often enough in Turkish only: not tested.
