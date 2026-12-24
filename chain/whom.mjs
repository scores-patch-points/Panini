#!/usr/bin/env node
// whom.mjs: WHOM EACH HE, SHE AND THEY IS ON, FROM A TEXT TO PENELOPE'S LOG, AND BACK. The reader says who is possible and how much (reader whom.js); Penelope holds it with its rivals (her organs/whom-held.mjs).
//   node chain/whom.mjs <logdir> read <textfile>                  read the text once, hold every call, show them
//   node chain/whom.mjs <logdir> tell <textfile> <n> <id|none> <who says so>      the n-th word is on <id>, by a named source; the call before it stays on the log
//   node chain/whom.mjs <logdir> show <textfile>                  what stands
// Below the line it shows "they": nobody is named. env: PENELOPE_HOME, PHAROS_REPO, PHAROS_HOME, and what the reader needs.
import { readFileSync } from "node:fs"; import { createHash } from "node:crypto"; import { join, resolve } from "node:path"; import { pathToFileURL } from "node:url";
const [dirArg, verb, file, ...rest] = process.argv.slice(2), refuse = (why) => { console.error(`refused: ${why}`); process.exit(2); };
if (!dirArg || !["read", "tell", "show"].includes(verb) || !file) refuse("usage: node chain/whom.mjs <logdir> read|tell|show <textfile> [n id|none who]");
for (const k of ["PENELOPE_HOME", "PHAROS_REPO", "PHAROS_HOME"]) if (!process.env[k]) refuse(`set ${k}`);
const load = (home, f) => import(pathToFileURL(join(process.env[home], f)).href), P = await load("PHAROS_REPO", "lib/pharos.mjs"), { holdWhom, tellWhom, whomHeld } = await load("PENELOPE_HOME", "organs/whom-held.mjs");
const text = readFileSync(file, "utf8"), at = { P, dir: resolve(dirArg), doc: createHash("sha256").update(text).digest("hex") };
if (verb === "read") { const { readDocument } = await import("../reader/reading.js"), w = await readDocument(text, { lexicon: "hyperlexicon" }); if (!w.whom) refuse((w.gaps ?? []).map((g) => g.gap).join(", ") || "the read holds no pointing word"); console.log(JSON.stringify(holdWhom(at, w.whom.words))); }
const held = [...whomHeld(at)].sort((a, b) => a[0] - b[0]);
if (verb === "tell") { const [n, to, ...who] = rest, c = held[Number(n) - 1]; if (!c || !to || !who.length) refuse("say which word (its number in show), whom it is on (an id, or none), and who says so"); if (to !== "none" && !/^at:\d+$/.test(to)) refuse("an id looks like at:0"); tellWhom(at, { at: [c[0]], to: to === "none" ? null : to, by: who.join(" ") }); }   // regex-ok: an id of ours, not language
const nameAt = (id) => text.slice(Number(id.slice(3))).split(/[\s,.;:!?]/, 1)[0];   // regex-ok: only to print the word that stands at an id
[...whomHeld(at)].sort((a, b) => a[0] - b[0]).forEach(([s, c], i) => console.log(`${i + 1}. ${text.slice(Math.max(0, s - 25), s).replace(/\s+/g, " ")}[${text.slice(s).split(/[\s,.;:!?]/, 1)[0]}] -> ${c.to ? `${nameAt(c.to)} (${c.to})` : "they"}, ${c.standing}${c.by ? ` by ${c.by}` : ""}${c.before ? `, ${c.before} earlier kept` : ""} | ${c.possible.slice(0, 3).map((p) => `${p.word} ${p.id} ${p.belief}`).join(", ")}`));   // regex-ok: printing
