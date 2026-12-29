#!/usr/bin/env node
// build-first-reading.mjs -> bank/first/udhr-eng.reading: HER READING OF THE DECLARATION, the first thing every other reading is written against (chain/kept-readings.mjs).
// The text is the stack's own first thing, letter for letter (pharos lib/ground.mjs FIRST); it is read once through the one full door, and a missing capacity or a silent dictionary stops it.
// Run it again whenever the reader's reading of the Declaration changes: a stack laid on the old reading cannot be opened with the new one, so this is done before anything is laid for keeps.
//   node scripts/build-first-reading.mjs        env PHAROS_LIB (the log library's module), and what a read needs (reader/reading.js)
import fs from "node:fs"; import { createHash } from "node:crypto"; import { readDocument } from "../reader/reading.js"; import { capacitiesOf } from "../reader/the-fold/pharos-gate.mjs"; import { packReading, openReading } from "../chain/reading-bytes.mjs";
if (!process.env.PHAROS_LIB) { console.error("refused: set PHAROS_LIB, the log library's module; the first text is taken from it, never from a copy here"); process.exit(2); }
const { FIRST } = await import(new URL("./ground.mjs", process.env.PHAROS_LIB).href), text = FIRST.bytes().toString("utf8"), w = await readDocument(text, { language: "eng" });
const c = capacitiesOf(w), miss = c.available.filter((x) => !c.used.includes(x)); if (miss.length || w.error || w.aliasReport?.gap) { console.error("refused: the Declaration was not read whole", miss, w.error ?? "", w.aliasReport?.gap ?? ""); process.exit(1); }
const g = {}; for (const x of w.gaps ?? []) g[x.gap ?? x] = (g[x.gap ?? x] ?? 0) + 1;
const read = { sentences: w.sentences, lines: w.eot.map((e) => [e.sentId, e.surface.lines]), links: w.wordLinks.map((l) => [l.word, l.at, l.to, l.toWord, l.belief, l.guess]), gaps: g }, bytes = packReading(text, read);
if (JSON.stringify(openReading(text, bytes)) !== JSON.stringify(read)) { console.error("refused: the packed reading does not open to what was read"); process.exit(1); }
const out = new URL("../bank/first/udhr-eng.reading", import.meta.url), was = fs.existsSync(out) ? fs.readFileSync(out) : null; fs.writeFileSync(out, bytes);
console.log(JSON.stringify({ sentences: read.sentences.length, rows: read.lines.reduce((n, [, l]) => n + l.length, 0), bytes: bytes.length, sha256: createHash("sha256").update(bytes).digest("hex").slice(0, 16), changed: !was || !was.equals(bytes), capacities: `${c.used.length}/${c.available.length}`, gaps: g }));
