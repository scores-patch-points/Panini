# Alt plan: reading the library, with referents and a chain of custody

**Standing: ALT PLAN, 2026-12-15.** It is not canon and it is not in the approved move plan (`MOVE-PLAN.md`). It sits beside `CANON.md` so the two can be compared, and it is here to be tested and then either adopted or dropped. Owner, 2026-12-15: "make this an alt plan for now and see if it should become canon."

Files: `READING-THE-LIBRARY.md` (the plan), `reading-a-document.eot` (the same plan in EOT; it passes the EOT checker, 7 of 7 assemblies, which shows the form is legal and nothing more).

## What it changes

The same read, laid out with two more kinds of layer. `CANON.md` rule 5 says the number of layers is open.

- **Referents:** the document, the speaker, each being, each claim with whose it is and the span it came from.
- **Custody:** every claim's chain back to a byte span of a document that stands in the teaching edition, and the licence of its least permissive source.

## Against the canon's rules

| `CANON.md` rule | This plan |
|---|---|
| 1. One reading path | Same read. It adds nothing that reads |
| 2. Everything passes through EOT | Written in EOT first |
| 3. Nothing is done off the record | Stricter: custody and licence ride on every entry |
| 4. A missing thing is a named gap | No speaker, no prior and no licence are each a typed gap |
| 5. The number of layers is open | Proposes two |

## What would make it canon

Decided before any run. No threshold is chosen where none has been measured.

1. **The speaker exists** for the documents it is meant for. Measured below.
2. **Whose is right.** On a sample hand-checked, the speaker of a claim beats a null of speakers shuffled across claims.
3. **Custody holds.** Every claim's chain reaches a byte span. Any break in ordinary use is a bug.
4. **It adds what the canon cannot say.** The canon's layers do not record who said a claim (`discourse` has no coreference or speaker). The number to move is the share of claims with a correct, checkable speaker, not R-squared.
5. **No harm.** It does not move `hypercube/RESULT-SCORECARD-2.md` for the worse.

## What would drop it

The speaker is unavailable for most of the documents; or the shuffled null matches the hand-checked accuracy; or chains break in ordinary use.

## Measured, 2026-12-15: where a speaker comes from, over the 253 witnesses

Counted over the library's own admitted documents (`perspective-gate.mjs`), from each file's header and name:

| Source of the speaker | Documents |
|---|---|
| a person named in the header (`author`, `interviewee/creator`, `who`) | 105 |
| a person named in the catalogue author field | 21 |
| a speaker code in the file name (CORAAL) | 55 |
| the archive only, an institutional voice (SAHO) | 62 |
| none | 10 |

So "whose, from the header" holds for 105 of 253. With the catalogue author it is 126, about half. The other half needs another source, or a typed gap. The institutional voice is not a person, and should not be written as one.

## Order

Build whose after the clause cutter has moved into Panini (move step 3), on janus pull request 59 (`layerOf` carries a sentence's declared speaker). Do not build it before, or the two will conflict.

## Measured, 2026-12-15: what a read leaves in the log today

Three witness documents, one of each source of speaker, about 3,500 words in all, read in English through `reading/read.mjs` with a throwaway pharos log. Not checked for whether the reads are right: only for what they leave.

Each read leaves: an `act` addressed by the sha256 of the text, with capacities and named gaps; the beings, each with its byte spans (80 in all); pronoun proposals, which are links and not beliefs (58); packed marks and referents; an expectation-and-surprise entry; a summary. No text is stored.

What it does not leave:

| Missing | What was seen |
|---|---|
| A chain | No entry cites another: `of` is empty on every entry. They relate only by sharing an address |
| Beings scoped to their document | A being's address is its name (`ref:auto:<name>`) and nothing names the document. A name in two documents is one address |
| A speaker per document | The reader does make a being of kind `speaker` for the first-person "I", but at one address, `one:speaker`, shared by all three documents, and with no link to the author the header names |
| Claims | 506 clauses were counted. Their predicates, participants and polarity exist only in the full output, which is not stored |
| The licence | No entry carries it |

So the referents the plan wants mostly exist. What is missing is the chain, a document-scoped address for each being and speaker, the claims, whose, and the licence. That is a smaller change than the plan first suggested, and the chain and scoping are checkable on their own, before any "whose" is built.
