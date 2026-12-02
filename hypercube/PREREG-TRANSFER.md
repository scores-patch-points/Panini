# Do roles transfer between languages whose surfaces differ? Preregistration (2026-12-02, written before any count)

Owner, 2026-12-02: "is this able to solve for every codec being different but having similar function roles?", then "Yes, preregister it". The design claim is: **roles are shared, surfaces are local**. This is the first test of the shared half, on the one role-to-surface mapping that exists in all 38 languages: the verbal features a word takes **in its place in the parse** (`feature-place.js`; a Panini table per language). A word's *surface* (which endings and forms a language has) is the language's own; the *place* (its relation and the verbal relations beneath it: root with a subject and an object, an auxiliary under it, and so on) is UD's shared vocabulary.

## The question, made exact
For a held-out language L, take its own surfaces (the verb forms and endings seen in its train file, and which readings each takes), but **replace its own preference of reading by place with one pooled from the other 37 languages**. Does that read the main clause's finiteness as well as L's own preference, and better than no preference at all?

## Conditions (per language L; all on the same test sentences)
- **A, none:** the reader's reading without any Panini table (the lexicon's one reading per form).
- **E, own place:** L's own table with its **exact form-and-place entries emptied and its tag-repair entries emptied**, keeping its form and ending candidates and its **own** place preferences. (This is the like-for-like reference for C and D: the only thing that differs from C is where the place preferences come from.)
- **C, pooled place (the transfer):** the same table as E, with the place preferences replaced by the average of the other 37 languages': for each place key, each other language's distribution over readings is normalised to sum to one, then the distributions are averaged over the languages that have the key.
- **D, permuted place (the control):** as C, with the place keys' distributions permuted among the keys (seeded), so a place carries another place's preference.
- **B, full own table:** the Panini table as shipped, for reference.

## Measure
For each test sentence, whether the reading finds a finite carrier on the main clause's spine (the root, or an auxiliary or copula directly under it carrying `VerbForm=Fin` or `Mood=Ind`) agrees with the gold: **accuracy over all sentences**, counting both the sentences the gold calls finite and those it does not (so a method that makes everything finite gains nothing). Sentences: every k-th sentence of the language's TEST split (dev when none), up to 300. Languages: the 38 with a Panini table. One run.

## Hypotheses and bars
The family is two tests, so p <= 0.025 each: a sign test across the 38 languages needs **26 of 38** (p = 0.0168; 25 would be 0.0365).
- **T-transfer:** accuracy(C) > accuracy(A) in at least 26 of 38 languages.
- **T-roles:** accuracy(C) > accuracy(D) in at least 26 of 38 (the roles carry the effect, not just any preference).
- **Reported, not tested:** accuracy(E) and accuracy(B) per language; the **recovery fraction** (C - A) / (E - A) per language and its median (how much of the own-language gain the pooled roles recover; defined only where E > A); accuracy by language family where the treebank name gives one.

## What each outcome means
- Both supported: a role-to-surface preference learned in other languages carries to a language with different surfaces: the shared-roles half of the design is supported for this mapping.
- T-roles supported but T-transfer not: the pooled roles hold information (they beat a permuted control) but not enough to beat the unaided reader; roles transfer only partly.
- Neither: the place preference does not transfer; the earlier finding that a place-only preference makes verbs finite that are not (a development result on 22 languages: false-finite 0.15 to 0.24) is the likelier explanation, and the claim "roles are shared" is not supported by this mapping.

## Prediction made before the run
I expect T-roles to be supported and T-transfer **not**, because the earlier place-only back-off hurt precision. The run is allowed to prove that wrong.

## Not claimed
That finiteness is a function role in the theory's sense (it is the one observable that exists for every language here); that the 38 languages are a fair sample of languages (many Indo-European, none without a treebank); that a language with no treebank can use the pooled place table (its surfaces would have to come from somewhere: that case is not tested).
