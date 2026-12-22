// draw-real.mjs <out.json> : places the dictionary offers in real library text, by a seeded shuffle (PREREG.md erratum 7). No smell is run here
import fs from "node:fs"; import path from "node:path"; import crypto from "node:crypto"; import { rowsOfFor } from "../../reader/reading.js"; import { carriedOver } from "../../reader/adapters/text/carried-denial.mjs";
const L = process.env.FIRST_READING ?? process.env.ZENODOTUS_HOME; if (!L) throw new Error("FIRST_READING: the library");
const p = await rowsOfFor("eng", { reader: "ours" }), seg = new Intl.Segmenter("en", { granularity: "sentence" }), key = (x) => crypto.createHash("sha256").update(`real-7|${x}`).digest("hex"), out = [];
const under = (d) => fs.statSync(d).isDirectory() ? fs.readdirSync(d, { recursive: true }).map((f) => path.join(d, f)).filter((f) => f.endsWith(".txt")) : [d];
for (const [from, most, dirs] of [["wikipedia", 150, ["02-encyclopedic/wikipedia"]], ["first person", 80, ["douglass-narrative", "equiano-narrative", "jacobs-incidents", "eastman-indian-boyhood", "zitkala-american-indian-stories", "woolf-room-of-ones-own"].map((f) => `20-first-person-voices/${f}.txt`)]]) {
  const all = new Set(); for (const f of dirs.flatMap((d) => under(path.join(L, d)))) for (const para of fs.readFileSync(f, "utf8").replaceAll("\r", "").split("\n\n")) for (const s of seg.segment(para.split("\n").join(" "))) { const t = s.segment.trim(); if (t.length >= 20 && t.length <= 500 && !t.endsWith("?")) all.add(t); }
  let n = 0, read = 0; for (const t of [...all].sort((a, b) => (key(a) < key(b) ? -1 : 1))) { if (n >= most) break; read += 1; const rows = p.rowsOf(t) ?? [], places = rows.filter((r) => r.deprel === "xcomp").flatMap((r) => carriedOver(rows, r.lemma, p.definesDenial).map((x) => ({ verb: String(r.lemma).toLowerCase(), ...x }))); if (!places.length) continue; const x = places[0]; out.push({ from, text: t, verb: x.verb, over: x.over, name: x.name }); n += 1; }
  console.log(`${from}: ${all.size} sentences, ${read} read, ${n} places`);
}
fs.writeFileSync(process.argv[2], JSON.stringify(out, null, 1)); process.exit(0);
