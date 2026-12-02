// cube-show.mjs — one text, read once, shown as the grid: layers down, operators across.  usage: node reading/cube-show.mjs <iso639-3> "<text>"
import { readLayers } from "./layers.mjs"; import { LAYERS, OPS, ROWS } from "./cube-parse.mjs";
const [language, text] = process.argv.slice(2), r = await readLayers(text, { language }), at = new Map(r.cube.cells.map((c) => [`${c.layer}|${c.operator}`, c]));
console.log("layer".padEnd(10) + OPS.map((o) => o.padStart(5)).join(""));
for (const L of LAYERS) console.log(L.padEnd(10) + OPS.map((o) => { const c = at.get(`${L}|${o}`); return (!c || c.gap === "no_observable_for_this_cell" ? "-" : String(c.witnesses || ".")).padStart(5); }).join(""));
console.log("cells with a witness:", r.cube.cells.filter((c) => c.witnesses).length, "of", ROWS.length, "| '.' not seen in this text, '-' no observable for the cell");
const words = r.sentences[0].word, mine = new Map(); for (const w of r.cube.witnesses) if (w.sentence === 0 && w.token) (mine.get(w.token) ?? mine.set(w.token, []).get(w.token)).push(`${w.operator}@${w.layer}`);
console.log(words.map((w) => `${w.form}: ${(mine.get(w.id) ?? []).join(" ") || "(none)"}`).join("\n"));
