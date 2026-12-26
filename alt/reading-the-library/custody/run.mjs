#!/usr/bin/env node
// node run.mjs <log folder> <documents folder> [--verify-only]
// env: PHAROS_LIB (the path of pharos's lib/pharos.mjs). No default: a missing one is refused by name.
// Writes only new entries to the log you name. Use a copy until you trust it.
import path from "node:path";
import { pathToFileURL } from "node:url";
import { documentsIn, link, verify } from "./custody.mjs";

const [log, docsDir] = process.argv.slice(2).filter((a) => !a.startsWith("--"));
if (!process.env.PHAROS_LIB) { console.error("refused: set PHAROS_LIB to pharos's lib/pharos.mjs"); process.exit(2); }
if (!log || !docsDir) { console.error("usage: node run.mjs <log folder> <documents folder> [--verify-only]"); process.exit(2); }
const P = await import(pathToFileURL(path.resolve(process.env.PHAROS_LIB)).href);
const h = P.open("khora", { dir: path.resolve(log), writer: "claude.custody", frame: false });
const docs = documentsIn(path.resolve(docsDir));
if (!process.argv.includes("--verify-only")) console.log("linked:", JSON.stringify(link(P, h, docs)));
const r = verify(P, h, docs);
console.log("documents:", JSON.stringify(r.documents));
console.log("entries whose chain reaches a document:", r.standing, "| broken:", r.fallen);
console.log("by kind:", JSON.stringify(r.byKind));
process.exit(r.fallen ? 1 : 0);
