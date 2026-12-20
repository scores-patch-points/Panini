// build-set.mjs [seed] — the fresh messy set for the second reading: 20 reported sentences from eval/givers' sets (all five),
// each with its giver token corrupted by ONE seeded edit. The clean sentence is the ground the second reading is judged against;
// the giver is the clean read's top giver (the labeller is asked separately, and never sees this file's output).
import fs from "node:fs";
import { readDocument } from "../../reader/reading.js";
const seed = Number(process.argv[2] ?? 20261220);
let s = seed >>> 0;
const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
const pick = (a) => a[Math.floor(rnd() * a.length)];
const sets = fs.readdirSync("eval/givers/sets").sort();
const clean = sets.flatMap((d) => JSON.parse(fs.readFileSync(`eval/givers/sets/${d}/eng.json`, "utf8")).map((p) => p.reported));
// each sentence read on its own, so every record is exactly one source sentence
const givers = [];
for (const c of clean) { const e = await readDocument(c, { language: "eng" }); givers.push(e.givers?.[0]?.ladder ?? []); }
const lapse = (w) => { const op = pick(["insert", "delete", "substitute", "transpose"]), i = 1 + Math.floor(rnd() * (w.length - 2)), x = String.fromCharCode(97 + Math.floor(rnd() * 26));
  if (op === "insert") return w.slice(0, i) + x + w.slice(i);
  if (op === "delete") return w.slice(0, i) + w.slice(i + 1);
  if (op === "substitute") return w.slice(0, i) + x + w.slice(i + 1);
  return w.slice(0, i - 1) + w[i] + w[i - 1] + w.slice(i + 1); };
const order = clean.map((_, i) => i).sort(() => rnd() - 0.5);
const out = [];
for (const i of order) {
  const top = givers[i].at(-1); if (top.rung === 0 || !top.who) continue;
  const word = top.who, at = clean[i].indexOf(word); if (at < 0 || word.length < 4) continue;
  const bad = lapse(word);
  out.push({ clean: clean[i], messy: clean[i].slice(0, at) + bad + clean[i].slice(at + word.length), giver: word, from: word, to: bad });
  if (out.length === 20) break;
}
fs.writeFileSync("eval/second-reading/sets/eng.json", JSON.stringify(out, null, 1) + "\n");
console.log(`wrote ${out.length} pairs (seed ${seed})`);
console.log(out.map((p) => `${p.giver} -> ${p.to}: ${p.messy}`).join("\n"));
