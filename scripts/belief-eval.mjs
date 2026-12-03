// belief-eval.mjs <corefud-data-dir> <split> — Penelope weighs janus's proposed joins, read OFF THE LOG (khora's layer and janus's links, as
// deposited by link-eval.mjs), deposits her beliefs there, and each state is checked PAIR BY PAIR against a CorefUD gold (sameness never chains).
// Right = both mentions' heads carry one gold entity. A mention the gold does not mark counts as wrong (a lower bound); the share among pairs with
// both marked is given beside it. Controls: shuffled (janus's targets permuted inside the document) and no-guard (both dark-room guards removed).
// env: PENELOPE_HOME, JANUS_HOME, PHAROS_REPO, KHORA_READING_LOG.
import fs from "node:fs"; import path from "node:path"; import { createHash } from "node:crypto"; import { pathToFileURL } from "node:url";
const [DIR, split] = process.argv.slice(2);
const need = (n) => { const v = process.env[n]; if (!v) throw new Error(`set ${n}`); return v; };
const load = (home, f) => import(pathToFileURL(path.join(need(home), f)).href);
const { weighLinks, depositBeliefs, mentionsOf } = await load("PENELOPE_HOME", "organs/identity-beliefs.mjs");
const P = await load("PHAROS_REPO", "lib/pharos.mjs");
const dir = need("KHORA_READING_LOG"), file = path.join(DIR, fs.readdirSync(DIR).find((f) => f.endsWith(`-${split}.conllu`))), source = path.basename(file);
// the gold file as documents of sentences, keeping every line
const docs = []; let doc = null, s = null;
for (const ln of fs.readFileSync(file, "utf8").split("\n")) {
  if (ln.startsWith("# newdoc")) { doc = { head: [ln], sents: [] }; docs.push(doc); s = null; continue; }
  if (!doc) continue;
  if (ln === "") { s = null; continue; }
  if (!s) { s = { lines: [], text: "", toks: [] }; doc.sents.push(s); }
  s.lines.push(ln);
  if (ln.startsWith("# text =")) s.text = ln.slice(8).trim();
  else if (/^\d+\t/.test(ln)) { const f = ln.split("\t"); s.toks.push({ id: f[0], form: f[1] }); } // regex-ok: a CoNLL-U token line
}
for (const d of docs) d.sents = d.sents.filter((x) => x.toks.length);
// the gold's mention HEADS per sentence (a span starts at one token and may be headed at another): "<sentence>.<id>" → entity
function goldHeads(d) {
  const out = new Map();
  d.sents.forEach((g, order) => {
    const ids = [], open = [];
    for (const l of g.lines) {
      if (l.startsWith("#")) continue; const f = l.split("\t"); if (f[0].includes("-")) continue; ids.push(f[0]);
      const m = (f[9] ?? "").split("|").find((x) => x.startsWith("Entity=")); if (!m) continue;
      for (const part of m.slice(7).match(/\([^()]*\)?|[^()]+\)/g) ?? []) { // regex-ok: a CorefUD entity annotation
        if (part.startsWith("(")) { const [ent, , head] = part.split("(").join("").split(")").join("").split("-"); const o = { ent, head: +head || 1, from: ids.length - 1 }; if (part.endsWith(")")) out.set(`${order}.${f[0]}`, ent); else open.push(o); }
        else { const ent = part.slice(0, -1), i = open.map((o) => o.ent).lastIndexOf(ent); if (i >= 0) { const o = open.splice(i, 1)[0], id = ids[o.from + o.head - 1]; if (id) out.set(`${order}.${id}`, ent); } }
      }
    }
  });
  return out;
}
const h = P.open("reading", { dir, writer: "penelope" });
const wanted = new Map(docs.map((d) => [createHash("sha256").update(d.sents.map((s) => s.text).join("\n")).digest("hex").slice(0, 32), d]));
const newest = new Map(), have = new Map();
const keep = (m, e) => { if (!(m.get(e.addr)?.at > e.at)) m.set(e.addr, e); };
for (const e of P.entries(h)) { if (e.kind === "khora.sentence" || e.kind === "khora.mention" || e.kind === "janus.mention_link") keep(newest, e); else if (e.kind === "belief_state" && e.by === "penelope") keep(have, e); }
const byDoc = new Map([...wanted.keys()].map((k) => [k, { sentences: [], mentions: [], links: [], linkEntry: new Map() }]));
for (const e of newest.values()) {
  if (e.kind === "janus.mention_link") { const L = byDoc.get(e.body.doc); if (L && e.body.standing === "proposed") { L.links.push(e.body); L.linkEntry.set(`same:${e.body.from}~${e.body.to}`, e.id); } continue; }
  const m = /^sha256:([0-9a-f]+)#s(\d+)(?:t(.+):(written|unwritten))?$/.exec(e.addr), L = m && byDoc.get(m[1]); if (!L) continue; // regex-ok: a log address
  if (e.kind === "khora.sentence") L.sentences.push({ order: +m[2], rows: JSON.parse(P.getBlob(h, e.body.rows).toString("utf8")) });
  else if (e.body.standing === "possible") L.mentions.push({ entry: e.id, order: +m[2], row: m[3], ...e.body });
}
let seed = 7; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const tally = {}, add = (k, ok, both) => { const t = (tally[k] ??= { n: 0, right: 0, both: 0 }); t.n++; if (ok) t.right++; if (both) t.both++; };
const wrote = { proposed: 0, tested: 0, landed: 0, unchanged: 0 }; let missing = 0;
for (const [doc, d] of wanted) {
  const L = byDoc.get(doc); if (!L.links.length) { missing++; continue; }
  L.sentences.sort((a, b) => a.order - b.order); L.links.sort((a, b) => (a.from + a.to < b.from + b.to ? -1 : 1));
  const rows = new Map(L.sentences.map((s) => [s.order, s.rows])), gold = goldHeads(d), ent = new Map();
  for (const m of L.mentions) {
    const g = d.sents[m.order], r = rows.get(m.order)?.find((x) => String(x.id) === m.row); if (!r) continue; let c = 0;
    const tok = g.toks.map((t) => { const a = g.text.indexOf(t.form, c); if (a >= 0) c = a + t.form.length; return { id: t.id, a, b: a + t.form.length }; }).find((t) => t.a >= 0 && t.a < r.end && t.b > r.start); if (!tok) continue;
    let id = tok.id; if (m.kind === "unwritten") { const empty = g.lines.map((l) => l.split("\t")).filter((f) => /^\d+\.\d+$/.test(f[0]) && f[8]?.split(":")[0] === tok.id); id = (empty.find((f) => f[8].includes(":nsubj")) ?? empty[0])?.[0]; } // regex-ok: a CoNLL-U empty node
    if (id && gold.has(`${m.order}.${id}`)) ent.set(m.entry, gold.get(`${m.order}.${id}`));
  }
  const judge = (k, l) => { const a = ent.get(l.from), b = ent.get(l.to); add(k, !!a && a === b, !!a && !!b); };
  const first = weighLinks(L, L.links), mine = weighLinks(L, L.links, { accumulate: true });
  for (const [k, b] of first.beliefs) judge(`first.${b.state}`, b.link);
  for (const [k, b] of mine.beliefs) {
    const path_ = b.history.map((x) => x.to), was = first.beliefs.get(k).state;
    if (b.state === "held" && was !== "held") judge("piled.newly_held", b.link);
    if (b.state !== "held" && was === "held") judge("piled.held_at_first_only", b.link);
    if (path_.some((x, i) => x === "waiting" && path_[i - 1] === "held")) { judge("penelope.ever_reopened", b.link); judge(`reopened.ends_${b.state}`, b.link); }
  }
  // control: what each mention does is permuted inside the document, for the piling up only
  const ids = L.mentions.map((m) => m.entry), preds = new Map(mentionsOf(L).map((m) => [m.entry, m.predicate])), pool = ids.map((id) => preds.get(id));
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  const swap = new Map(ids.map((id, i) => [id, pool[i]]));
  for (const [k, b] of weighLinks(L, L.links, { accumulate: true, predicateOf: (m) => swap.get(m.entry) }).beliefs) { judge(`scrambled.${b.state}`, b.link); if (b.state === "held" && first.beliefs.get(k).state !== "held") judge("scrambled.newly_held", b.link); }
  for (const [, b] of mine.beliefs) { judge("janus.proposed", b.link); judge(`penelope.${b.state}`, b.link); judge(`type.${b.link.type}.${b.state}`, b.link); if (b.history.some((x) => x.to === "waiting" && x.from === "held")) void 0; }
  const targets = L.links.map((l) => l.to); for (let i = targets.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [targets[i], targets[j]] = [targets[j], targets[i]]; }
  const mixed = L.links.map((l, i) => ({ ...l, to: targets[i] })).filter((l) => l.from !== l.to);
  for (const [, b] of weighLinks(L, mixed, { accumulate: true }).beliefs) { judge("shuffled.proposed", b.link); judge(`shuffled.${b.state}`, b.link); }
  for (const [, b] of weighLinks(L, L.links, { selfSupport: true, accumulate: true }).beliefs) judge(`noguard.${b.state}`, b.link);
  const n = depositBeliefs({ P, dir, doc }, mine.beliefs, L.linkEntry, have); for (const k in wrote) wrote[k] += n[k];
}
const ev = P.open("reading", { dir, writer: "panini.eval" });
P.weave(ev, { cell: "EVA·Figure", kind: "panini.measure", addr: `measure:belief:${source}`, body: { at: new Date().toISOString(), layer: "beliefs", arm: "pairs.accumulated", split, exploratory: true, gold: createHash("sha256").update(fs.readFileSync(file)).digest("hex").slice(0, 16), counts: tally } });
const line = (k) => { const t = tally[k]; if (!t) return `${k.padEnd(34)} none`; return `${k.padEnd(34)} ${String(t.n).padStart(5)} pairs  right ${(100 * t.right / t.n).toFixed(1)}% (${t.right})  of both-marked ${t.both ? (100 * t.right / t.both).toFixed(1) : "-"}%`; };
for (const k of ["janus.proposed", "first.held", "penelope.held", "piled.newly_held", "piled.held_at_first_only", "scrambled.held", "scrambled.newly_held", "penelope.waiting", "penelope.refused", "penelope.ever_reopened", "reopened.ends_held", "reopened.ends_waiting", "shuffled.proposed", "shuffled.held", "noguard.held"]) console.log(line(k));
for (const k of Object.keys(tally).filter((x) => x.startsWith("type.") && x.endsWith(".held")).sort()) console.log(line(k), "| proposed", (() => { const p = k.split(".")[1]; let n = 0, r = 0; for (const [q, t] of Object.entries(tally)) if (q.startsWith(`type.${p}.`)) { n += t.n; r += t.right; } return `${(100 * r / n).toFixed(1)}% (${r}/${n})`; })());
console.log(`${source}: docs ${wanted.size} (without links ${missing}); log: ${JSON.stringify(wrote)}`);
process.exit(0);
