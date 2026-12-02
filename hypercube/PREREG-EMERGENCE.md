# Does structure emerge from raw text? A ladder of preregistered tests (2026-12-01, nothing run)

Owner, 2026-12-01: "i dont want this just for question words though, how can we find all structure emergently", then "Yes, draft it". This replaces the scope of `PREREG-CALIBRATION.md`. That file stays as **probe P1** (the question words, with its own bar); this one is the ladder around it. Everything below is a nomination method; nothing found is licensed except by the held-out test against a null named here (the codec rule), and nothing is typed into the 27 by hand.

## Rules this run keeps
- **No annotation in, no word lists, no table.** What a method sees is raw text of a language's treebank TRAIN file (the `# text` lines, no tags, no relations, no features). Gold (UD) is used only to score, on the TEST file (dev when none), never to build.
- **No hand-set number.** Thresholds are derived: a null's percentile, or a sign test across languages at the conventional 5% level, corrected for the six tests below (5% / 6 = 0.0083). Across the 38 languages that means a method must beat its null in **at least 27 of 38** (one-sided sign test p = 0.0069; 25 of 38 would be p = 0.037, not enough once corrected). Where a number is typed in, it is named in the line that uses it.
- **Languages:** the 38 commercial-safe treebanks behind the Panini tables. One run, one pass, no tuning after the first number is seen.
- **A control that must fail:** every method is also run on the same text with letters shuffled within each sentence (structure destroyed). A method that scores on shuffled text is reading the corpus's letter frequencies, not structure (the climb test of 2026-11-30 caught exactly this at 2.4M).

## Rung 1: units from letters
- **Input:** train text with spaces and punctuation removed (a language that is written without spaces is read as written).
- **Method A (n-gram):** branching entropy (Harris): the entropy of the next letter after a context; a predicted boundary falls at each local peak of its increase. No threshold: a peak is a peak.
- **Method B (ants):** many ants, one per context order from 1 up to the longest substring that repeats in the train text (derived); each ant lays a trail at the boundaries its own order finds, trails evaporate over passes (each pass keeps the trails of the previous pass at half weight, 2 passes less than the number of orders; the half is typed in), the boundary is a trail peak.
- **Score:** boundary F1 against UD token boundaries of the test text (the same text, spaces removed). **Null:** the same number of boundaries placed at random (1,000 permutations per language). **Bar:** F1 above the null's 95th percentile in 27 of 38 languages, and the shuffled-letter control not above it. **B is only "emergence beyond n-grams" if it beats A** in 27 of 38; if it ties A it is reported as a tie (as the climb test did).

## Rung 2: classes from contexts
- **Input:** the train text cut at gold token boundaries (so rung 2 does not inherit rung 1's errors; rung 1's predicted cut is run beside it as a second condition).
- **Method:** each word type is a vector of what stands left and right of it; trails merge the types whose contexts are most alike, bottom up, giving a tree (no class count chosen in advance).
- **Score:** V-measure against UPOS of the test tokens at the cut of the tree that has as many classes as the language's gold UPOS inventory (an oracle count, named: a method that does not know the count is also reported at the whole curve from 2 to 4 times that many). Test types not seen in train are counted and left out. **Null:** word types permuted over their positions (1,000). **Baseline:** classes by frequency rank. **Bar:** above the null's 95th percentile and above the frequency baseline in 27 of 38; shuffled-letter control not above the null.

## Rung 3: relations from predictability
- **Method:** for each pair of words inside a window, pointwise mutual information (dependence); the strongest link of each word to a neighbour becomes its head-ward arc (an arc per word, no root chosen).
- **Score:** unlabelled attachment (UAS) against UD arcs of the test text, undirected (direction is a separate, later question). **Baselines (both must be beaten):** the adjacent word, and the previous word. **Bar:** above both baselines in 27 of 38.

## Rung 4: the operations' signatures, at three layers
The theory says the 27 recur at every layer. A test of that needs a typing of positions that is not the table's. For three operators there is an observable that needs no table; the other six (NUL, SIG, INS, DEF, EVA, REC) have none here, which is named as a gap and not filled by guessing.
- **SEG(L):** the drop in predictability across a boundary of layer L (the surprisal of the next unit given the last), the Harris signal of rung 1 at that layer.
- **CON(L):** dependence between units of layer L (rung 3's PMI, between layer-L units).
- **SYN(L):** chunk gain, the description length saved by treating a pair of layer-L units as one (the standard merge gain).
- **Layers:** word (units: tokens), phrase (units: gold phrases = the subtrees of UD nominal and adpositional heads), clause (units: predicate subtrees). Morpheme, sentence and discourse have no gold units here and stay a typed gap; the sentence layer's SEG alone could be scored on sentence breaks and is **not** included, to keep six tests.
- **Test of recurrence:** for each operator and layer, the signature must be above its null on the gold structure of that layer: SEG(L) predicts gold boundaries of layer L; CON(L) predicts gold arcs between layer-L units; SYN(L) predicts which adjacent units form a gold constituent. **Nulls:** the same, with unit boundaries or pairings permuted. **Recurrence is supported** for an operator if its signature beats its null at **all three layers**, each in 27 of 38 languages. **Killed** for an operator if it beats its null at one layer or none.
- This is the first typing of positions at more than one layer that does not come from `universal-grammar.js`; it answers Open 4 of `THE-GRAMMATICAL-HYPERCUBE.md` for three of nine operators at three of six layers, no more.

## The six tests that share the correction
R1 (A beats null), R1b (B beats A), R2, R3, R4 SEG recurrence, R4 CON recurrence and R4 SYN recurrence are seven results in six families (R1 and R1b are one family, B's test being conditional on A): correction 5% / 6.

## Probe P1 and later
P1 is `PREREG-CALIBRATION.md` unchanged, run after these, on the units the ladder found where it can. Not in this run: discovery of the surfaces of a position in a language with no table (needs a pass of R1 to R3 first), the other six operators, the morpheme, sentence and discourse layers, and any claim about which of the 27 a found class is (naming is by alignment afterwards, as a prediction).

## What each outcome would mean
- A rung supported: that kind of structure emerges from raw text in these languages, to the extent the null and gold measure it; its output may be used as a nomination for a language without gold, licensed there by a held-out test against a null in that language.
- A rung killed or not supported: the method does not find that structure from letters alone here. That is a finding about the method; the next move is another method or another giver, not a larger run.
- R4 supported for SEG, CON, SYN: the first evidence of recurrence across layers that is not the table's own typing, for three operators. It is evidence of recurrence of *signatures*, not that each is the named operator; that identification is a further claim.

## Not claimed
That the gold is the truth of structure (UD is one annotation); that 38 treebank languages stand for languages in general (they are a convenience sample, many Indo-European); that emergence from letters says anything about how a person learns.

## Amendment 2026-12-01, before the first run (harness build, rungs 1 and 2 only)
Three rules were made exact so they can be run; nothing here was chosen after seeing a result, and rungs 3 and 4 are not built yet.
1. **Context orders (rung 1).** "Up to the longest substring that repeats" is set by duplicated lines, not by structure, and is unbounded. The orders run from 1 to **ceil(log_A N)**, A the number of distinct letters in the train text and N its length in letters: beyond that order almost every context is unique. Derived from the data; no number typed in.
2. **Ant passes (rung 1).** The number of passes is max(1, orders - 2) (the prereg's "two less than the number of orders"). In pass 1 every ant deposits a unit of trail at each boundary peak of its own order; before each later pass all trail is halved (the typed-in half), and an ant then deposits only at its peaks that lie within one letter of a gap holding trail. The final boundaries are the local peaks of the trail (above zero).
3. **Which types are clustered (rung 2).** Agglomeration over all types is cubic. The types clustered are the **ceil(sqrt(T))** most frequent, T the number of train tokens (derived); the share of test tokens that lie in them is reported as coverage, and V-measure is scored on those tokens. The "predicted units" second condition of rung 2 is **not built in this version** and is reported as not run.
Everything else stands as written. The sentence-boundary strings: each sentence is its own string; gold boundaries are between UD tokens (PUNCT tokens and punctuation letters removed from both text and gold; a multi-word token is one unit).

## Amendment 2, 2026-12-01, still before the registered run: the linkage of rung 2
The first harness build merged by the cosine of cluster centroids. In a smoke test on English and Lithuanian (the test split was scored, which it should not have been; the numbers are disclosed here and the run is discarded, not the registered one) it chained: at the oracle class count 405 of 422 English types were one cluster and the rest singletons, V-measure 0.0245 (English) and 0.127 (Lithuanian). That is a defect of the merging rule as I wrote it, not a finding about structure, so it is changed **once**: clusters are merged by **average linkage over pairwise cosine (UPGMA, Lance-Williams update)**; the similarity of two clusters is the mean cosine of their members. After the change the English tree's 16 clusters had sizes 110, 85, 58, 55, 47, 26, 11, 8, 5, 5, 3, 3, 2, 2, 1, 1 (read on the train types only; no score was looked at). The registered run uses this rule and nothing else is changed after it. The smoke-test run of rung 1 (Lithuanian and English: method A F1 0.50 and 0.67 against null 95th percentiles of 0.20 and 0.26; method B 0.48 and 0.63; B's shuffled-letter control also beat its null in Lithuanian) is disclosed here as the reason the shuffled control is read per language in the run, as written.

## Amendment 3, 2026-12-02, before any rung 3 number: the exact rule for relations from predictability
Rung 3 as written said only "pointwise mutual information inside a window; each word's strongest link becomes its arc". Made exact here; nothing was run.
- **Input:** the train file's sentences cut at the gold token boundaries (as in rung 2, so rung 3 does not inherit rung 1's errors), lowercased forms, PUNCT tokens dropped; multi-word tokens are one unit.
- **Window:** w = ceil(sqrt(m)), m the mean sentence length in tokens of that train file (derived; no number typed in).
- **Dependence:** for two forms a and b, pairs are counted over every pair of positions at distance 1 to w within a sentence, in either order. PPMI(a, b) = max(0, log2( p(a,b) / (p(a) p(b)) )), with add-one smoothing on the pair counts (the smoothing constant 1 is typed in and named) so a pair seen once is not infinitely strong.
- **Links:** in a test sentence, each token links to the token within distance w with the highest PPMI to it; a pair with PPMI 0 (unseen or independent) makes **no** link (no adjacency fallback, so the method is not handed the baseline); ties go to the nearer token.
- **Score:** unlabelled, **undirected** attachment (UAS-u): a token's link is correct if the partner is its gold head or one of its gold dependents. Computed over the test sentences' tokens (PUNCT excluded); a token with no link is wrong.
- **Baselines:** link every token to its previous token; link every token to its next token (the first and last token with no partner on that side are wrong). The **stronger of the two per language** is the baseline.
- **Control:** the same method trained on the train sentences with their words shuffled within each sentence. It must **not** beat the baseline.
- **Bar:** the method beats the baseline and the control does not, in at least 27 of 38 languages (p = 0.0069, the correction of 5% / 6 kept).

## Amendment 3b, 2026-12-02, before any rung 3 number
Gold heads sit on UD's syntactic words, not on multi-word surface tokens, so "a multi-word token is one unit" cannot be scored for relations. **Sentences that contain a multi-word token are left out of rung 3, in the train file (the counts) and the test file (the score)**; the number left out is reported per language. The marginals of PPMI are taken from the (smoothed) pair counts themselves (the usual windowed form): PPMI(a, b) = max(0, log2( c'(a,b) T' / (m'(a) m'(b)) )), c' the pair count plus one for a pair seen at least once, m'(a) the sum of c' over the pairs holding a, T' the sum of all c'; a pair never seen in the train file has no PPMI and makes no link.
