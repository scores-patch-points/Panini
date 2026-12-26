// admit-eval.mjs <corefud-data-dir> <split> <lang> [--base <sys.conllu>] — does khora's admission find the mentions a CorefUD gold marks? Head match.
// Gold heads: a token id, or "E<verb>" for an unwritten (empty-node) mention hung on that verb. It loads no other part: what
// khôra admitted is read OFF THE LOG, after scripts/gold-read.mjs has left the reader's read of each gold document there and khôra's own step has perceived it (that file names the commands in order).
// The score is deposited, resting on her runs, as panini.eval (kind panini.measure, EVA·Figure). Counts only: no gold text goes into the score entry.
// env: PHAROS_REPO, KHORA_READING_LOG.
import fs from "node:fs"; import path from "node:path"; import { createHash } from "node:crypto"; import { pathToFileURL } from "node:url"; import { goldFile, goldLayers } from "./gold-layer.mjs";
const argv = process.argv.slice(2), at = argv.indexOf("--base"), baseFile = at >= 0 ? argv[at + 1] : null, [DIR, split] = argv;
const need = (n) => { const v = process.env[n]; if (!v) throw new Error(`set ${n}`); return v; };
const P = await import(pathToFileURL(path.join(need("PHAROS_REPO"), "lib/pharos.mjs")).href), dir = need("KHORA_READING_LOG"), file = goldFile(DIR, split);
function readConllu(path) { // → sentences [{ key, text, toks:[{id,form}], nodes:[{id, empty, depsHead}], mentions:[{ent, head}] }]
  const out = []; let s = null;
  for (const ln of fs.readFileSync(path, "utf8").split("\n")) {
    const fresh = () => { s = { key: "", text: "", toks: [], nodes: [], open: [], mentions: [] }; out.push(s); };
    if (ln.startsWith("# sent_id")) { if (!s || s.nodes.length || s.key) fresh(); s.key = ln.split("=")[1].trim(); continue; }
    if (ln.startsWith("# text =")) { if (!s || s.nodes.length || s.text) fresh(); s.text = ln.slice(8).trim(); continue; }
    if (!s || !/^\d/.test(ln)) continue; const f = ln.split("\t"); if (f[0].includes("-")) continue;
    const empty = f[0].includes("."); const node = { id: f[0], empty, depsHead: empty ? f[8].split(":")[0] : null }; s.nodes.push(node);
    if (!empty) s.toks.push({ id: f[0], form: f[1] });
    const m = /Entity=([^|]+)/.exec(f[9] ?? ""); if (!m) continue;
    for (const part of m[1].match(/\([^()]*\)?|[^()]+\)/g) ?? []) {
      if (part.startsWith("(")) { const body = part.replace(/[()]/g, ""); const [ent, , head] = body.split("-"); const o = { ent, head: +head || 1, start: s.nodes.length - 1 }; if (part.endsWith(")")) close(s, o); else s.open.push(o); }
      else { const ent = part.replace(")", ""); const i = s.open.map((o) => o.ent).lastIndexOf(ent); if (i >= 0) close(s, s.open.splice(i, 1)[0]); }
    }
  }
  return out;
  function close(s, o) { const span = s.nodes.slice(o.start); const h = span[o.head - 1] ?? span[0]; s.mentions.push({ ent: o.ent, head: h.empty ? "E" + h.depsHead : h.id }); }
}
const gold = readConllu(file).filter((s) => s.toks.length), source = path.basename(file), layers = goldLayers({ P, dir, corpus: DIR, split });
if (layers.perceived < layers.wanted) throw new Error(`khôra has perceived ${layers.perceived} of the ${layers.wanted} documents of ${source} on this log: run scripts/gold-read.mjs, then her step`);
const mentions = [], rowsAt = new Map(); // a sentence is numbered by its place in the whole file
for (const { L, first } of layers.docs) { for (const x of L.sentences) rowsAt.set(first + x.order, x.rows); for (const m of L.mentions) mentions.push({ order: first + m.order, id: +m.row, kind: m.kind }); }
// align reader rows to gold tokens by character offset
const goldOff = gold.map((s) => { let at = 0; return s.toks.map((t) => { const a = s.text.indexOf(t.form, at); at = a >= 0 ? a + t.form.length : at; return { id: t.id, a, b: a + t.form.length }; }); });
const toGold = (order, rowId) => { const r = rowsAt.get(order)?.find((x) => x.id === rowId); if (!r) return null; const g = goldOff[order].find((t) => t.a < r.end && t.b > r.start && t.a >= 0); return g ? g.id : null; };
const sys = gold.map(() => ({ w: new Set(), u: new Set() })); let unaligned = 0;
for (const m of mentions) { const g = toGold(m.order, m.id); if (!g) { unaligned++; continue; } sys[m.order][m.kind === "written" ? "w" : "u"].add(m.kind === "written" ? g : "E" + g); }
const entCount = new Map(); for (const s of gold) for (const m of s.mentions) entCount.set(m.ent, (entCount.get(m.ent) ?? 0) + 1);
function score(sysOf) {
  const c = { chain: [0, 0], written: [0, 0], unwritten: [0, 0], right: [0, 0] };
  gold.forEach((s, i) => { const S = sysOf(i); const heads = new Set(s.mentions.map((m) => m.head)); c.right[1] += S.size; for (const h of S) if (heads.has(h)) c.right[0]++;
    for (const m of s.mentions) { const hit = S.has(m.head) ? 1 : 0, k = m.head.startsWith("E") ? "unwritten" : "written"; c[k][0] += hit; c[k][1]++; if (entCount.get(m.ent) >= 2) { c.chain[0] += hit; c.chain[1]++; } } });
  return c;
}
const arms = { "khora.admission": score((i) => new Set([...sys[i].w, ...sys[i].u])), "khora.admission.written_only": score((i) => sys[i].w) };
if (baseFile) { const bm = new Map(readConllu(baseFile).map((s) => [s.key, new Set(s.mentions.map((m) => m.head))])); arms["read-door.baseline"] = score((i) => bm.get(gold[i].key) ?? new Set()); }
const h = P.open("reading", { dir, writer: "panini.eval" });
if (!P.hasKind(h, "panini.measure")) P.weave(h, { cell: "DEF·Figure", kind: "kind", addr: "kind:panini.measure", body: { name: "panini.measure", cell: "EVA·Figure" } });
const goldHash = createHash("sha256").update(fs.readFileSync(file)).digest("hex").slice(0, 16);
for (const [arm, counts] of Object.entries(arms)) {
  P.weave(h, { cell: "EVA·Figure", kind: "panini.measure", addr: `measure:mention-head:${source}:${arm}`, body: { at: new Date().toISOString(), layer: "mentions", arm, split, exploratory: true, sentences: gold.length, counts, unaligned, gold: goldHash, ...(arm === "read-door.baseline" ? { sentenceBreaks: "the door's own" } : { sentenceBreaks: "the gold edition's" }) }, ...(arm.startsWith("khora") ? { of: layers.docs.map((d) => d.run) } : {}) });
  const pct = ([a, b]) => `${b ? (100 * a / b).toFixed(1) : "-"}% (${a}/${b})`;
  console.log(`${arm.padEnd(30)} chain ${pct(counts.chain)} written ${pct(counts.written)} unwritten ${pct(counts.unwritten)} right ${pct(counts.right)}`);
}
console.log(`${source}: sentences ${gold.length}; documents ${layers.perceived}; mentions khôra admitted ${mentions.length}`);
process.exit(0);
