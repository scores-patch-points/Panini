# One reading, on the hub: pass marks (2026-12-21, committed before the code)

The owner: "Get it wired in and get us one canonical reading pipeline for everything", then: "lots of repos may be spokes that do their own work, writing to a
single per instance hub instead of calling each other". So canonical means ONE WRITER OF READINGS, not one function every repo imports.

## The shape
- Panini's reader (`rowsOfFor`) is the only place that turns text into rows. Which words deny, and where a denial lands (`negators.mjs`), is settled there, for whichever parser is set.
- Panini's spoke (`reader/spoke.mjs`) is handed the instance's hub and writes one `panini.reading` a sentence: the text, the rows, what parsed it, what settled the denials.
  The address holds a digest of the text and of what read it, so a changed reader never serves an old reading. A sentence already on the hub is not read again.
- Another spoke takes rows from the hub's entry. It loads no parser and imports nothing of Panini's. The story chain's `observation` already works so and stays.

## Before (this machine, 2026-12-21, at 87136f0)
Negation gold (80, REUSED), rows from the front door only: own parser 65, Stanza 66. The story chain's private path: 73.
Panini tests: 263, 250 pass, 3 fail (none touches this).
Bypasses found: chain/story.mjs; Bateson say/elinor.mjs and say/omni.mjs (the live chat: raw parser rows, no denial repair at all).

## Marks
- C1 Negation gold through the front door: Stanza at least 73, own parser more than 65, and no sentence right before is wrong after, for either.
- C2 The story chain has no parser of its own. The three pair sets (96, 40, 48; all REUSED) score no lower than the last run: 96, 24 of 24 and 1 of 16, 19 of 28 and 2 of 20.
- C3 Rows for languages other than English are byte for byte what they were (a probe of ten languages): the rule for where a denial lands was only measured on English.
- C4 No Panini test that passed fails; the givers score is no lower (247 of 352).
- C5 Lesion: with the spoke given a hub that already holds a reading, no parser is asked. With the reading removed, it is.
- C6 Elinor's behaviour check: every line that changes is listed and judged; none may change for the worse.
- C7 A gate fails when a file outside the named list makes its own rows. Shown to fail on a planted bypass.

## Not claimed
Denials carried by meaning ("failed to", "refused to", "without") are not in this. Which parser is the default is not changed. the-fold and the old copy in Zenodotus are listed, not moved.

## Erratum 1 (after the runs; no mark moved)
C4 names the givers score as "247 of 352". Those are two counts, not one: 247 reported sentences and 352 own views, each of 404.
That ratchet reads with a bare parser of its own, so it cannot see the front door. The same sets were also scored through the front door; both are in the result.
