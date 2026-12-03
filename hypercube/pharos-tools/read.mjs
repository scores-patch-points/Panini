// read.mjs — read the shared Panini pharos.   usage: node read.mjs [what-prefix] [--full]   (same two environment variables as write.mjs)
import { join } from "node:path"; import { readdirSync } from "node:fs";
const REPO = process.env.PHAROS_REPO, LOG = process.env.PANINI_PHAROS;
if (!REPO || !LOG) { console.error("set PHAROS_REPO (a clone of the pharos repo, branch work-log) and PANINI_PHAROS (the shared log directory)"); process.exit(2); }
const P = await import(join(REPO, "lib/pharos.mjs")); const prefix = process.argv.slice(2).find((a) => !a.startsWith("--")) ?? "", full = process.argv.includes("--full");
const writer = readdirSync(LOG).find((x) => /\.(jsonl|phb)$/.test(x))?.replace(/\.(jsonl|phb)$/, ""); // regex-ok: a log file's name; any one writer's handle reads the whole folder
if (writer) for (const e of P.entries(P.open("pharos", { dir: LOG, writer }))) { if (e.kind !== "work" || !String(e.body?.what ?? "").startsWith(prefix)) continue;
  console.log(`${e.at}  ${e.by}  ${e.body.what}  id=${e.id.slice(0, 12)}`); console.log(full ? JSON.stringify(e.body, null, 1) : "   " + JSON.stringify(e.body).slice(0, 300)); }
