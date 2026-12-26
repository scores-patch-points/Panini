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

## Prototype: a custody layer beside the reader (`custody/`)

Panini's own files are untouched (read from `origin/main` at `1f544c2`). `custody/custody.mjs` reads what the reader wrote and writes new entries that cite the old ones. Run: `PHAROS_LIB=<pharos lib/pharos.mjs> node custody/run.mjs <log folder> <documents folder>`. There is no default path to pharos: a missing one is refused by name. Add `--verify-only` to only check. Exit 1 if any link is broken.

| Entry | Cites | Address | Holds |
|---|---|---|---|
| `doc.referent` | the reader's `act` | `doc:<sha256 of the file's bytes>` | file, size, and the licence/title/source the file states of itself |
| `doc.speaker` | the `doc.referent` | `doc:<sha>/speaker` | name, where it came from (`header.author`, file name, `header.attribution`), and a kind: person, code, institution, or the gap `no_speaker` |
| `doc.being` | the reader's `being` and the `doc.referent` | `doc:<sha>/being:<name>` | spans, and the proof: the characters at the span are the being's surface |
| `doc.chain` | a reader entry and the `doc.referent` | per entry | how it was tied: by address, or the sha named in the entry |

**Measured (EXPLORATORY, three documents, the same ones as above, a copy of the log).**

- 3 documents, 3 speakers, 76 of 80 beings scoped to exactly one document, 73 reader entries chained. 155 entries reach a document by following `of`. 0 broken.
- A being's span is proved by comparing the characters at it (not bytes: the reader's offsets are characters) with its surface, ignoring punctuation. Compared exactly, 59 of 76 match; the rest differ by trailing punctuation or "Mr." against "Mr". None matched more than one document.
- Break on purpose: one character added to one document → that document's referent, speaker and the 74 entries resting on it report broken, the other two stand, exit 1. One document removed from the folder → 124 entries report broken, exit 1. Untouched → exit 0.
- Tests: `custody.test.mjs`, 3, all pass with pharos named; the one that needs it is skipped without. The 6 patterns in the layer carry `regex-ok` for what they are (a file's header, a file-name code, an id prefix, punctuation at a span); none reads language.

**Named gaps this prototype leaves, not fills.**

- **4 beings have no span** (3 are the reader's `one:speaker` for "I", one other). Nothing proves which document they came from, so they stay unlinked. Tying "I" to the document's speaker needs the reader to write the document with that being.
- **The licence of the CORAAL document is null**: its file states none. Zenodotus's manifest holds it. Taking it from there is a decision about Panini reading the library (see the stand-alone question); not done.
- **The speaker of the SAHO document is the archive, kind `institution`.** The title names E.S. Reddy but no field does, and a title is not read by pattern. A person who is only in a title stays a typed gap until the reader's clause reading carries it.
- **Claims are still not stored**, so there is nothing yet to say "whose" about. That step waits on the clause cutter (see Panini's answer in the plan).
- A reader entry with no document address and no sha in its body (the `kind` and `frame` bookkeeping) is not chained, on purpose.

## Baseline v0: the layers run together on 32 witnesses (2026-12-15)

EXPLORATORY, one run, protocol stamped `0fbb69a6c183` (with one erratum, made before any kind was seen: kinds are induced over a 240-being sample). 32 documents from the library in five kinds of source (CORAAL, SAHO, first-person voices, oral histories, anti-colonial), each under 60 kB, selected by size and sha256 only. All 32 read without failure into one log: 31,065 entries.

| Layer | Result |
|---|---|
| Documents tied to the reader's act by sha256 | 32 of 32 |
| Documents with a speaker | 32 of 32: 16 a named person, 8 a speaker code, 8 an archive |
| Documents whose file states a licence | 24 of 32 (the 8 without are CORAAL) |
| Beings tied to their document by the characters at their span | 2,510 (115 unproved, 43 with no span) |
| Claims, each citing its speaker and its document (`custody/claims.mjs`) | 22,059, of which 5,591 are main clauses with no marker (asserted) |
| Entries whose chain reaches their document | 26,665, 0 broken |
| One character added to one document | its 116 claims break, the other 21,943 stand; the 2 kinds and the judgement that rest on it break |
| Kinds over the 240-being sample, against 10 column-dealt runs | 6, all grammatical. 5 have more units than any dealt run gave, 1 (every Figure) does not |

**Found by reading what it wrote.**

- **"Whose" is wrong inside a document.** Mabini's Decalogue is printed with an editor's biography of Mabini. Both are filed under the document's speaker, so the log has Mabini asserting "Mabini was born" and "Mabini was arrested". Every claim carries `speakerScope: "document"` for this reason. A document needs its parts attributed (body, front matter, quotation, turn) before any claim counts as that person's testimony, and before any belief is formed from it.
- **Claims are often cut short**: "Mabini came", "he became". The clause's subject and predicate are kept and the oblique or complement that makes it a claim is not.
- **The reader calls punctuation a being.** One induced kind is exactly that: 26 of the 240 sampled beings are punctuation marks (0 to 2 under the dealt columns). Upstream of this layer.
- **Two things do not scale as they are.** pharos's `weave` scans the log on every call, so writing an entry at a time is quadratic (this layer batches with `weaveMany`). Terrain induction did not finish in seven minutes over 1,439 beings; 240 take seconds.

Falsifier for the next version: with parts attributed, no asserted claim in the Decalogue's biography is filed under Mabini, and the decalogue's own lines still are.

## Who said what, inside a document (2026-12-16)

Baseline v0 filed every claim under its file's speaker, so an editor's biography printed with Mabini's Decalogue had Mabini reporting Mabini's own arrest. `custody/voice.mjs` splits a file into parts and says whose each part is: the author's or interviewee's own, somebody else's, quoted, nobody's (a header or a corpus's note), or unknown. It reads several things (the file's format, turn labels, bylines, how a section talks about its author, quotation marks, the author line) and every answer says which of them decided it.

**Measured (EXPLORATORY).** 90 sentences, 3 per document from the 30 documents that are not the Mabini text, drawn by hash, labelled by Claude by reading them before any answer was computed, scored once on frozen code (`voice.mjs` sha256 `291403c58df5`).

| | right | put in the wrong mouth | would not say |
|---|---|---|---|
| the file's speaker for every line (v0) | 66 (73%) | 13 | 11 |
| `voice.mjs` | 83 (92%) | 5 | 2 |

An earlier 90 were scored first (frozen `bf5a53490152`: 51 right, 9 wrong, 30 would not say), used to fix four bugs, and are development data since. The labels are one model's reading and have not been checked by a person.

On the whole baseline: of 19,253 claims that had been filed under a named person or speaker, 2,137 (11%) are not that person's words.

**Known misses, one family: front and back matter.** A title page and a publisher's line presumed to be the author's; a compiler's preface and a court record inside *The Confessions of Nat Turner* presumed to be Turner's; an author's bio line at the foot of an article. Also seen in the development set and not fixable from format: a transcript that prints the interviewee's closing answer under the interviewer's name. The three counts in `LIMITS` are typed in and owed a null.

**Source counting.** The Mabini text is in the library twice, byte-identical in two collections. Counting files would have made it two sources and held. Sources are counted by the text of the file, so it is one.
