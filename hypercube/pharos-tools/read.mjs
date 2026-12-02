// read.mjs — read the shared Panini pharos.   usage: node read.mjs [what-prefix] [--full]   (same two environment variables as write.mjs)
import { join } from "node:path"; import { readdirSync } from "node:fs";
const REPO = process.env.PHAROS_REPO, LOG = process.env.PANINI_PHAROS;
if (!REPO || !LOG) { console.error("set PHAROS_REPO (a clone of the pharos repo, branch work-log) and PANINI_PHAROS (the shared log directory)"); process.exit(2); }
const P = await import(join(REPO, "lib/pharos.mjs")); const prefix = process.argv.slice(2).find((a) => !a.startsWith("--")) ?? "", full = process.argv.includes("--full");
for (const f of readdirSync(LOG).filter((x) => x.endsWith(".jsonl"))) { const name = f.replace(/\.jsonl$/, ""); const h = P.open("pharos", { dir: LOG, writer: name });
  for (const e of P.entries(h)) { if (e.kind !== "work" || !String(e.body?.what ?? "").startsWith(prefix)) continue; console.log(`${e.at}  ${name}  ${e.body.what}  id=${e.id.slice(0, 12)}`); console.log(full ? JSON.stringify(e.body, null, 1) : "   " + JSON.stringify(e.body).slice(0, 300)); } }
