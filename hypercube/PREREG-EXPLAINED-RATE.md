# Preregistration: how often can we say why the model answered that?

Written 16 Dec 2026, queued to run after `PREREG-EMBEDDING-ABLATION.md` (commit `6f3b1b1`). Nothing here has been run, and no held-out result of that experiment has been read.

## Question

The published figure people quote is that attribution graphs give a satisfying account for about a quarter of prompts. This asks for our own number, with our own parts, counted mechanically: **of a random sample of a model's predictions, on what share can we name a part, say in advance what removing it will do, and be right?**

It is not the same measurement as the quarter, and the two are never to be quoted as if one.

## Material

- Models: Qwen2.5-Coder-1.5B and pythia-1.4b.
- Languages and treebanks: the ten of the first experiment.
- Sentences: from UD test files, excluding every sentence that supplies any item or causal probe to the first experiment. If a language has too few left, its shortfall is reported and not topped up from anywhere else.
- Sample: 100 word positions per language, uniform over words that are not the first word, not punctuation and not inside a multiword token, seed 0. **Positions are not filtered for having grammar we can name.** That is the point of the denominator. 100 is typed in (a typed gap); every rate is reported with a 95% interval.
- The named parts: the dev signatures from the first experiment, at the depths it selected, for the cells that passed its separability test under the rule in force when its held-out run was made. None is refitted.

## The prediction, made before the intervention

For each position, from gold annotation and UD train only:

1. **Is there something to say?** The word has a feature f with value v and a signature for (f, language, model); an earlier word in the sentence, one dependency arc away, carries f=v; and UD train attests a form with the same lemma, UPOS and features except that f takes the signature's other value. If not, the position is **no name for it**. If several features qualify, take the first in the contrast order of the first experiment.
2. **The claim:** "removing f from the positions between the earlier word and here will move the model from the gold form toward the other form."

All claims for a language are written to a file, and that file is hashed, before any intervention is run on it.

## Scoring

Mean projection of the signature out of the hidden states, as in the first experiment. A claim is

- **right** if the shift toward the other form exceeds all of 200 norm-matched random directions, and exceeds the shift from removing each other named feature's signature for that language;
- **right but not specific** if it beats the random directions and some other feature's signature does as well or better;
- **wrong** otherwise.

Also reported for right claims: how often the preferred form actually flips. A shift in probability and a change of answer are different claims.

## The numbers

- **Coverage** = positions with something to say / all sampled positions.
- **Hit rate** = right / positions with something to say.
- **Explained rate** = right / all sampled positions. This is the headline.

Per model, per language, and pooled, each with a 95% bootstrap interval over sentences.

## Controls

- **Shuffled parts:** the same pipeline with each language's signatures randomly reassigned to the wrong features. Its explained rate is the floor. If the real rate's interval overlaps it, the finding is that we explain nothing.
- **Already known:** how often the other form is already preferred with no intervention, reported so a low-confidence model is not credited with flips.

## Predictions that can fail

- H1. Coverage is under a third: most predictions are not the kind our named parts touch.
- H2. Explained rate is under 10% in both models.
- H3. Number accounts for more of the right claims than tense does.
- H4. "Right but not specific" is more common than "right".

A low explained rate is a result and is written up as one.
