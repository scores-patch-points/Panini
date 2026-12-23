<!-- pharos:begin agents-md v1 -->
## pharos (shared log)

This repo is wired to pharos, the one shared log. `pharos.json` in this directory points at the library.

- Ask the log, do not read its files: `node <pharos>/bin/pharos.mjs fold --dir <pharos dir>`.
- Record a step as an entry with `weave`; never edit the log by hand.
- Never edit `.pharos/` (the installer's journal). To remove this wiring: `node <pharos>/bin/pharos.mjs undo-door all --target <this dir>`.
<!-- pharos:end agents-md -->

## No wrong door
Every repo of the Fold is a door into the whole: there is **no wrong door**. Whichever one you land in, these two answers are the same. The map: https://github.com/scores-patch-points/scores-patch-points.
- **To read a text:** there is one reader, Pāṇini: `readDocument` in `reader/reading.js` of [Panini](https://github.com/scores-patch-points/Panini). It turns a text into EOT, with kāraka roles and referents. It refuses to read unless the hyperlexicon answers: get the hyperlexicon running, never switch it off. No other repo owns a reader, and any other way of reading you find is old.
- **To install and start everything:** install Elinor, from [scores-patch-points/elinor](https://github.com/scores-patch-points/elinor) (private: ask for access), and follow its README. Do not put the parts together by hand. The parts stand alone, write to one shared log, Pharos, and do not call each other; an Elinor instance joins them.

## Reading (for future agents)
- Read Panini's `HOW-WE-READ.md` and `CANON.md` before touching reading (where they name Zenodotus `native/`, the reader is now Panini's `reader/`). `readFull` (`reader/reading-full.js`) composes claims, notes and acts on `readDocument`; pass it `lexicon: "hyperlexicon"`, because its own default, `false`, is refused.
- Read whole documents. Never `lexicon: false`, never a degraded read, never your own tokenizer, parser or word-list reader. Check the result's gaps, `aliasReport` and the capacities used (`capacitiesOf`). A gap is a failure to fix, not to hide; a clean gap list is not proof.
- Natural-language mechanics go in Panini. General, experience-based work that runs in EOT (or gets us there) goes in khora, janus or penelope and writes to that instance's shared pharos log.
- Only when you work on one part without an Elinor instance: the hyperlexicon is asked at `HL_DOOR` (default `http://127.0.0.1:11450`), which janus's `native/organs/hyperlexicon/door.mjs` serves, and a full read is also handed `PHAROS_HOME` and `PHAROS_REPO` (a pharos checkout), `PHAROS` (the instance's log; unset, pharos picks its own), `KHORA_JANUS_HOME` (a janus checkout), `KHORA_PRIORS_DIR` (language priors, published as a Zenodotus release), `FOLD_FEATCTX_DIR` (else Panini's `tables/`), `FOLD_SUPPORT_AUX` (`tables/support-aux.json`, for janus's clause cutting), `FOLD_LIBRARY` (optional data library).
