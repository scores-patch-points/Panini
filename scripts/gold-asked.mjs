#!/usr/bin/env node
// gold-asked.mjs: THE READER'S STEP FOR A STUDY OF WHO IS WHO AGAINST A MARKED CORPUS (owner, 2026-12-25: "repos should never call each other and all just write to an instances shared pharos").
// Penelope learns how much each clue bears on who is who, and is scored against CorefUD files (her eval/who/). What of that is the reader's (the corpus's own trees and marks, the kāraka labels, the habit of
// which words are mentions, the stand-in scorer) she asks for by an entry, and this step answers by one. One process, and it loads no other part. No live reading asks here.
//   <part>.to_score → panini.scored   (EVA·Figure)   on the log named "scored": every ask with no answer is answered, by an entry that rests on it
//     ask     { as, asks, n }            `asks`: a gzipped blob, a JSON list. A document of a corpus is named { corpus, split, n }: its folder, the file's split, its place in the file
//     answer  { ask, as, n, answers }    `answers`: a gzipped blob, a JSON list in the same order, each { v } or { gap };   or { ask, as, refused }: the whole ask could not be done
//   as "documents"  each { corpus, split }                 → { file, documents: [{ head, sents, trees, rows }], parsedBy }: the file's documents (gold-layer.mjs goldDocs), each sentence's rows by the corpus's own trees
//                                                            (`trees`), and by another parser where one is handed in (ROWS_CONLLU, ROWS_CODEC: rows-from.mjs; `rows`, null where none is)
//      "layers"     each { corpus, split }                 → { file, source, documents }: beside the gold, what this folder's reading log holds of the same documents (gold-layer.mjs goldLayers)
//      "marks"      each { document, layer }               → { gold, ent, tokenOf }: which gold being each mention of the layer is (goldOfMentions)
//      "labels"     each { stem, sentences: [rows, ...] }  → the same rows with the kāraka labels (karaka-total.mjs)
//      "pointed"    each { posed, candidates }             → what each anaphor of a document points at, by the presence rung and its dials (pronouns.js resolvePronounsByPresence): { bindings, unbound, rung, dials }; with `candidates`,
//                                                            also every being present at each (the rung's own choices then feed nothing). TYPED GAP rung_takes_no_anaphors: today's rung scans the text for its pronouns and takes none that are handed to it, and the answer says so. `posed`: the document as janus lays it out, places and marks of number and gender, no words
//      "learned"    a list of ONE, { documents: [{ document, sentences, own }] }  → the habit of which words are mentions, learned from them (admission.mjs). `own`: khôra's mentions by her own rule
//      "admitted"   each { habit, sentences, own, tag }    → the mentions that habit admits. `habit`: a blob, what "learned" answered
//      "wide"       each { sentences, own }                → khôra's mentions with those the hand rule adds;   "widened"  each { layer } → the layer's mentions with those it adds
//      "scored"     each { gold, system, all }             → CoNLL F1 (all: true, every measure: { conll, muc: { r, p, f1 }, ... }) by the unofficial stand-in scorer (corefud-standin-score.py). Both are lines of a CoNLL-U file; `gold` may be { corpus, split }
//      "classes"    each a noun's lemma                    → what kind of thing it names (the noun-class prior), null where the prior does not say
//      "records"    each { rows, text, language }          → the rows as a record in EOT (kernel/eot-rich.js), with nothing the rows do not say
//      "called"     each { upos, form, lemma }             → what text read before has called it: { cls, contested }, or null (PROFORMS: a table written by proform-table.mjs);   "calledFrom"  each anything → that table's provenance
//      "heads"      each a noun                            → what the dictionary's senses say it is (lexicon-heads.mjs);   "headsFrom"  each a noun → the dictionary's giver
//      "sentences"  each an English text                   → its sentences, each with its rows by our own codec (ENG_PRIORS)
// usage: node scripts/gold-asked.mjs <logdir> [--stay]     --stay: goes on answering until it is stopped, or until whoever started it with a pipe on its input is gone. Run again it adds nothing.
// env: PHAROS_LIB or PHAROS_REPO (the log library; no default), SCORE_PYTHON (a python with numpy and scipy) for "scored", and what each way above names.
import fs from "node:fs"; import path from "node:path"; import { tmpdir } from "node:os"; import { execFileSync } from "node:child_process"; import { gunzipSync, gzipSync } from "node:zlib"; import { fileURLToPath, pathToFileURL } from "node:url";
import { goldDocs, goldFile, goldLayers, goldOfMentions } from "./gold-layer.mjs"; import { admission, handRule } from "./admission.mjs"; import { rowsFrom } from "./rows-from.mjs";
export const ASKS = ".to_score", ANSWER = "panini.scored", CELL = "EVA·Figure", LOG = "scored";
const said = (e) => String(e?.message ?? e).slice(0, 200), need = (n) => { const v = process.env[n]; if (!v) throw new Error(`set ${n}`); return v; }, HERE = path.dirname(fileURLToPath(import.meta.url));
const once = new Map(), held = (k, make) => { if (!once.has(k)) once.set(k, make()); return once.get(k); };
const documentsOf = ({ corpus, split }) => held(`documents ${corpus} ${split}`, () => goldDocs(goldFile(corpus, split))), documentOf = (d) => { const x = documentsOf(d)[d.n]; if (!x) throw new Error("no such document in that file"); return x; };
const treesOf = (d) => d.sents.map((g, order) => ({ order, rows: g.lines.filter((l) => /^\d+\t/.test(l)).map((l) => { const f = l.split("\t"); return { id: +f[0], form: f[1], lemma: f[2], upos: f[3], feats: f[5], head: +f[6], deprel: f[7] }; }) })); // regex-ok: a CoNLL-U token line
/** openStep({ P, dir }) → { answerAll() → how many were answered } */
export function openStep({ P, dir }) {
  const h = P.open(LOG, { dir, writer: "panini", members: false }), done = new Set(), blob = (id) => JSON.parse(gunzipSync(P.getBlob(h, id)).toString("utf8")); if (!P.hasKind(h, ANSWER)) P.weave(h, { cell: "DEF·Figure", kind: "kind", addr: `kind:${ANSWER}`, body: { name: ANSWER, cell: CELL } });
  /** WAYS[as]() → what answers one of the list. What cannot be opened at all is thrown here, and the whole ask is refused */
  const WAYS = {
    async documents() { const handed = rowsFrom(); return (a) => ({ file: goldFile(a.corpus, a.split), parsedBy: handed?.name ?? null, documents: documentsOf(a).map((d) => ({ ...d, trees: treesOf(d), rows: handed ? d.sents.map((g, order) => ({ order, rows: handed.parse(g.text) })) : null })) }); },
    async layers() { return ({ corpus, split }) => { const all = documentsOf({ corpus, split }), key = (d) => d.sents.map((s) => s.text).join("\n"), at = new Map(all.map((d, n) => [key(d), n])), G = goldLayers({ P, dir, corpus, split });
      return { file: G.file, source: G.source, documents: G.docs.map(({ doc, L, ent, gold, tokenOf, gdoc }) => ({ doc, n: at.get(key(gdoc)), layer: { sentences: L.sentences, mentions: L.mentions }, links: L.links.map((l) => ({ ...l, entry: L.linkEntry.get(`same:${l.from}~${l.to}`) })), ent: [...ent], gold: [...gold], tokenOf: [...tokenOf] })) }; }; },
    async marks() { return ({ document, layer }) => { const { gold, ent, tokenOf } = goldOfMentions(documentOf(document), layer); return { gold: [...gold], ent: [...ent], tokenOf: [...tokenOf] }; }; },
    async labels() { const { karakaRows } = await import("../reader/adapters/text/karaka-total.mjs"); return ({ stem, sentences }) => sentences.map((rows) => karakaRows(rows, { stem })); },
    async pointed() { const { resolvePronounsByPresence } = await import("../reader/adapters/text/pronouns.js"), { PRONOUN_PRESENCE_DEFAULT: D } = await import("../reader/adapters/text/pronoun-presence-chosen.js"), dials = { window: D.window, boost: D.boost, feed: D.feed, floor: D.floor, margin: D.margin };
      return ({ posed, candidates }) => { const text = posed.placed.map((s) => ({ text: " ".repeat(s.length), offset: s.offset })), run = (more) => (posed.anaphors.length ? resolvePronounsByPresence(text, posed.fired, { ...dials, pronounClass: new Map(), anaphors: posed.anaphors, beingFeatures: new Map(posed.features), ...more }) : {}), out = run();
        if (posed.anaphors.length && !out.anaphorBindings) return { rung: "resolvePronounsByPresence", dials, gap: "rung_takes_no_anaphors", bindings: [], unbound: posed.anaphors.map(() => ({ reason: "rung_takes_no_anaphors" })) }; // said, never passed off as a rung that ran and bound none
        return { rung: "resolvePronounsByPresence", dials, bindings: (out.anaphorBindings ?? []).map(({ id, at, activation, margin }) => ({ id, at, activation, margin })), unbound: (out.anaphorUnbound ?? []).map(({ reason }) => ({ reason })),
          ...(candidates ? { candidates: posed.anaphors.length ? run({ feed: 0, allCandidates: true }).anaphorCandidates.map((x) => ({ id: x.id, cands: x.cands.map(({ at, activation, agrees }) => ({ at, activation, agrees })) })) : [] } : {}) }; }; },
    async learned() { return ({ documents }) => { const by = new Map(documents.map((x) => [x.sentences, x.own])); return admission((sentences) => ({ mentions: by.get(sentences) })).learn(documents.map((x) => ({ sentences: x.sentences, d: documentOf(x.document) }))).saved(); }; },
    async admitted() { return ({ habit, sentences, own, tag }) => { const saved = held(`habit ${habit}`, () => blob(habit)); return admission(() => ({ mentions: own })).load(saved).admit(sentences, tag); }; },
    async wide() { return ({ sentences, own }) => handRule(() => ({ mentions: [...own] })).wideBeings(sentences).mentions; },
    async widened() { return ({ layer }) => handRule(() => ({ mentions: [] })).widen(layer).mentions; },
    async scored() { const python = need("SCORE_PYTHON"); return ({ gold, system, all }) => { const at = fs.mkdtempSync(path.join(tmpdir(), "scored-")); try { let g; if (Array.isArray(gold)) fs.writeFileSync(g = path.join(at, "gold.conllu"), gold.join("\n") + "\n"); else g = goldFile(gold.corpus, gold.split);
      const s = path.join(at, "system.conllu"); fs.writeFileSync(s, system.join("\n") + "\n"); const said = execFileSync(python, ["-I", path.join(HERE, "corefud-standin-score.py"), g, s], { encoding: "utf8", maxBuffer: 1 << 26 }).split("\n").map((l) => l.split(" ").filter(Boolean)), conll = +said.find((w) => w[0] === "CoNLL")[2];
      return all ? { ...Object.fromEntries(said.filter((w) => w.length >= 7 && w[0] !== "CoNLL").map((w) => [w[0], { r: +w[2], p: +w[4], f1: +w[6] }])), conll } : conll; } finally { fs.rmSync(at, { recursive: true, force: true }); } }; },
    async classes() { const { priorJson } = await import("../reader/the-fold/prior-source.mjs"), { nounClassOfLemma } = await import("../reader/adapters/text/panini-roles.mjs"), nouns = priorJson("noun-class-en.json")?.classes; if (!nouns) throw new Error("the noun-class prior is not here (reader/priors-shipped/noun-class-en.json; build it with scripts/build-panini-priors.py)"); return (w) => nounClassOfLemma(w, nouns); },
    async records() { const { toEot } = await import("../reader/kernel/eot-rich.js"); return ({ rows, text, language }) => toEot({ tokens: rows.map((r) => ({ ...r, xpos: r.xpos ?? "_", feats: r.feats ?? "_", deps: "_", misc: "_" })), lines: [], comments: [], multi: [], empty: [], sentId: null, text }, { language }); },
    async called() { const { proformOf, proformKey } = await import("../reader/adapters/text/gender-from-corpus.js"), words = proforms().words; return (m) => { const t = words[proformKey(m)], d = t ? proformOf({ classes: t }) : null; return d ? { cls: d.cls, contested: !!d.contested } : null; }; },
    async calledFrom() { const p = proforms().provenance; return () => p; },
    async heads(list) { const L = await lexicon(); await L.ready(list); return (w) => L.of(w); },
    async headsFrom(list) { const L = await lexicon(); await L.ready(list); return () => L.giver; },
    async sentences() { const G = await codec(), { splitSentences } = await import("../reader/adapters/text/spans.js"); return (t) => splitSentences(t).map((x, order) => ({ order, rows: G.rowsOf(x.text) })); },
  };
  const proforms = () => held("proforms", () => JSON.parse(fs.readFileSync(need("PROFORMS"), "utf8"))), codec = () => held("codec", async () => (await import("../reader/adapters/text/grammar-ud.js")).loadGrammar("eng", { priors: need("ENG_PRIORS") }));
  const lexicon = () => held("lexicon", async () => { const { lexiconHeads } = await import("./lexicon-heads.mjs"), G = await codec(); return lexiconHeads({ rowsOf: (t) => G.rowsOf(t) }); });
  async function score({ as, asks }) { if (!Object.hasOwn(WAYS, String(as))) throw new Error(`no such way of asking: ${as}`); const list = blob(asks); if (!Array.isArray(list)) throw new Error("the asks are not a list"); const way = await WAYS[as](list); return list.map((x) => { try { return { v: way(x) ?? null }; } catch (e) { return { gap: said(e) }; } }); }
  async function answerAll() { const all = P.entries(h), gone = P.takenBack(all); let n = 0; for (const e of all) if (e.kind === ANSWER && e.by === "panini" && !gone.has(e.id)) done.add(e.body.ask);
    for (const e of all) if (e.kind.endsWith(ASKS) && !gone.has(e.id) && !done.has(e.id)) { const as = String(e.body.as); let body; try { const out = await score(e.body); body = { ask: e.id, as, n: out.length, answers: P.putBlob(h, gzipSync(Buffer.from(JSON.stringify(out)))) }; } catch (x) { body = { ask: e.id, as, refused: said(x) }; }
      P.weaveUnchained(h, { cell: CELL, kind: ANSWER, addr: `scored:${e.id}`, of: [e.id], body }); done.add(e.id); n++; }
    return n; }
  return { answerAll };
}
if (process.argv[1] && fs.existsSync(process.argv[1]) && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url))) { // run as a command, by whatever path
  const [dir, stay, more] = process.argv.slice(2), refuse = (why) => { console.error(`refused: ${why}`); process.exit(2); }; if (!dir || more || (stay && stay !== "--stay")) refuse("usage: node scripts/gold-asked.mjs <logdir> [--stay]");
  const lib = process.env.PHAROS_LIB ? (process.env.PHAROS_LIB.startsWith("file:") ? fileURLToPath(process.env.PHAROS_LIB) : path.resolve(process.env.PHAROS_LIB)) : process.env.PHAROS_REPO ? path.join(process.env.PHAROS_REPO, "lib/pharos.mjs") : null;
  if (!lib) refuse("set PHAROS_LIB (the log library's module) or PHAROS_REPO (its checkout): the reader holds no log library of its own"); if (!fs.existsSync(lib)) refuse(`the log library is not at ${lib}`);
  const step = openStep({ P: await import(pathToFileURL(lib).href), dir: path.resolve(dir) }), input = fs.fstatSync(0); if (stay && (input.isFIFO() || input.isSocket())) { process.stdin.resume(); process.stdin.on("end", () => process.exit(0)); }
  (await import("../chain/saying-read.mjs")).tablesOnLog({ P: await import(pathToFileURL(lib).href), dir: path.resolve(dir) }); // janus cuts by these three tables, and takes them off this log
  let n = await step.answerAll(); console.log(JSON.stringify({ panini: "scored", answered: n }));
  let idle = 0; while (stay) { await new Promise((r) => setTimeout(r, idle < 250 ? 10 : 200)); n = await step.answerAll(); idle = n ? 0 : idle + 1; }
}
