// sys-conllu.mjs — held joins written as a system file in the gold's shape (clusters are the connected joins), and scored by the unofficial stand-in.
// A subject carried by its verb goes on the gold's empty node of that verb, or on a new one where the gold has none, so a wrong claim counts against us.
import fs from "node:fs"; import path from "node:path"; import { execFileSync } from "node:child_process"; import { fileURLToPath } from "node:url";
const strip = (misc) => misc.split("|").filter((x) => x !== "_" && !x.startsWith("Entity="));
export function sysLines(d, docIndex, L, joins) {
  const place = new Map(), row = new Map(L.sentences.flatMap((s) => s.rows.map((r) => [`${s.order}.${r.id}`, r])));
  for (const m of L.mentions) {
    const g = d.sents[m.order], r = row.get(`${m.order}.${m.row}`); let c = 0; if (!r) continue;
    const tok = g.toks.map((t) => { const a = g.text.indexOf(t.form, c); if (a >= 0) c = a + t.form.length; return { id: t.id, a, b: a + t.form.length }; }).find((t) => r.end != null ? t.a >= 0 && t.a < r.end && t.b > r.start : t.id === String(r.id)); // rows of a gold tree carry no offsets: by id
    if (!tok) continue;
    if (m.kind === "written") { place.set(m.entry, { order: m.order, id: tok.id }); continue; }
    const empty = g.lines.map((l) => l.split("\t")).filter((f) => /^\d+\.\d+$/.test(f[0]) && f[8]?.split(":")[0] === tok.id); // regex-ok: a CoNLL-U empty node
    const pick = empty.find((f) => f[8].includes(":nsubj")) ?? empty[0];
    place.set(m.entry, { order: m.order, id: pick ? pick[0] : `${tok.id}.9`, verb: tok.id });
  }
  const up = new Map(), find = (y) => { while (up.has(y)) y = up.get(y); return y; };
  for (const [from, to] of joins) { if (!to) continue; const a = find(from), b = find(to); if (a !== b) up.set(a, b); }
  const ids = new Map(), eid = (k) => ids.get(k) ?? ids.set(k, `e${docIndex}x${ids.size + 1}`).get(k);
  const marks = d.sents.map(() => new Map()); for (const [entry, p] of place) marks[p.order].set(p.id, { ent: eid(find(entry)), verb: p.verb });
  const out = [...d.head];
  d.sents.forEach((g, order) => {
    const m = marks[order], present = new Set(g.lines.map((l) => l.split("\t")[0]));
    for (const l of g.lines) {
      if (l.startsWith("#")) { out.push(l); continue; }
      const f = l.split("\t"), here = m.get(f[0]), misc = strip(f[9] ?? "_"); if (here) misc.push(`Entity=(${here.ent}--1)`); f[9] = misc.join("|") || "_"; out.push(f.join("\t"));
      for (const [id, x] of m) if (!present.has(id) && x.verb === f[0]) out.push([id, "_", "_", "PRON", "_", "_", "_", "_", `${x.verb}:nsubj`, `Entity=(${x.ent}--1)`].join("\t"));
    }
    out.push("");
  });
  return out;
}
export function conll(gold, lines, out, python) {
  fs.writeFileSync(out, lines.join("\n") + "\n");
  const t = execFileSync(python, ["-I", path.join(path.dirname(fileURLToPath(import.meta.url)), "corefud-standin-score.py"), gold, out], { encoding: "utf8", maxBuffer: 1 << 26 });
  return +t.split("\n").find((l) => l.startsWith("CoNLL")).split(" ").filter(Boolean)[2];
}
