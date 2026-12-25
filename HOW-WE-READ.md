# How we read natural language

**Standing: draft for the owner, 2026-12-07.** These are instructions for the reader. They were written from the code and the reading documents at Zenodotus `9aaa385`, Panini `64da6ea` and janus `c5869f8`. Where the code does something else, that is listed at the end as work to do, not written here as if it happened.

The owner's rulings this follows: Panini is the reading pipeline (2026-12-01). One reading path, even if it reads worse (2026-12-01). Zenodotus is a library (2026-12-07). Once an instance is set up, everything it does is written to its shared pharos log (2026-12-07).

## The one rule

**A text is read once, through one door, and the read is written to the instance's pharos log. A read that cannot be written does not happen.**

pharos states it as WRITES-TO-PHAROS: nothing is done off the record.

## Before reading

1. **Open the log.** If it cannot be written, refuse and say why.
2. **Settle the language.** Use the declared one, else the one heard in the text's own words. The entry says which. A language we cannot parse is a named gap. It is never read as English.
3. **Load that language's priors, by name, through the prior door.** A prior that is missing is a named gap or a refusal that says how to get it. Another language's prior is never used in its place.

## The steps, in order

Read in the order the text runs. A sentence is judged only with what came before it. Using later text while reading is lookahead, and is labelled as a bound, never as a reading.

| # | Instruction | What it must leave | Done today by |
|---|---|---|---|
| 1 | Take the bytes as they are. | Every later part keeps an address into them. Any folding of quotes, dashes or line endings is declared and carries its own offsets. | `adapters/text/text-mereology.mjs` |
| 2 | Cut sentences and words. | Abbreviations come from measured priors, the text itself and the hyperlexicon, never from a typed list. | `adapters/text/spans.js` |
| 3 | Parse each sentence. | One row a word: form, lemma, kind, features, head, relation. A sentence already read is recalled, not parsed again. | `reading.js`, `adapters/text/ud-parser.js`, Panini `reading/layered-reader.mjs` |
| 4 | Doubt an impossible parse. | A verb with two subjects, two objects or two roots is sent to the other parser. | Panini `reading/layered-reader.mjs` |
| 5 | Put it into EOT. | Matching and reasoning happen on these marks, never on surface strings. | `kernel/eot-rich.js` |
| 6 | Give every word its relation, in Pāṇini's terms. | One label each, from a closed set. Voice decides before case ending. Where two roles are possible, keep both and say which is first. Where none is settled, say "a participant". | `adapters/text/karaka-total.mjs` |
| 7 | Build the tree. | Document, paragraph, sentence, phrase, word, each with its address. A word that cannot be found and text no word covers are listed. | `adapters/text/text-mereology.mjs` |
| 8 | Find who is who. | A being is born at its first mention and keeps that address. Recurrence raises its standing, not its existence. Identity is a typed link, never a silent merge, and sameness does not chain. A form that could be two beings is left ambiguous. | `adapters/text/referents-in-order.mjs` |
| 9 | Cut claims, clause by clause. | Predicate, every participant with the words it was said in, affirmed or denied, and whether it was stated at all. A possible, reported, intended or supposed clause is not a fact. What could not be read travels with the claim as a gap. | `chat/eot-claims.mjs`, janus `native/organs/clauses.mjs` |
| 10 | Record the read. | The act, the beings, their pro-forms and what contains what; janus writes the role, pronoun and identity links. A revision is a new entry that supersedes; nothing is erased. | `the-fold/pharos-gate.mjs`, janus `link-gate.mjs` |

Paths are under `reader/` here unless another repo is named. `text-mereology.mjs` and `referents-in-order.mjs` are still in Zenodotus `native/`.

## Laws that bind every step

- **A named gap beats a guess.** A mechanism that cannot work on this material says so, and returns no number.
- **Fix upstream.** Find the earliest step where a value is wrong and repair it there, for the whole family of wordings, with cases that must still work.
- **The reader reads, patterns do not.** No word list or regular expression decides what a sentence says.
- **No typed lines.** A threshold that decides a conclusion is measured against a null or derived from the material. One still typed is declared as a gap.
- **Low says what is possible, high says what is probable.** Keep every reading the lower step allows and let the later step weigh them.
- **Say whose.** A claim records who said it. A verdict is for someone.
- **One kernel, many languages and media.** A language's grammar lives in its tables and adapter, with the giver named.

## Where we do not yet follow this

Seen in the code or in a run on 2026-12-07. Each is work, not a rule.

- **More than one way in.** `readDocument` in `reader/reading.js` is the door. Zenodotus `reading-one.mjs` and `reading-in-order.mjs` and the chat's own parse path also read, and are not to be used.
- **The chat is not on the record in full.** It writes fingerprints of what it parsed, not the read, and some of its paths write nothing.
- **A failed log write is ignored** for the layered reader's notes.
- **Steps 3 and 4 are only partly on.** Recalling a parse and doubting an impossible one happen in the layered reader, which is off unless asked for.
- **A claim does not say who said it.**
- **Who is who is decided too fast.** A name that fits two beings goes to the one mentioned last, marked contested. Where a view collapses identity links, it follows them one to the next, against "sameness does not chain".
- **English leaks.** When the language cannot be told, the door reads it as English. The tree's rules for "tried to paint" and relative words run for every language. The chat's lists of factive and wanting verbs are typed.
- **A condition read as fact.** In "Had the king come, the city would have fallen" the parser took "had" for the main verb, and a claim built on it was stated.
- **A condition filed as an object.** In "In case I die in this mess, I leave all to the wife" the first clause came out as the thing left.
- **A relative clause lost.** "The horse that the farmer sold ran away" gave no claim that the farmer sold the horse.
- **Claim cutting is in two places,** the chat folder and janus.

## The longer law

These are instructions too and still live in Zenodotus. They should move here with the reader: `native/READING-SPEC.md` (the binding entries), and in `native/docs/`: `THE-READING-PIPELINE.md`, `LEVELS.md`, `THE-NULL-STATES.md`, `REALITY-LEVELS-SPEC.md`, `THE-ORDERED-READ-AND-THE-CAST.md`, `THE-HOLOGRAPH.md`.
