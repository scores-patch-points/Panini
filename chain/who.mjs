// who.mjs — WHO IS WHO, AS THE CHAIN HOLDS IT, for a caller that is not the chain. Reads one text through the story chain into a fresh log, then says each
// join Penelope holds as two places in the text: the sentence and the word (and which time that word stands in it). Nothing here decides anything.
//   node chain/who.mjs <textfile> <rundir>      prints JSON: { joins: [{ from: { sentence, word, nth }, to: { ... } }] }      env: as story.mjs
import { execFileSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
const [textfile, run] = process.argv.slice(2);
if (!textfile || !run) { console.error("usage: node chain/who.mjs <textfile> <rundir>"); process.exit(2); }
const STORY = join(dirname(fileURLToPath(import.meta.url)), "story.mjs");
execFileSync(process.execPath, [STORY, run, "run", "user", textfile], { stdio: ["ignore", "ignore", "inherit"], env: process.env });
const load = (k, f) => import(pathToFileURL(join(process.env[k], f)).href);
const P = await load("PHAROS_REPO", "lib/pharos.mjs"), { layerOf } = await load("JANUS_HOME", "native/organs/mention-links.mjs");
const h = P.open("reading", { dir: join(run, "log"), writer: "panini" }), all = P.entries(h), joins = [];
for (const o of all.filter((e) => e.kind === "observation")) {
  const layer = layerOf(P, h, o.body.doc), at = new Map(layer.mentions.map((m) => [m.entry, m]));
  const place = (id) => { const m = at.get(id); if (!m || m.kind !== "written") return null; const rows = layer.sentences.find((s) => s.order === m.order).rows, row = rows.find((r) => String(r.id) === String(m.row));
    return row ? { sentence: o.body.records[m.order].surface.text, word: row.form, nth: rows.filter((r) => r.form === row.form && +r.id < +row.id).length } : null; };
  const newest = new Map(all.filter((e) => e.kind === "penelope.join" && e.body.doc === o.body.doc).map((e) => [e.addr, e]));
  for (const e of newest.values()) if (e.body.standing === "held" && e.body.to) { const from = place(e.body.from), to = place(e.body.to); if (from && to) joins.push({ from, to }); }
}
console.log(JSON.stringify({ joins }));
