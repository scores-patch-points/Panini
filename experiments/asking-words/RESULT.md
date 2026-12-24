# Which words ask, learned from the question mark alone (exploratory, 2026-12-24)

**Question.** Can a language's asking words be learned from annotated sentences with no word typed in, using only the mark a written question ends with?

**Method.** `learn-asking.mjs`: a word (lemma and class), counted only where it hangs on the main predicate, is kept when the sentences it stands in end in a question mark more than half of the room chance leaves, and beyond chance (fewer than one kept by chance over all words tested). Train splits of twelve UD treebanks; read once after one change of method (first run counted a word anywhere in the sentence).

**Result (exploratory; my reading of the lists, no gold).**
- Works where questions are plentiful and the word asks wherever it hangs on the main predicate: French qui, que, où, quel, comment, pourquoi; Hindi कब, कहाँ, कौन; Turkish mi, ne, neden, kim; Finnish mikä, miksi, miten, kuka; Irish an, cé, cad, cá; Polish czy, co, kto, jak, dlaczego, kiedy, gdzie; Arabic هَل, مَاذَا.
- Fails for English who and what (only how is kept): they have other main-clause uses.
- Fails for Japanese か and Spanish: 42 and 99 questions in the material, and Japanese writes many questions without the mark, so the anchor is not there.
- Confound found: questions cluster in conversational texts, so words of conversation come out too (Indonesian aku, kamu, cinta; English thought, value). The test assumes sentences are independent and they are not.
- Counting a word anywhere in the sentence (first run) found only particles and a few words; counting it on the main predicate is what brought the asking pronouns in.

**The anchor is weaker than assumed (owner, 2026-12-24).** People also write questions as "Why", "Huh?", "Really tho": an asking word with no mark, a mark with no content, and neither mark nor asking word. So the mark finds some questions and misses the rest, and nothing learned from it can be the test of what asks. What makes those three questions is what they do in the talk: they are about the saying before them and they call for an answer. My interpretation, not the owner's words: the sign to learn from is what comes next in a conversation (it gets answered), which is material of turns, not of single sentences.

**Falsifier.** A held-out split per language with the reader's own PronType=Int as gold, where the treebank has it: if precision at the kept words is under one half, the method is not usable as is.

**Not wired.** Nothing reads this table. The reader already carries PronType=Int where a treebank annotates it; this would only matter for treebanks that do not (Japanese).
