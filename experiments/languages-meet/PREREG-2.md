# Referents known by where they recur (2026-12-28) — written before any score
Same 17 readings (out/*.claims.jsonl and their alias records), same 50 paragraphs, same null (paragraph labels shuffled in blocks of 5 of like length, 1000, seed 20261228). REUSED data, new features.
Inside one language only, a referent is the same where its lemma is the same (an alias join inside one text; no dictionary, nothing across languages). Referents: NOUN, PROPN, VERB, ADJ, PRON, NUM, ADV nodes.
All features leave the tested paragraph out, so none can say which paragraph it is.

  K  kinds: for each referent in the paragraph, from its OTHER paragraphs only: in how many it recurs (0, 1-2, 3-9, 10+), and its commonest role there. Counts per paragraph, length taken out as before. Scored alone (K) and as R+K.
  G  company: a paragraph's row of likeness to the other paragraphs of its own language (cosine of its referents, each weighted by log(50/number of paragraphs it is in)), length of both taken out, z.
     Two paragraphs of two languages are compared by the correlation of their rows over the 48 paragraphs that are neither of them. The other paragraphs' places are known; the two compared are not.
4 KINDS: mean(R+K) > mean(W) overall AND in at least 80% of the languages. PASS / FAIL.
5 COMPANY: mean(G) > mean(W) overall AND in at least 80% of the languages. PASS / FAIL.
Both also printed as "first of 50" against the shared shape of the other languages (chance 2%; earlier R 11.6%, W 19.1%).

6 REFERENTS MEET. Across each pair of languages, each referent found in 3 to 25 paragraphs is a row of 50 places. Two referents meet when each is the other's best match by correlation of rows.
  Checked by the pinned Wiktionary, which had no part in it: over all met pairs where both words have an entry with an English gloss, do the glosses share a content word (not a function word: by the reader's own English word classes)?
  Null: the met pairs dealt again inside the same language pair and part of speech, 1000 times. PASS if the share is above the null's 95th AND at least 3 times its mean. Fewer than 200 checkable pairs: undecided.
This is the known idea of finding translations by where words occur in aligned text; what is new here is only that it runs on our wordless referents. The paragraphs are known to correspond, so it says nothing yet about texts that are not translations.

Amendment before scoring: where a reader gives no lemma ("_" or empty: found in Swiss German and Thai) the written form, lower case, stands for it.
