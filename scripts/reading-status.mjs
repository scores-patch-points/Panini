// reading-status.mjs — what is working, read off the log: per layer, what has been deposited and the latest score of each arm.
// env: PHAROS_REPO, KHORA_READING_LOG.
import fs from "node:fs"; import path from "node:path"; import { pathToFileURL } from "node:url";
const dir = process.env.KHORA_READING_LOG, repo = process.env.PHAROS_REPO; if (!dir || !repo) throw new Error("set KHORA_READING_LOG and PHAROS_REPO");
const P = await import(pathToFileURL(path.join(repo, "lib/pharos.mjs")).href);
const writer = fs.readdirSync(dir).find((f) => /\.(jsonl|phb)$/.test(f)).replace(/\.(jsonl|phb)$/, ""); // regex-ok: a log file's name
const all = P.entries(P.open("reading", { dir, writer }));
const kinds = new Map(); for (const e of all) { if (["kind", "frame"].includes(e.kind)) continue; const k = `${e.by}  ${e.kind}  ${e.cell}`; kinds.set(k, (kinds.get(k) ?? 0) + 1); }
console.log("deposited:"); for (const [k, n] of [...kinds].sort()) console.log(`  ${String(n).padStart(6)}  ${k}`);
const m = new Map(); for (const e of all) if (e.kind === "panini.measure" && !(m.get(e.addr)?.at > e.at)) m.set(e.addr, e);
console.log("latest scores (mention layer; head match; exploratory):");
for (const e of m.values()) { const pct = ([a, b]) => (b ? `${(100 * a / b).toFixed(1)}% (${a}/${b})` : "-"); console.log(`  ${e.addr.replace("measure:mention-head:", "")}  chain ${pct(e.body.counts.chain)}  right ${pct(e.body.counts.right)}  at ${e.at}`); }
