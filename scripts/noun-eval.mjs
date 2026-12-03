// noun-eval.mjs <corefud-data-dir> — WHAT THE COMPARISON WITH THE AUTHORS' SOFTWARE POINTED TO, each change on our learned ranker:
//   ranker            as it stands: a noun repeating an earlier noun's word is joined without being weighed (janus's same-word link)
//   every noun        no join is given: every noun and name is offered the earlier ones, and Penelope weighs each, "none" included
//   + noun grammar    clues read off the rows: the determiners of the two, whether one's modifiers are all the other's, a shared name part
//   wider reading     mentions also where a thing is coordinated with a participant, or is the nominal predicate or the whole of a verbless
//                     sentence (a trial of an admission rule for khora; nothing in khora is changed)
//   + sieve clues     the safe passes' say as clues (they carry the transcript speakers)
// For each: CoNLL over all documents by the unofficial stand-in scorer; "written only" leaves verb-carried subjects out of the answer (a key that does
// not mark them counts every such claim wrong). The system files are written to OUT_DIR for scoring on other document sets.
// env: as predict-eval.
import fs from "node:fs"; import path from "node:path"; import { tmpdir } from "node:os"; import { pathToFileURL } from "node:url";
import { goldLayers, goldDocs } from "./gold-layer.mjs";
import { habit } from "./coref-habit.mjs";
import { reports } from "./reports.mjs";
import { sieves } from "./sieves.mjs";
import { apertiumNames, corpusKnowledge, givenSpeakers, quotations } from "./lists.mjs";
import { sysLines, conll } from "./sys-conllu.mjs";
import { handRule } from "./admission.mjs";
const [DIR] = process.argv.slice(2);
const need = (n) => { const v = process.env[n]; if (!v) throw new Error(`set ${n}`); return v; };
const load = (home, f) => import(pathToFileURL(path.join(need(home), f)).href);
const { mentionsOf, differenceOf } = await load("PENELOPE_HOME", "organs/identity-beliefs.mjs");
const { holdBeings } = await load("PENELOPE_HOME", "organs/beings-held.mjs");
const { floorsOf, partyOf, accessOf } = await load("PENELOPE_HOME", "organs/floors.mjs");
const { beingsOf } = await load("KHORA_HOME", "spine/beings.mjs");
const { wideBeings, widen } = handRule(beingsOf);
const { karakaRows } = await load("READER_HOME", "native/adapters/text/karaka-total.mjs");
const { linksOf, offersOf } = await load("JANUS_HOME", "native/organs/mention-links.mjs");
const { resolvePronounsByPresence } = await load("READER_HOME", "native/adapters/text/pronouns.js");
const { PRONOUN_PRESENCE_DEFAULT: D } = await load("READER_HOME", "native/adapters/text/pronoun-presence-chosen.js");
const dials = { window: D.window, boost: D.boost, feed: D.feed, floor: D.floor, margin: D.margin };
const P = await load("PHAROS_REPO", "lib/pharos.mjs"), dir = need("KHORA_READING_LOG"), python = need("SCORE_PYTHON");
const english = !DIR.includes("Greek"), stem = english ? "eng" : "grc"; // regex-ok: a corpus folder name
const base = (d) => String(d ?? "").split(":")[0];
const featsOf = (f) => Object.fromEntries(String(f ?? "").split("|").filter((x) => x.includes("=")).map((x) => x.split("=")));
/** every noun and name is offered the earlier ones within reach, and those of its own word however far */
function everyNoun(L, { reach, who }) {
  if (who !== "noun") return offersOf(L, { reach, who });
  const rows = new Map(L.sentences.map((s) => [s.order, new Map(s.rows.map((r) => [String(r.id), r]))])), seen = [], out = [];
  for (const m of [...L.mentions].sort((a, b) => a.order - b.order || +a.row - +b.row)) {
    const r = m.kind === "written" ? rows.get(m.order)?.get(String(m.row)) : null; if (!r || (r.upos !== "NOUN" && r.upos !== "PROPN")) continue;
    const candidates = seen.filter((x) => m.order - x.order <= reach || x.lemma === r.lemma).map((x) => ({ to: x.entry })).reverse();
    if (candidates.length) out.push({ from: m.entry, candidates });
    seen.push({ entry: m.entry, order: m.order, lemma: r.lemma });
  }
  return out;
}
const names = english ? apertiumNames(need("APERTIUM_ENG_DIX")) : new Map();
const trainDocs = goldDocs(path.join(DIR, fs.readdirSync(DIR).find((f) => f.endsWith("-train.conllu"))));
const known = corpusKnowledge(trainDocs);
const world = (beings) => {
  const H = habit({ mentionsOf, differenceOf, beingsOf: beings, karakaRows, floorsOf, partyOf, accessOf, stem });
  const train = H.trainLayers(DIR), reach = H.reachOf(train);
  const R = reports({ describe: H.describe, karakaRows, stem, quotations }), verbs = R.learn(train);
  const floorHabit = { held: (L, ms) => R.floorsFor(L, ms, verbs, floorsOf) };
  const knowledgeOf = (L, gdoc) => ({ names, ...known, speakers: givenSpeakers(gdoc), quotes: quotations(L), quoteSpeakers: R.quoteSpeakers(L, H.describe(L), verbs) });
  return { H, train, reach, floorHabit, knowledgeOf };
};
// determiners, modifier inclusion and name parts, read off the rows
const nounGrammar = {
  prepare: (L) => {
    const info = new Map(), kids = new Map(L.sentences.map((s) => { const k = new Map(); for (const r of s.rows) (k.get(r.head) ?? k.set(r.head, []).get(r.head)).push(r); return [s.order, k]; })), rows = new Map(L.sentences.map((s) => [s.order, new Map(s.rows.map((r) => [String(r.id), r]))]));
    return (m) => info.get(m.entry) ?? info.set(m.entry, (() => { const r = rows.get(m.order).get(String(m.row)), k = kids.get(m.order).get(r?.id) ?? [], word = (x) => String(x.lemma ?? x.form);
      return { det: k.filter((c) => base(c.deprel) === "det").map(word)[0] ?? (k.some((c) => c.deprel === "nmod:poss") ? "poss" : "-"), mods: k.filter((c) => ["amod", "compound", "nmod", "nummod", "flat"].includes(base(c.deprel))).map(word), proper: [r, ...k.filter((c) => base(c.deprel) === "flat" || base(c.deprel) === "compound")].filter((x) => x?.upos === "PROPN").map(word) }; })()).get(m.entry);
  },
  clues: (of, a, c) => {
    if (!a.named) return []; const x = of(a), y = of(c.b), has = new Set(y.mods.concat(c.b.word)), same = a.word === c.b.word ? "same" : "other";
    const inc = !x.mods.length ? "bare" : x.mods.every((w) => has.has(w)) ? "included" : "new modifier", part = x.proper.some((w) => c.being.some((m) => m.named && of(m).proper.includes(w)));
    return [`G det ${x.det}|${y.det} ${same}`, `G det ${x.det} ${same} ${a.upos}`, `G mods ${inc} ${same}`, `G mods ${inc} ${y.mods.length ? "earlier modified" : "earlier bare"} ${same}`, `G ${a.number ?? "-"} ${x.det} ${same}`, `G name part ${part} ${a.upos}`];
  },
  fresh: (of, a) => { if (!a.named) return []; const x = of(a); return [`NEW G det ${x.det}`, `NEW G det ${x.det} ${a.number ?? "-"} ${a.upos}`, `NEW G ${x.mods.length ? "modified" : "bare"} ${a.upos}`]; },
};
const SAFE = [1, 2, 5];
const sieveCluesOf = (w) => ({
  prepare: (L) => { const n = +String(L.mentions[0]?.entry).split(":")[0], gdoc = L.gdoc ?? trainDocs[n]; const out = sieves({ mentions: w.H.describe(L, { floors: w.floorHabit }), layer: L, passes: SAFE, knowledge: w.knowledgeOf(L, gdoc) }); return { root: out.root, chain: out.chain }; },
  clues: (ctx, a, c) => { const same = ctx.root.get(a.entry) === ctx.root.get(c.b.entry); return same ? ["V same", `V same ${a.cls}`, ctx.chain.get(a.entry) === c.b.entry ? "V same nearest" : "V same farther"] : [ctx.chain.has(a.entry) ? "V other, joined elsewhere" : "V other, unjoined"]; },
  fresh: (ctx, a) => [ctx.chain.has(a.entry) ? `NEW V joined ${a.cls}` : `NEW V first ${a.cls}`],
});
const compose = (list) => (list.length === 0 ? null : { prepare: (L, ms) => list.map((e) => e.prepare(L, ms)), clues: (x, a, c) => list.flatMap((e, i) => e.clues(x[i], a, c)), fresh: (x, a) => list.flatMap((e, i) => e.fresh(x[i], a)) });
const narrow = world(beingsOf), wide = world(wideBeings);
const ARMS = [["ranker", {}], ["every noun", { every: true }], ["every noun+grammar", { every: true, grammar: true }], ["wider reading", { wide: true }], ["wider+every+grammar", { wide: true, every: true, grammar: true }], ["wider+every+grammar+sieve", { wide: true, every: true, grammar: true, sieve: true }], ["ranker+sieve", { sieve: true }]];
const WHO = ["third", "speech", "noun"], RANK = { noun: 0, speech: 1, third: 2 };
const { docs, source, file } = goldLayers({ P, dir, corpus: DIR, split: "dev" });
const OUT = process.env.OUT_DIR ?? path.join(tmpdir(), "noun-eval"); fs.mkdirSync(OUT, { recursive: true });
const results = {};
for (const [name, spec] of ARMS) {
  const w = spec.wide ? wide : narrow, offers_ = spec.every ? everyNoun : offersOf;
  const extra = compose([...(spec.grammar ? [nounGrammar] : []), ...(spec.sieve ? [sieveCluesOf(w)] : [])]);
  const models = Object.fromEntries(WHO.map((who) => [who, w.H.learn({ train: w.train, reach: w.reach, offersOf: offers_, newChoice: true, beings: true, who, roles: "karaka", speech: who !== "noun", floors: null, extra })]));
  const lines = [], written = [];
  for (const [index, d] of docs.entries()) {
    const L = spec.wide ? widen(d.L) : { sentences: d.L.sentences, mentions: d.L.mentions }; L.gdoc = d.gdoc;
    const offered = WHO.map((who) => [who, offers_(L, { reach: w.reach, who })]), whoOf = new Map(offered.flatMap(([who, list]) => list.map((o) => [o.from, who])));
    const offers = new Map(offered.flatMap(([, list]) => list.filter((o) => o.candidates.length).map((o) => [o.from, o.candidates.map((c) => c.to)])));
    const given = spec.every ? new Map() : new Map(linksOf(L, { resolve: resolvePronounsByPresence, dials }).links.filter((l) => l.type === "same-lemma" && !offers.has(l.from)).map((l) => [l.from, l.to]));
    const ms = w.H.describe(L, { roles: "karaka" }), here = Object.fromEntries(WHO.map((who) => [who, extra ? models[who].on(L, ms) : models[who]]));
    const pointer = holdBeings({ order: ms, offers, given, score: (a, c, b) => here[whoOf.get(a.entry)](a, c, b), rank: (a) => RANK[whoOf.get(a.entry)] }).revised.pointer;
    lines.push(...sysLines(d.gdoc, index, L, [...pointer]));
    written.push(...sysLines(d.gdoc, index, { sentences: L.sentences, mentions: L.mentions.filter((m) => m.kind === "written") }, [...pointer]));
  }
  const stemName = path.join(OUT, `${source}.${name.replaceAll(" ", "_")}`);
  results[name] = { all: conll(file, lines, `${stemName}.conllu`, python), written: conll(file, written, `${stemName}.written.conllu`, python) };
  console.log(`${name.padEnd(28)} CoNLL ${results[name].all.toFixed(2)} | written only ${results[name].written.toFixed(2)}`);
}
const ev = P.open("reading", { dir, writer: "panini.eval" });
P.weave(ev, { cell: "EVA·Figure", kind: "panini.measure", addr: `measure:nouns:${source}`, body: { at: new Date().toISOString(), layer: "coreference", arm: "after-dcoref-comparison", split: "dev", exploratory: true, results } });
process.exit(0);
