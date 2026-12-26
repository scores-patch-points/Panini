#!/usr/bin/env node
// eval/owed/confirm.mjs: the one held-out reading of the expectation (PLAN-2 marks 0, 1, 4), or the same on select with --rehearse.
//   confirm.mjs <fit rows> <select rows> <out dir> [--part=fold-2 --claim=voids.owed | --rehearse]
// The part is taken through the scoreboard's own door (splits.mjs takePart): written down as spent before a sentence is read, and opened only for the programs this run starts.
import fs from "node:fs"; import path from "node:path"; import { spawnSync } from "node:child_process"; import { fileURLToPath } from "node:url"; import { takePart } from "../scoreboard/splits.mjs";
const HERE = path.dirname(fileURLToPath(import.meta.url)), a = process.argv.slice(2), [fit, sel, out] = a.filter((x) => !x.startsWith("--")), opt = Object.fromEntries(a.filter((x) => x.startsWith("--")).map((x) => { const [k, v] = x.slice(2).split("="); return [k, v ?? true]; }));
if (!out || (!opt.rehearse && !(opt.part && opt.claim))) { console.error("confirm.mjs <fit rows> <select rows> <out dir> [--part= --claim= | --rehearse]"); process.exit(2); }
const part = opt.rehearse ? "select" : opt.part, rows = path.join(out, "rows"), P = path.join(HERE, "params.json"); fs.mkdirSync(out, { recursive: true }); const ticket = opt.rehearse ? null : takePart(opt.claim, [part]);
const run = (f, ...x) => { const r = spawnSync(process.execPath, [path.join(HERE, f), ...x], { stdio: ["ignore", fs.openSync(path.join(out, `${f}.txt`), "a"), "inherit"], env: ticket ? { ...process.env, BOARD_TICKET: ticket } : process.env }); if (r.status !== 0) { console.error(`${f} failed`); process.exit(1); } };
run("rows.mjs", part, rows); run("marks.mjs", "score", fit, sel, rows, P, path.join(out, "marks.json"), "--field=x"); run("marks.mjs", "score", fit, sel, rows, P, path.join(out, "marks-without-three.json"), "--field=x", "--leave=eng,spa,cat");
run("hide.mjs", part, fit, rows, P, path.join(out, "hide.jsonl"), "--each=60"); run("hide-score.mjs", path.join(out, "hide.jsonl"), fit, P, path.join(out, "hide.json")); console.log("done", part);
