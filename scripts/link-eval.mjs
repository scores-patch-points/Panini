// link-eval.mjs <corefud-data-dir> <split> <lang> [--base <sys.conllu>] [--written-only] — khora admits, janus links, both on the log; the links are then
// scored per arm against a CorefUD gold (MUC, B-cubed, CEAF-e, CoNLL F1; head match; corefud-standin-score.py, UNOFFICIAL). The system reads each gold
// sentence's text with the language codec's own parse; gold trees are never read. Arms: janus (the links as deposited), same-lemma only, no presence links, no agreement,
// shuffled (the same anaphor links with their targets permuted inside the document: the control), ceiling (khora's mentions clustered by the gold: the
// best any linker could do with these mentions), and the read door's own system file when given.
// env: READER_HOME, KHORA_HOME, JANUS_HOME, PHAROS_REPO, KHORA_READING_LOG, SCORE_PYTHON (a python with numpy and scipy), ENG_PRIORS, OUT_DIR.
import fs from "node:fs"; import path from "node:path"; import { homedir, tmpdir } from "node:os"; import { createHash } from "node:crypto"; import { execFileSync } from "node:child_process"; import { fileURLToPath, pathToFileURL } from "node:url";
import { rowsFrom } from "./rows-from.mjs";
import { admitterWith } from "../chain/admit-read.mjs";
const argv = process.argv.slice(2), at = argv.indexOf("--base"), baseFile = at >= 0 ? argv[at + 1] : null, writtenOnly = argv.includes("--written-only"), [DIR, split, lang] = argv;
const HERE = path.dirname(fileURLToPath(import.meta.url));
const need = (n) => { const v = process.env[n]; if (!v) throw new Error(`set ${n}`); return v; };
const load = (home, f) => import(pathToFileURL(path.join(need(home), f)).href);
const { loadGrammar } = await import("../reader/adapters/text/grammar-ud.js");
const { resolvePronounsByPresence } = await import("../reader/adapters/text/pronouns.js");
const { PRONOUN_PRESENCE_DEFAULT: D } = await import("../reader/adapters/text/pronoun-presence-chosen.js");
const { admitterFor } = await load("KHORA_HOME", "spine/admit.mjs");
const { openReadingLog, depositAdmission } = await load("KHORA_HOME", "spine/record.mjs");
const { layerOf, linksOf, depositLinks } = await load("JANUS_HOME", "native/organs/mention-links.mjs");
const dials = { window: D.window, boost: D.boost, feed: D.feed, floor: D.floor, margin: D.margin };
const file = path.join(DIR, fs.readdirSync(DIR).find((f) => f.endsWith(`-${split}.conllu`))), source = path.basename(file) + (writtenOnly ? ":written-only" : "");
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
const G = await loadGrammar(lang, lang === "eng" ? { priors: process.env.ENG_PRIORS ?? path.join(homedir(), ".fold/ud-codecs/eng-gum") } : {}); if (!G) throw new Error("no codec for " + lang);
const handed = rowsFrom(), parser = handed ? handed.name : `${path.basename(G.parser.file)}:${createHash("sha256").update(fs.readFileSync(G.parser.file)).digest("hex").slice(0, 16)}`;
const log = await openReadingLog(), { P } = log, K = admitterWith(await admitterFor(lang), lang);
let seed = 7; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const stripEntity = (misc) => misc.split("|").filter((x) => x !== "_" && !x.startsWith("Entity="));
const ARMS = ["janus", "same-lemma-only", "no-presence", "no-agreement", "shuffled", "ceiling"];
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
const outLines = Object.fromEntries(ARMS.map((a) => [a, []])), totals = { links: {}, unbound: {}, added: 0, withdrawn: 0, unchanged: 0, mentions: 0 }, runs = [];
for (const d of docs) {
  const sents = d.sents.map((x, order) => ({ order, text: x.text, rows: handed ? handed.parse(x.text) : G.rowsOf(x.text) }));
  const admitted = K.admit(sents), mentions = writtenOnly ? admitted.mentions.filter((m) => m.kind === "written") : admitted.mentions;
  const dep = depositAdmission(log, { sentences: sents, parser, mentions, gaps: admitted.gaps, source, habit: K.habit });
  const layer = layerOf(P, log.h, dep.doc), full = linksOf(layer, { resolve: resolvePronounsByPresence, dials });
  const wrote = depositLinks({ P, dir: log.h.dir, doc: dep.doc }, { ...full, rung: "resolvePronounsByPresence", dials }); runs.push(wrote.run);
  for (const k of ["added", "withdrawn", "unchanged"]) totals[k] += wrote[k];
  for (const l of full.links) totals.links[l.type] = (totals.links[l.type] ?? 0) + 1; for (const [k, v] of Object.entries(full.unbound)) totals.unbound[k] = (totals.unbound[k] ?? 0) + v; totals.mentions += layer.mentions.length;
  const bare = linksOf(layer, { resolve: resolvePronounsByPresence, dials, agreement: false });
  const targets = full.links.filter((l) => l.type === "presence").map((l) => l.to); for (let i = targets.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [targets[i], targets[j]] = [targets[j], targets[i]]; }
  let n = 0; const shuffled = full.links.map((l) => (l.type === "presence" ? { ...l, to: targets[n++] } : l));
  // each mention's line in the gold: the token under the row, or the empty node on its verb (a new line when the gold has none, so a wrong claim counts against us)
  const place = new Map();
  for (const m of layer.mentions) {
    const g = d.sents[m.order], rows = sents[m.order].rows, r = rows.find((x) => String(x.id) === m.row); let c = 0;
    const tok = g.toks.map((t) => { const a = g.text.indexOf(t.form, c); if (a >= 0) c = a + t.form.length; return { id: t.id, a, b: a + t.form.length }; }).find((t) => t.a >= 0 && t.a < r.end && t.b > r.start);
    if (!tok) continue;
    if (m.kind === "written") { place.set(m.entry, { order: m.order, id: tok.id }); continue; }
    const empty = g.lines.map((l) => l.split("\t")).filter((f) => /^\d+\.\d+$/.test(f[0]) && f[8]?.split(":")[0] === tok.id); // regex-ok: a CoNLL-U empty node
    const pick = empty.find((f) => f[8].includes(":nsubj")) ?? empty[0];
    place.set(m.entry, { order: m.order, id: pick ? pick[0] : `${tok.id}.9`, verb: tok.id });
  }
  const gh = goldHeads(d), goldEntity = (p) => gh.get(`${p.order}.${p.id}`) ?? null;
  const cluster = (links) => { const up = new Map(); const find = (x) => { while (up.has(x) && up.get(x) !== x) x = up.get(x); return x; }; for (const l of links) { const a = find(l.from), b = find(l.to); if (a !== b) up.set(a, b); } return (e) => find(e); };
  const arms = { janus: cluster(full.links), "same-lemma-only": cluster(full.links.filter((l) => l.type === "same-lemma")), "no-presence": cluster(full.links.filter((l) => l.type !== "presence")), "no-agreement": cluster(bare.links), shuffled: cluster(shuffled), ceiling: (e) => { const p = place.get(e); return (p && goldEntity(p)) || e; } };
  for (const [arm, of] of Object.entries(arms)) {
    const ids = new Map(), eid = (k) => ids.get(k) ?? (ids.set(k, `e${docs.indexOf(d)}x${ids.size + 1}`), ids.get(k));
    const marks = d.sents.map(() => new Map()); for (const [entry, p] of place) { const m = marks[p.order]; m.set(p.id, { ent: eid(of(entry)), verb: p.verb }); }
    const out = outLines[arm]; out.push(...d.head);
    d.sents.forEach((g, order) => {
      const m = marks[order], present = new Set(g.lines.map((l) => l.split("\t")[0]));
      for (const l of g.lines) {
        if (l.startsWith("#")) { out.push(l); continue; }
        const f = l.split("\t"), here = m.get(f[0]), misc = stripEntity(f[9] ?? "_"); if (here) misc.push(`Entity=(${here.ent}--1)`); f[9] = misc.join("|") || "_"; out.push(f.join("\t"));
        for (const [id, x] of m) if (!present.has(id) && x.verb === f[0]) out.push([id, "_", "_", "PRON", "_", "_", "_", "_", `${x.verb}:nsubj`, `Entity=(${x.ent}--1)`].join("\t"));
      }
      out.push("");
    });
  }
}
const OUT = process.env.OUT_DIR ?? path.join(tmpdir(), "link-eval"); fs.mkdirSync(OUT, { recursive: true });
const score = (sys) => { const t = execFileSync(need("SCORE_PYTHON"), ["-I", path.join(HERE, "corefud-standin-score.py"), file, sys], { encoding: "utf8", maxBuffer: 1 << 26 }); const o = {}; for (const ln of t.split("\n")) { const w = ln.split(" ").filter(Boolean); if (w[0] === "CoNLL") o.conll = +w[2]; else if (w.length >= 7) o[w[0]] = { r: +w[2], p: +w[4], f1: +w[6] }; } return o; };
const results = {}; for (const arm of ARMS) { const f = path.join(OUT, `${source}.${arm}.conllu`.replaceAll(":", "-")); fs.writeFileSync(f, outLines[arm].join("\n") + "\n"); results[arm] = score(f); }
if (baseFile) results["read-door.baseline"] = score(baseFile);
const h = P.open("reading", { dir: log.h.dir, writer: "panini.eval" });
if (!P.hasKind(h, "panini.measure")) P.weave(h, { cell: "DEF·Figure", kind: "kind", addr: "kind:panini.measure", body: { name: "panini.measure", cell: "EVA·Figure" } });
const goldHash = createHash("sha256").update(fs.readFileSync(file)).digest("hex").slice(0, 16);
for (const [arm, m] of Object.entries(results)) {
  P.weave(h, { cell: "EVA·Figure", kind: "panini.measure", addr: `measure:link:${source}:${arm}`, body: { at: new Date().toISOString(), layer: "links", arm, split, exploratory: true, scorer: "corefud-standin-score.py (unofficial)", gold: goldHash, scores: m }, ...(arm === "janus" ? { of: runs } : {}) });
  console.log(`${arm.padEnd(20)} CoNLL ${m.conll.toFixed(2)}   MUC r ${m.muc.r} p ${m.muc.p}`);
}
console.log(`${source}: docs ${docs.length}, mentions ${totals.mentions}, links ${JSON.stringify(totals.links)}, unbound ${JSON.stringify(totals.unbound)}; log: added ${totals.added}, withdrawn ${totals.withdrawn}, unchanged ${totals.unchanged}`);
process.exit(0);
