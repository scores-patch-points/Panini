# How Panini reads the library (Zenodotus)

**Standing: ALT PLAN, 2026-12-15 (see `README.md` beside this file). Nothing here is built.** It extends `HOW-WE-READ.md`, which says how a text is read, with how the library's documents are read and what each read must leave. The form is in `reading-a-document.eot`. It passes the EOT checker (7 of 7 assemblies), which shows the form is legal, not that the idea is true.

Rulings it follows: Panini is the reading pipeline. Zenodotus is only a library. One reading path. Everything an instance does is written to its shared pharos log. The owner's stand-alone ruling: no repo reaches another by a default path. The new code in this plan follows it, with the library folder an argument or an environment variable and no default. The reader does not follow it yet (see Gaps).

## Why custody

Reading gives claims. A claim is true for us only as far as it conforms to what we hold, and we can know that only by the chain of custody of the perception: who said it, in which document, at which bytes, read by what, under which licence. A remembered claim with no chain cannot be checked, so it cannot be used. Everything below is therefore a **referent**: born once, addressed, never silently merged or overwritten.

## The one rule

A document of the library is read once, through the one door, as a referent at its byte address. Everything the read leaves keeps a chain back to that address. A read that cannot be written to the instance's pharos log does not happen.

## What the library hands Panini

- A folder the caller names. No default.
- Per document: its path, the sha256 of its bytes (its address), words, language and how it was told, the licence line, and the header claims as the file states them (title, author or interviewee, date, perspective). A claim no one states is null. Zenodotus `scripts/ingest-corpus.mjs` already writes this much as one `source` entry per document.

## Which documents, in what order

1. **Witnesses first**: the documents the library's own gate admits on evidence about that document (`scripts/udhr-core/perspective-gate.mjs`, policy `perspective-policy.json`). Today that is 253, once documents whose licence forbids copying are set aside.
2. A document with no declared standpoint is a **control**: read, never ground. A collection of first-person narratives whose files carry no standpoint stays control until each file carries its own.
3. Then references, by collection, in the order the owner names.

Language is the declared one, else the one heard; the entry says which. A language with no prior is a named gap and is never read as English. The library's ingest manifest lists 16,981 documents. Only English has been read so far, and only some of that, so most of the library is unread. Say so; do not hide it. A licence line that forbids copying refuses the read, and the refusal is an entry.

## What a read must leave

| Referent | What it carries |
|---|---|
| the document | its address; the header claims; the licence line |
| the speaker | whose voice it is, from the first of these that exists: the author, interviewee or `who` the header names; the catalogue author; the speaker code in the file name; the archive itself, as an institutional voice. Else a typed gap. Reported speech takes its own speaker, or is a typed gap |
| each being | born at first mention, keeps its address; sameness does not chain |
| each claim | predicate, each participant as a referent, affirmed or denied, stated or not, **whose**, and the byte span it came from |
| the entry | written once to the log; carries the licence of its least permissive source |

## The chain

A claim counts only while its chain reaches a byte span of a document that stands in the teaching edition (the list, by hash, of documents the owner admits as the core teaching). If a document leaves the edition, the claim and everything resting on it falls. The entries stay, superseded and never erased.

Derived data inherits the licence of its least permissive source. Panini releases only data whose licence allows commercial use, so what is read from non-commercial witnesses stays in the instance.

## Where Panini stops

Panini ends at the record. janus marks the clauses. Penelope proposes, tests and lands beliefs: a claim is held only if it survives removing any one source, and "you told me" is never "I hold".

## What to measure first

1. **Whose.** On first-person documents, hand-check a sample of claims for the right speaker. The null is speakers shuffled across claims. No threshold is chosen here.
2. **Custody.** Every claim's chain reaches a byte span. Any break is a bug.
3. **The belief test, on a source held out.** Removing one source changes a verdict when it should, and not when it should not.

## Gaps

- A claim does not say who said it today (`HOW-WE-READ.md`). Saying whose is this plan's first change, and it belongs in claim cutting, which is in two places now. janus pull request 59 (`layerOf` carries a sentence's declared speaker and addressee) is already part of the way there. Build on Panini after the clause cutter has moved here, not before, or the two will conflict.
- The reader finds its data through sibling folders today (`prior-source`'s sibling paths, and `libraryFile`, which defaults to Zenodotus beside Panini). If the stand-alone ruling applies to the reader, that is a change of its own, for the owner to say.
- Reported speech has a speaker only where the reader marks it.
- Most of the library is unread: other languages have no reading yet.
- Penelope counts a source once, by its name; a copy under another name is not detected.
- `ingest-corpus.mjs` and `read-corpus.mjs` live in Zenodotus, whose card says the reading machinery does not belong there. Moving them here, taking the library folder as an argument, is for the owner to decide.
