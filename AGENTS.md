<!-- pharos:begin agents-md v1 -->
## pharos (shared log)

This repo is wired to pharos, the one shared log. `pharos.json` in this directory points at the library.

- Ask the log, do not read its files: `node <pharos>/bin/pharos.mjs fold --dir <pharos dir>`.
- Record a step as an entry with `weave`; never edit the log by hand.
- Never edit `.pharos/` (the installer's journal). To remove this wiring: `node <pharos>/bin/pharos.mjs undo-door all --target <this dir>`.
<!-- pharos:end agents-md -->
