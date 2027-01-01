// talk-joins.mjs — WHAT THE NEW WORDS OF A SAYING MAY POINT BACK TO, IN THE TALK SO FAR. One entry for each saying, holding only that saying's words: what came before is not read again as text and not written
// again, so the log grows with what was said, not with the talk's length (the whole talk set down anew is givenOfTalk, which no door asks for). The rows are the ones khôra already saved.
//   panini.talk_links (SIG·Ground)  { saying, source, table, dare, words: [{ at: { doc, order, row, kind }, says: { person, number, quoted }, nothing, undared, possible: [{ doc, order, row, kind, belief }] }] }   resting on the saying's observations
// `nothing` and `possible` carry the table's `dare` (it makes "nobody yet" e times less likely, a choice about which mistake costs more); `undared` is "nobody yet" with that taken back out, so whoever decides
// may do the daring themselves: the beliefs in `possible` then share what is left, in the same proportions.
// `says`: the person and number the word's own marks give of the one meant (null where they give none), and whether it stands inside a quotation of this saying (talk.js): "I" outside one is whoever is speaking,
// which the saying names and whoever joins the words may use. Places, marks and numbers only. A word is weighed by the same weights and table as every word that could point back (points-back.js).
import { readFileSync } from "node:fs"; import { createHash } from "node:crypto"; import { fileURLToPath } from "node:url";
import { allRowsOf, offersOf } from "./entity-read.mjs"; import { pointingWords, pointsTable } from "../reader/adapters/text/points-back.js"; import { talkOf } from "../reader/adapters/text/talk.js"; import { giverCode } from "../reader/reading.js";
export const KIND = "panini.talk_links", CELL = "SIG·Ground";

/** talkOfSaying(entries, s) → (observation) => is it of the same talk as the saying `s`. A saying that names a `talk` (one between others) is one talk with every saying that names it, whoever spoke; one that names none is the
 *  asker's own, as ever: every observation from them, but for what they said in a talk between others */
export function talkOfSaying(all, s) {
  const talk = s.body.talk ?? null, source = s.body.source ?? `asker:${s.body.who}`, said = new Map(all.filter((e) => e.kind === "instance.saying" && (e.body.talk ?? null) !== null).map((e) => [e.id, e.body.talk]));
  const read = new Map(all.filter((e) => e.kind === "panini.sentence_read" && said.has(e.body.saying)).map((e) => [e.id, said.get(e.body.saying)])), held = new Map(); for (const e of all) if (e.kind === "held_text") for (const id of e.of ?? []) if (read.has(id)) held.set(e.id, read.get(id));
  return (o) => (talk === null ? o.body.source === source && !held.has(o.body.held) : held.get(o.body.held) === talk);
}

export function joinsOfSaying({ P, dir, saying, language = null }) {
  const h = P.open("reading", { dir, writer: "panini" }), all = P.entries(h), gone = P.takenBack(all), live = all.filter((e) => !gone.has(e.id));
  if (live.some((e) => e.kind === KIND && e.body.saying === saying)) return { words: 0 };
  const s = live.find((e) => e.id === saying); if (!s) throw new Error("the saying named is not on the log");
  const source = s.body.source ?? `asker:${s.body.who}`, reads = new Set(live.filter((e) => e.kind === "panini.sentence_read" && e.body.saying === saying).map((e) => e.id));
  const held = new Set(live.filter((e) => e.kind === "held_text" && (e.of ?? []).some((id) => reads.has(id))).map((e) => e.id));
  // the talk in the order it was said, with where each sentence stands; this saying's sentences are the last
  const inTalk = talkOfSaying(live, s), before = [], mine = []; for (const o of live) if (o.kind === "observation" && o.by === "khora" && inTalk(o) && Array.isArray(o.body.records)) (held.has(o.body.held) ? mine : before).push(...o.body.records.map((r, order) => ({ r, o, doc: o.body.doc, order })));
  if (!mine.length) return { words: 0 };
  const talk = [...before, ...mine], code = language ?? s.body.language ?? live.findLast((e) => e.kind === "panini.language" && e.body.saying === saying)?.body.language ?? null;
  const at = (x) => ({ doc: talk[x.s].doc, order: talk[x.s].order, row: x.row, kind: x.kind ?? "written" });
  const rows = mine.map((x) => allRowsOf(x.r)), voice = talkOf(rows), says = new Map(pointingWords(rows).map((m) => [`${m.r.s} ${m.r.id} ${m.kind}`, { person: m.per ?? null, number: m.num ?? null, quoted: voice[m.r.s][m.r.k] !== 0 }]));
  const dare = pointsTable()?.dare ?? 0, undared = (n) => { const z = n * Math.exp(-dare); return z / (z + 1 - n); };
  const words = offersOf(talk.map((x) => x.r), { language: giverCode(code ?? "") ?? null, from: before.length }).map((w) => ({ at: at(w), says: says.get(`${w.s - before.length} ${w.row} ${w.kind}`), nothing: w.nothing, undared: undared(w.nothing), possible: w.possible.map((c) => ({ ...at(c), belief: c.belief })) }));
  if (!words.length) return { words: 0 };
  const table = createHash("sha256").update(readFileSync(fileURLToPath(new URL("../tables/points-back.json", import.meta.url)))).digest("hex");
  if (!P.hasKind(h, KIND)) P.weave(h, { cell: "DEF·Figure", kind: "kind", addr: `kind:${KIND}`, body: { name: KIND, cell: CELL } });
  P.weave(h, { cell: CELL, kind: KIND, addr: `talk_links:${saying}`, of: [...new Set(mine.map((x) => x.o.id))], body: { saying, source, table, dare, words } });
  return { words: words.length };
}
