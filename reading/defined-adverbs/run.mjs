// run.mjs: is each sentence of set.json denied or said, by the live English reader? See PREREG.md
import fs from "node:fs"; import { rowsOfFor } from "../../reader/reading.js"; import { clausesOf } from "../../reader/adapters/text/nested-clauses.js";
const S = JSON.parse(fs.readFileSync(new URL(`./${process.argv[2] ?? "set.json"}`, import.meta.url), "utf8")), p = await rowsOfFor("eng", { reader: "ours" }), wrong = [], n = {};
for (const k of ["denied", "said"]) { n[k] = 0; for (const s of S[k]) { const c = clausesOf(p.rowsOf(s)).find((x) => x.relation === "root"), d = c?.polarity === "-"; if (d) n[k]++; if (d !== (k === "denied")) wrong.push(`${k}: ${s}`); } }
console.log(JSON.stringify({ "denied, of 20 denied": n.denied, "denied, of 20 said": n.said, dictionary: p.denials?.dictionary ?? null })); for (const w of wrong) console.log("  wrong", w); process.exit(0);
