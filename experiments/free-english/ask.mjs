#!/usr/bin/env node
// ask.mjs <words.json or dev> : how many questions about a word leave that word the verb's subject (MARKS.md, F1 and F2), read as the live reader reads (rowsOfFor, its counted tables attached). Env as for a read. SHOW=1 prints the wrong ones.
import fs from "node:fs"; import path from "node:path";
const { rowsOfFor } = await import("../../reader/reading.js"), here = path.dirname(new URL(import.meta.url).pathname), set = process.argv[2], R = await rowsOfFor("eng"); if (!set || R.gap) { console.error("REFUSED: ask.mjs <words.json or dev>; the English reader must be there", R.gap ?? ""); process.exit(2); }
const dev = () => { const w = fs.readFileSync(path.join(here, "dev.txt"), "utf8").trim().split(" "); return { mean: w, do: w.slice(0, 20), matter: w.slice(0, 20) }; };
const W = set === "dev" ? dev() : JSON.parse(fs.readFileSync(set, "utf8")), n = {};
const Q = [...W.mean.map((w) => ["mean", 2, 3, `What does ${w} mean?`]), ...W.do.map((w) => ["do", 3, 4, `What does a ${w} do?`]), ...W.matter.map((w) => ["matter", 2, 3, `Why does ${w} matter?`])];
for (const [k, w, v, q] of Q) { const r = R.rowsOf(q), b = (x) => String(x?.deprel).split(":")[0], ok = r[w]?.head === v + 1 && b(r[w]) === "nsubj" && r[v]?.head === 0; (n[k] ??= [0, 0])[1]++; n[k][0] += ok; if (!ok && process.env.SHOW) console.log("  ", r.map((x) => `${x.form}/${x.upos}/${x.head}/${x.deprel}`).join(" ")); }
console.log(Object.entries(n).map(([k, [a, b]]) => `${k} ${a} of ${b}`).join(", "), "| all", Object.values(n).reduce((a, x) => a + x[0], 0), "of", Q.length);
