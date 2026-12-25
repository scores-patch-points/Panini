#!/usr/bin/env node
// deal.mjs: A TABLE WITH ITS ENTRIES DEALT: the control every table is held against, and the planted table the gate must refuse.
// Within a language's entry, wherever an object or a list holds numbers of its own, those numbers are shuffled by seed among the places that held them. Keys, shape and everything that is not a
// number stay. So the dealt table holds the very same numbers as the true one, and nothing of which number belongs where. One rule for every table and every language.
//   dealt(table, seed, { only: [stems] })  ->  { table, moved }     moved: how many places now hold another number (0: nothing could be dealt; it is then no control)
//   node eval/scoreboard/deal.mjs <table.json[.gz]> <seed> [stem,stem] > dealt.json
import fs from "node:fs"; import zlib from "node:zlib"; import path from "node:path"; import { fileURLToPath } from "node:url"; import { rng, shuffle } from "./splits.mjs";
export function dealt(table, seed, { only = null } = {}) { const rnd = rng(seed >>> 0); let moved = 0;
  const walk = (x) => { if (x === null || typeof x !== "object") return x; const keys = Array.isArray(x) ? x.map((_, i) => i) : Object.keys(x), out = Array.isArray(x) ? [] : {}, num = keys.filter((k) => typeof x[k] === "number"), deal = shuffle(num.map((k) => x[k]), rnd);
    num.forEach((k, i) => { if (deal[i] !== x[k]) moved++; }); const to = new Map(num.map((k, i) => [k, deal[i]])); for (const k of keys) out[k] = to.has(k) ? to.get(k) : walk(x[k]); return out; };
  if (table && typeof table === "object" && table.languages && typeof table.languages === "object") { const L = {}; for (const [stem, e] of Object.entries(table.languages)) L[stem] = !only || only.includes(stem) ? walk(e) : e; return { table: { ...table, languages: L }, moved }; }
  return { table: walk(table), moved }; }
export const readTable = (f) => { const b = fs.readFileSync(f); return JSON.parse(f.endsWith(".gz") ? zlib.gunzipSync(b) : b); };
export const writeTable = (f, t) => fs.writeFileSync(f, f.endsWith(".gz") ? zlib.gzipSync(JSON.stringify(t)) : JSON.stringify(t) + "\n");
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) { const [f, seed, only] = process.argv.slice(2); if (!f || !seed) { console.error("node eval/scoreboard/deal.mjs <table.json[.gz]> <seed> [stem,stem]"); process.exit(2); }
  const d = dealt(readTable(f), +seed, { only: only ? only.split(",") : null }); process.stdout.write(JSON.stringify(d.table) + "\n"); console.error(`${d.moved} places hold another number`); }
