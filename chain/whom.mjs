#!/usr/bin/env node
// whom.mjs: WHOM EACH HE, SHE AND THEY OF A TEXT MAY BE ON, WRITTEN ON THE LOG. The reader says who is possible and how much (reader whom.js), once, as one entry of its own:
//   panini.text_whom (SIG·Ground)  { doc: the sha256 of the text's bytes, words: the read's whom.words, or null with `gaps` when it could not be read }
// It loads no other part. Who it IS is Penelope's to hold, tell otherwise and show, from this entry, with her own command (organs/whom-held.mjs).
//   node chain/whom.mjs <logdir> <textfile>
// Run again on the same text, the same reading adds nothing. env: PHAROS_LIB (the log library's module) or PHAROS_REPO (its checkout), and what the reader needs.
import { readFileSync, realpathSync } from "node:fs"; import { createHash } from "node:crypto"; import { join, resolve } from "node:path"; import { fileURLToPath, pathToFileURL } from "node:url";
export const KIND = "panini.text_whom", CELL = "SIG·Ground";
const said = (b) => JSON.stringify([b.gaps, b.words?.map((w) => [w.at, w.word, w.kind, w.say ?? null, w.possible.map((p) => [p.id, p.belief])]) ?? null]);   // field by field: the log keeps a body's keys in its own order
/** writeWhom({ P, dir, doc }, read) -> the entry, or null when the newest one for this text already says the same */
export function writeWhom({ P, dir, doc }, w) {
  const h = P.open("reading", { dir, writer: "panini" }); if (!P.hasKind(h, KIND)) P.weave(h, { cell: "DEF·Figure", kind: "kind", addr: `kind:${KIND}`, body: { name: KIND, cell: CELL } });
  const body = JSON.parse(JSON.stringify({ doc, words: w.whom?.words ?? null, gaps: (w.gaps ?? []).map((g) => g.gap) })), was = P.entries(h).filter((e) => e.kind === KIND && e.body.doc === doc).reduce((a, x) => (a?.at > x.at ? a : x), null);
  if (was && said(was.body) === said(body)) return null;
  return P.weave(h, { cell: CELL, kind: KIND, addr: `text_whom:${doc}`, of: was ? [was.id] : [], body });
}
if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [dirArg, file] = process.argv.slice(2), refuse = (why) => { console.error(`refused: ${why}`); process.exit(2); };
  if (!dirArg || !file) refuse("usage: node chain/whom.mjs <logdir> <textfile>");
  const lib = process.env.PHAROS_LIB ?? (process.env.PHAROS_REPO && join(process.env.PHAROS_REPO, "lib/pharos.mjs")); if (!lib) refuse("set PHAROS_LIB (the log library's module) or PHAROS_REPO (its checkout)");
  const P = await import(lib.startsWith("file:") ? lib : pathToFileURL(resolve(lib)).href), bytes = readFileSync(file), { readDocument } = await import("../reader/reading.js"), w = await readDocument(bytes.toString("utf8"), { lexicon: "hyperlexicon" });
  const e = writeWhom({ P, dir: resolve(dirArg), doc: createHash("sha256").update(bytes).digest("hex") }, w); console.log(JSON.stringify({ wrote: e?.id ?? null, words: w.whom?.words.length ?? null }));
  if (!w.whom) refuse((w.gaps ?? []).map((g) => g.gap).join(", ") || "the read holds no pointing word");
}
