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
const P = await import(pathToFileURL(join(process.env.PHAROS_REPO, "lib/pharos.mjs")).href), h = P.open("reading", { dir: join(run, "log"), writer: "panini" }), all = P.entries(h), gone = P.takenBack(all), lost = new Set(all.filter((e) => e.kind === "khora.sentence" && gone.has(e.id)).map((e) => e.id)), newest = new Map(), joins = [];
// khora's sentences and mentions, off the log: the newest that stands at each address; a mention seen in a sentence that was taken back is gone with it
for (const e of all) if (["khora.sentence", "khora.mention"].includes(e.kind) && !gone.has(e.id) && !(e.kind === "khora.mention" && e.of.some((id) => lost.has(id))) && !(newest.get(e.addr)?.at > e.at)) newest.set(e.addr, e);
const at = new Map([...newest.values()].filter((e) => e.kind === "khora.mention" && e.body.standing === "possible" && e.body.kind === "written").map((e) => [e.id, e.addr]));
for (const o of all.filter((e) => e.kind === "observation")) {
  const of = `sha256:${o.body.doc}#s`;
  const place = (id) => { const addr = at.get(id); if (!addr?.startsWith(of)) return null; const [order, mark] = addr.slice(of.length).split("t"), word = mark.split(":")[0], on = newest.get(of + order); if (!on) return null; const rows = JSON.parse(P.getBlob(h, on.body.rows).toString("utf8")), row = rows.find((r) => String(r.id) === word);
    return row ? { sentence: o.body.records[+order].surface.text, word: row.form, nth: rows.filter((r) => r.form === row.form && +r.id < +row.id).length } : null; };
  const last = new Map(all.filter((e) => e.kind === "penelope.join" && e.body.doc === o.body.doc).map((e) => [e.addr, e]));
  for (const e of last.values()) if (e.body.standing === "held" && e.body.to) { const from = place(e.body.from), to = place(e.body.to); if (from && to) joins.push({ from, to }); }
}
console.log(JSON.stringify({ joins }));
