# Does a word's POSITION tell which word of another language it is? (written before any score, 2026-12-29)
The owner's idea: one English word stands for several Hebrew words; the positions it is met in are most like the positions of one of them.

DATA. MACULA Hebrew @47db250: every word of the Hebrew Bible with its Septuagint Greek, its English, the clause it is in, its part in the clause, and who does what to whom.
Content words only (noun, verb, adjective). No spelling is read as meaning: a word is an id.

TASK A. Given an English word, which Hebrew word is it?  TASK B. Given a Hebrew word, which Greek word did the Septuagint's translators choose?
A key is scored if in the training books it has 2 or more answers met 5 times or more each. Candidates: its answers met 3 times or more in training. An answer never seen counts as wrong for every arm.

BOOKS. Split by sha256("translate-1:" + book): lowest 60% train, next 15% dev, the rest test. Test is scored once.

ARMS. 0 commonest answer in training. R: the word's own part in the clause, no other word. N: the other content words of its clause, as a bag, no parts.
P: position: which word fills which part around it (its verb and its part under that verb; for a verb, who fills each part; the word bound to it in its phrase, and on which side).
NP: N and P together. S: NP with the clauses dealt again among the test words of the same key (must fall to about arm 0 or below).
In A the neighbours are given as English words, in B as Hebrew words.
Method: naive Bayes; smoothing (0.05, 0.2, 0.5) and weight of the clues (0.25, 0.5, 1) chosen on dev for each arm.

WHAT WOULD SHOW IT. Accuracy over all scored words; 95% interval by drawing test books again 2,000 times (seed 1).
 1. Clues help: NP minus 0 is at least 2 points and its interval is above 0.   2. Parts matter, not only company: NP minus N has its interval above 0.
 3. The control: S is not above arm 0 by more than 0.5 points.   If 3 fails, nothing is claimed. If 1 holds and 2 fails: company, not position, does it.
