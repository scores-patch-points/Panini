// who.mjs — WHO IS WHO, AS PENELOPE HOLDS IT ON A LOG, for a caller that is not the chain: each join she holds, as two places in the text: the sentence and the word (and which time that word stands in it).
// The log is one the hub's `text.mjs <logdir> read <source> <textfile>` has filled. It loads no other part, starts none, and nothing here decides anything.
//   node chain/who.mjs <logdir>      prints JSON: { joins: [{ from: { sentence, word, nth }, to: { ... } }] }      env: PHAROS_REPO
// ── tharp: who else touches what this file does (written by elinor/tharp.mjs; do not edit) ──
// reads  khora.sentence; written by: khora/spine/record.mjs
// ── /tharp ──
import { join } from "node:path"; import { pathToFileURL } from "node:url";
const [logdir, more] = process.argv.slice(2);
if (!logdir || more) { console.error("usage: node chain/who.mjs <logdir>"); process.exit(2); }
const P = await import(pathToFileURL(join(process.env.PHAROS_REPO, "lib/pharos.mjs")).href), h = P.open("reading", { dir: logdir, writer: "panini" }), all = P.entries(h), gone = P.takenBack(all), lost = new Set(all.filter((e) => e.kind === "khora.sentence" && gone.has(e.id)).map((e) => e.id)), newest = new Map(), joins = [];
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
