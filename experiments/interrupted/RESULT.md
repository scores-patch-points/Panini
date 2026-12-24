# Result, 2026-12-23: MISS. Not wired in.
- EWT dev, odd half, 98 sentences with a candidate, t = 12 (chosen on the even half, where every t was below the base): 1 better, 6 worse; UAS 80.67 -> 80.06; LAS 76.36 -> 75.86; obj F1 86.19 -> 85.71; p .98. Control (random spans): LAS 75.08.
- t sat at the end of its grid: the rule does best by not acting.
- Even half, all candidates: 18 better, 49 worse, 56 same. Choosing right every time would give LAS 77.0 -> 77.88, so little is there to win.
- The diagnosis was wrong. "To take illegally something owned by someone else", with no interruption, is misread the same way; "To take something owned by someone else" is read right. The adverb between the verb and its object is what derails that sentence.
- Sentences with a candidate score lower than all odd sentences (LAS 76.36 against 80.65); why is not known (length not controlled).
