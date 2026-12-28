// gold-layer.mjs — a CorefUD gold file beside what the log holds of the same documents: khora's sentences and mentions, janus's proposed links, and
// which gold being each of khora's mentions is (matched by the mention's head word). Shared by the scorers; it writes nothing.
// ── tharp: who else touches what this file does (written by elinor/tharp.mjs; do not edit) ──
// reads  khora.sentence; written by: khora/spine/record.mjs
// ── /tharp ──
import fs from "node:fs"; import path from "node:path"; import { createHash } from "node:crypto";

/** goldFile(corpus, split) → the gold file of that split */
export const goldFile = (corpus, split) => path.join(corpus, fs.readdirSync(corpus).find((f) => f.endsWith(`-${split}.conllu`)));

/** goldDocs(file) → a CoNLL-U file as documents of sentences, every line kept */
export function goldDocs(file) {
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
return docs;
}
// the gold's mention HEADS per sentence (a span starts at one token and may be headed at another): "<sentence>.<id>" → entity
export function goldHeads(d) {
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
/** goldOfMentions(d, layer) → { gold, ent, tokenOf }: which gold token, and which gold being, each of khora's mentions is */
export function goldOfMentions(d, L) {
  const rows = new Map(L.sentences.map((s) => [s.order, s.rows])), gold = goldHeads(d), ent = new Map(), tokenOf = new Map();
  for (const m of L.mentions) {
    const g = d.sents[m.order], r = rows.get(m.order)?.find((x) => String(x.id) === String(m.row)); if (!r) continue; let c = 0;
    const tok = g.toks.map((t) => { const a = g.text.indexOf(t.form, c); if (a >= 0) c = a + t.form.length; return { id: t.id, a, b: a + t.form.length }; }).find((t) => r.end != null ? t.a >= 0 && t.a < r.end && t.b > r.start : t.id === String(r.id)); if (!tok) continue;
    let id = tok.id; if (m.kind === "unwritten") { const empty = g.lines.map((l) => l.split("\t")).filter((f) => /^\d+\.\d+$/.test(f[0]) && f[8]?.split(":")[0] === tok.id); id = (empty.find((f) => f[8].includes(":nsubj")) ?? empty[0])?.[0]; } // regex-ok: a CoNLL-U empty node
    if (id) tokenOf.set(m.entry, `${m.order}.${id}`);
    if (id && gold.has(`${m.order}.${id}`)) ent.set(m.entry, gold.get(`${m.order}.${id}`));
  }
  return { gold, ent, tokenOf };
}

export function goldLayers({ P, dir, corpus, split }) {
const file = goldFile(corpus, split), source = path.basename(file);
const docs = goldDocs(file), first = new Map(); let sentencesBefore = 0; for (const d of docs) { first.set(d, sentencesBefore); sentencesBefore += d.sents.length; } // where each document's sentences begin in the file
const h = P.open("reading", { dir, writer: "penelope" });
const wanted = new Map(docs.map((d) => [createHash("sha256").update(d.sents.map((s) => s.text).join("\n")).digest("hex").slice(0, 32), d]));
const newest = new Map(), have = new Map(), run = new Map();
const keep = (m, e) => { if (!(m.get(e.addr)?.at > e.at)) m.set(e.addr, e); };
for (const e of P.entries(h)) { if (e.kind === "khora.sentence" || e.kind === "khora.mention" || e.kind === "janus.mention_link") keep(newest, e); else if (e.kind === "belief_share") keep(have, e); else if (e.kind === "khora.admission_run") keep(run, e); }
const byDoc = new Map([...wanted.keys()].map((k) => [k, { sentences: [], mentions: [], links: [], linkEntry: new Map() }]));
for (const e of newest.values()) {
  if (e.kind === "janus.mention_link") { const L = byDoc.get(e.body.doc); if (L && e.body.standing === "proposed") { L.links.push(e.body); L.linkEntry.set(`same:${e.body.from}~${e.body.to}`, e.id); } continue; }
  const m = /^sha256:([0-9a-f]+)#s(\d+)(?:t(.+):(written|unwritten))?$/.exec(e.addr), L = m && byDoc.get(m[1]); if (!L) continue; // regex-ok: a log address
  if (e.kind === "khora.sentence") L.sentences.push({ order: +m[2], rows: JSON.parse(P.getBlob(h, e.body.rows).toString("utf8")) });
  else if (e.body.standing === "possible") L.mentions.push({ entry: e.id, order: +m[2], row: m[3], ...e.body });
}
const out = [];
for (const [doc, d] of wanted) {
  const L = byDoc.get(doc); if (!L.mentions.length) continue; const admission = run.get(`sha256:${doc}`);
  L.sentences.sort((a, b) => a.order - b.order);
  const { gold, ent, tokenOf } = goldOfMentions(d, L);
  L.mentions.sort((a, b) => a.order - b.order || +a.row - +b.row);
  out.push({ doc, L, ent, gold, tokenOf, gsents: d.sents, gdoc: d, first: first.get(d), run: admission?.id ?? null, seen: L.sentences.length });
}
return { docs: out, file, source, h, have, perceived: [...wanted.keys()].filter((k) => run.has(`sha256:${k}`)).length, wanted: wanted.size };
}
