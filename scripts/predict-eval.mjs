// predict-eval.mjs <corefud-data-dir> — WHO IS WHO: the prior art's sieves with their word knowledge, what we learned, and what PREDICTION adds.
// Numbers as in sieve-eval: trace over third-person anaphors; CoNLL by the unofficial stand-in scorer.
//   sieves …            the ten passes, without and with word knowledge; "all nouns" also takes every noun and pronoun of the rows as a mention
//   ranker              our learned ranker (kāraka roles)
//   safe>ranker         passes 1, 2 and 5 join first, as fixed links
//   ranker+sieve clues  the same passes' say, as clues the ranker weighs
//   expected            Penelope weighs only which being is expected, before the word is read
//   word                only how probable the word is of each being, or of someone new
//   expected×word       both: the posterior
//   ranker+prediction   the ranker with the predictive reading's say as clues; "+both" with the sieves' say too
// and, over the true beings, how much the word removes: bits of surprise about WHO, before and after it is read.
// env: PENELOPE_HOME, KHORA_HOME, JANUS_HOME, READER_HOME, PHAROS_REPO, KHORA_READING_LOG, SCORE_PYTHON, OUT_DIR, KHORA_PRIORS_DIR, APERTIUM_ENG_DIX.
import fs from "node:fs"; import path from "node:path"; import { tmpdir } from "node:os"; import { pathToFileURL } from "node:url";
import { goldLayers, goldOfMentions, goldDocs } from "./gold-layer.mjs";
import { habit } from "./coref-habit.mjs";
import { reports } from "./reports.mjs";
import { sieves, PASSES } from "./sieves.mjs";
import { apertiumNames, corpusKnowledge, givenSpeakers, quotations, detected } from "./lists.mjs";
import { predict } from "./predict.mjs";
import { sysLines, conll } from "./sys-conllu.mjs";
const [DIR] = process.argv.slice(2);
const need = (n) => { const v = process.env[n]; if (!v) throw new Error(`set ${n}`); return v; };
const load = (home, f) => import(pathToFileURL(path.join(need(home), f)).href);
const { mentionsOf, differenceOf } = await load("PENELOPE_HOME", "organs/identity-beliefs.mjs");
const { holdBeings } = await load("PENELOPE_HOME", "organs/beings-held.mjs");
const { floorsOf, partyOf, accessOf } = await load("PENELOPE_HOME", "organs/floors.mjs");
const { beingsOf } = await load("KHORA_HOME", "spine/beings.mjs");
const { karakaRows } = await load("READER_HOME", "native/adapters/text/karaka-total.mjs");
const { linksOf, offersOf } = await load("JANUS_HOME", "native/organs/mention-links.mjs");
const { resolvePronounsByPresence } = await load("READER_HOME", "native/adapters/text/pronouns.js");
const { PRONOUN_PRESENCE_DEFAULT: D } = await load("READER_HOME", "native/adapters/text/pronoun-presence-chosen.js");
const dials = { window: D.window, boost: D.boost, feed: D.feed, floor: D.floor, margin: D.margin };
const P = await load("PHAROS_REPO", "lib/pharos.mjs"), dir = need("KHORA_READING_LOG"), python = need("SCORE_PYTHON");
const english = !DIR.includes("Greek"), stem = english ? "eng" : "grc"; // regex-ok: a corpus folder name
const H = habit({ mentionsOf, differenceOf, beingsOf, karakaRows, floorsOf, partyOf, accessOf, stem });
const R = reports({ describe: H.describe, karakaRows, stem, quotations });
const train = H.trainLayers(DIR), reach = H.reachOf(train), verbs = R.learn(train);
const floorHabit = { held: (L, ms) => R.floorsFor(L, ms, verbs, floorsOf) };
const trainDocs = goldDocs(path.join(DIR, fs.readdirSync(DIR).find((f) => f.endsWith("-train.conllu"))));
const names = english ? apertiumNames(need("APERTIUM_ENG_DIX")) : new Map();
const known = corpusKnowledge(trainDocs);
const knowledgeOf = (L, gdoc) => ({ names, ...known, speakers: givenSpeakers(gdoc), quotes: quotations(L), quoteSpeakers: R.quoteSpeakers(L, H.describe(L), verbs) });
const SAFE = [1, 2, 5], ALL = PASSES.map((_, i) => i + 1);
// the safe passes' say, for the ranker: does their cluster hold this candidate, and is the anaphor first in it
const sieveClues = {
  prepare: (L, ms) => { const n = +String(L.mentions[0]?.entry).split(":")[0], gdoc = L.gdoc ?? trainDocs[n]; const out = sieves({ mentions: H.describe(L, { floors: floorHabit }), layer: L, passes: SAFE, knowledge: knowledgeOf(L, gdoc) }); return { root: out.root, chain: out.chain }; },
  clues: (ctx, a, c) => { const same = ctx.root.get(a.entry) === ctx.root.get(c.b.entry); return same ? ["V same", `V same ${a.cls}`, ctx.chain.get(a.entry) === c.b.entry ? "V same nearest" : "V same farther"] : [ctx.chain.has(a.entry) ? "V other, joined elsewhere" : "V other, unjoined"]; },
  fresh: (ctx, a) => [ctx.chain.has(a.entry) ? `NEW V joined ${a.cls}` : `NEW V first ${a.cls}`],
};
const PR = predict({ describe: H.describe, offersOf }).learn({ train, reach, floors: floorHabit });
const both = { prepare: (L, ms) => ({ s: sieveClues.prepare(L, ms), p: PR.asClues.prepare(L, ms) }), clues: (x, a, c) => sieveClues.clues(x.s, a, c).concat(PR.asClues.clues(x.p, a, c)), fresh: (x, a) => sieveClues.fresh(x.s, a).concat(PR.asClues.fresh(x.p, a)) };
const WHO = ["third", "speech", "noun"], RANK = { noun: 0, speech: 1, third: 2 };
const learned = new Map();
const model = (who, tag, extra) => { const k = `${who} ${tag}`; return learned.get(k) ?? learned.set(k, H.learn({ train, reach, offersOf, newChoice: true, beings: true, who, roles: "karaka", speech: who !== "noun", floors: null, extra })).get(k); };
const SIEVE = [["sieves 1-9 plain", { passes: ALL.slice(0, 9), plain: true }], ["sieves 1-10 plain", { passes: ALL, plain: true }], ["sieves 1-9", { passes: ALL.slice(0, 9) }], ["sieves 1-10", { passes: ALL }], ["sieves 1-9 all nouns", { passes: ALL.slice(0, 9), all: true }], ["sieves 1-10 all nouns", { passes: ALL, all: true }]];
const LEARNED = [["ranker", {}], ["safe>ranker", { first: SAFE }], ["sieves1-9>ranker", { first: ALL.slice(0, 9) }], ["sieves1-10>ranker", { first: ALL }], ["ranker+sieve clues", { tag: "sieve", extra: sieveClues }], ["ranker+prediction", { tag: "predict", extra: PR.asClues }], ["ranker+both", { tag: "both", extra: both }]];
const PREDICT = [["expected", "expected"], ["word", "heard"], ["expected×word", "after"]];
const ARMS = ["oracle", ...SIEVE.map(([n]) => n), ...LEARNED.map(([n]) => n), ...PREDICT.map(([n]) => n)];
const T = Object.fromEntries(ARMS.map((k) => [k, { trace: [0, 0], named: [0, 0], unnamed: [0, 0], fresh: [0, 0], speech: [0, 0], joins: 0 }]));
const perPass = PASSES.map(() => ({ made: 0, judged: 0, right: 0 }));
const { docs, source, file } = goldLayers({ P, dir, corpus: DIR, split: "dev" });
const lines = Object.fromEntries(ARMS.map((k) => [k, []])), measured = []; let added = 0, speakerSentences = 0, quoted = 0;
for (const [index, { doc, L, ent, gdoc }] of docs.entries()) {
  L.gdoc = gdoc;
  const { links } = linksOf(L, { resolve: resolvePronounsByPresence, dials });
  const offered = Object.fromEntries(WHO.map((w) => [w, offersOf(L, { reach, who: w })]));
  const whoOf = new Map(Object.entries(offered).flatMap(([w, list]) => list.map((o) => [o.from, w])));
  const ms = H.describe(L, { roles: "karaka" }), floored = H.describe(L, { roles: "karaka", floors: floorHabit }), knowledge = knowledgeOf(L, gdoc);
  speakerSentences += knowledge.speakers.size; quoted += new Set(knowledge.quotes.values()).size;
  const wide = { sentences: L.sentences, mentions: detected(L, L.mentions) };
  const sieve = (passes, { plain = false, all = false } = {}) => {
    const base = all ? wide : L;
    const out = sieves({ mentions: all ? H.describe(wide, { roles: "karaka", floors: floorHabit }) : floored, layer: base, passes, knowledge: plain ? {} : knowledge });
    const rows = new Map(L.sentences.map((s) => [s.order, s.rows]));
    const extra = out.added.map((m) => { const r = rows.get(m.order).find((x) => x.id === m.row); return { entry: m.entry, order: m.order, row: String(m.row), kind: "written", start: r.start, end: r.end }; });
    const L2 = { sentences: L.sentences, mentions: base.mentions.concat(extra) };
    return { ...out, L2, ent: extra.length || all ? goldOfMentions(gdoc, L2).ent : ent };
  };
  const score = (name, list, e_, pointer, L2) => {
    const t = T[name], by = new Map(list.map((m) => [m.entry, m])), at = new Map(list.map((m, i) => [m.entry, i]));
    const earlierOf = (from) => { const e = e_.get(from); return e ? list.slice(0, at.get(from)).filter((m) => e_.get(m.entry) === e) : []; };
    for (const { from } of offered.third) {
      const e = e_.get(from); if (!e) continue;
      const earlier = earlierOf(from), type = !earlier.length ? "fresh" : earlier.some((m) => m.named) ? "named" : "unnamed", to = pointer.get(from) ?? null; let ok;
      if (type === "fresh") ok = to === null;
      else if (to === null) ok = false;
      else { let x = to; const seen = new Set(); while (!by.get(x).named && pointer.get(x) && !seen.has(x)) { seen.add(x); x = pointer.get(x); } ok = e_.get(x) === e && (type === "named" ? by.get(x).named : !by.get(x).named); }
      t.trace[1]++; t[type][1]++; if (ok) { t.trace[0]++; t[type][0]++; }
    }
    for (const { from } of offered.speech) { const e = e_.get(from); if (!e) continue; const to = pointer.get(from) ?? null; t.speech[1]++; if (to ? e_.get(to) === e : !earlierOf(from).length) t.speech[0]++; }
    t.joins += [...pointer].filter(([, to]) => to).length;
    lines[name].push(...sysLines(gdoc, index, L2, [...pointer]));
  };
  { const earlierOf = (from) => { const e = ent.get(from); return e ? ms.slice(0, ms.findIndex((m) => m.entry === from)).filter((m) => ent.get(m.entry) === e) : []; };
    const pointer = new Map(links.filter((l) => l.type === "same-lemma" && ent.get(l.from) === ent.get(l.to)).map((l) => [l.from, l.to]));
    for (const w of ["noun", "speech", "third"]) for (const o of offered[w]) { const r = earlierOf(o.from).at(-1); if (r) pointer.set(o.from, r.entry); else pointer.delete(o.from); }
    score("oracle", ms, ent, pointer, L); }
  for (const [name, spec] of SIEVE) {
    const out = sieve(spec.passes, spec); score(name, out.mentions, out.ent, out.chain, out.L2);
    if (name === "sieves 1-10") { added += out.added.length; for (const j of out.joins) { const p = perPass[j.pass - 1]; p.made++; const a = out.ent.get(j.from), b = out.ent.get(j.to); if (a && b) { p.judged++; if (a === b) p.right++; } } }
  }
  const hold = (list, offers, given, scorer) => holdBeings({ order: list, offers, given, score: scorer, rank: (a) => RANK[whoOf.get(a.entry)] }).revised.pointer;
  const sameLemma = new Map(links.filter((l) => l.type === "same-lemma").map((l) => [l.from, l.to]));
  const offersWithout = (taken) => new Map(WHO.flatMap((w) => offered[w].filter((o) => o.candidates.length && !taken.has(o.from)).map((o) => [o.from, o.candidates.map((c) => c.to)])));
  for (const [name, spec] of LEARNED) {
    const list = spec.extra ? H.describe(L, { roles: "karaka" }) : ms; let given = sameLemma, taken = new Map();
    if (spec.first) {
      const out = sieve(spec.first), last = new Map(); given = new Map();
      for (const m of out.mentions) { if (m.predicative) continue; const root = out.root.get(m.entry); if (last.has(root)) given.set(m.entry, last.get(root)); last.set(root, m.entry); }
      // all ten and one to nine stand for janus's same-lemma links; the safe three leave them in place
      if (spec.first === SAFE) for (const [a, b] of sameLemma) if (!given.has(a)) given.set(a, b);
      taken = given;
    }
    const models = Object.fromEntries(WHO.map((w) => { const m = model(w, spec.tag ?? "plain", spec.extra ?? null); return [w, spec.extra ? m.on(L, list) : m]; }));
    score(name, list, ent, hold(list, offersWithout(taken), given, (a, c, b) => models[whoOf.get(a.entry)](a, c, b)), L);
  }
  for (const [name, which] of PREDICT) { const offers = offersWithout(new Map()); score(name, floored, ent, hold(floored, offers, sameLemma, PR.score(which)), L); }
  measured.push(...PR.measure(L, ent, new Set(offered.third.map((o) => o.from))));
}
const OUT = process.env.OUT_DIR ?? path.join(tmpdir(), "predict-eval"); fs.mkdirSync(OUT, { recursive: true });
const pct = ([a, b]) => (b ? `${(100 * a / b).toFixed(1)}% (${a}/${b})` : "-");
console.log(`${source}: reach ${reach}; reporting verbs ${verbs.size}; names from the dictionary ${names.size}; head kinds ${known.types.size}; head genders ${known.genders.size}; sentences with a given speaker ${speakerSentences}; quotations ${quoted}; mentions added by pass 4 ${added}`);
for (const k of ARMS) { const t = T[k]; t.conll = conll(file, lines[k], path.join(OUT, `${source}.${k.replaceAll(" ", "_").replaceAll(">", "-").replaceAll("×", "x")}.conllu`), python);
  console.log(`${k.padEnd(22)} CoNLL ${t.conll.toFixed(2)} | trace ${pct(t.trace)} | to noun ${pct(t.named)} | new ${pct(t.fresh)} | I/you right ${pct(t.speech)} | joins ${t.joins}`); }
console.log("each pass's own joins, all ten with word knowledge:");
perPass.forEach((p, i) => console.log(`  ${String(i + 1).padStart(2)} ${PASSES[i].padEnd(19)} made ${p.made}; right ${pct([p.right, p.judged])}`));
const mean = (list, f) => list.reduce((s, x) => s + f(x), 0) / (list.length || 1), count = (list, f) => pct([list.filter(f).length, list.length]);
console.log(`PREDICTION over the true beings, ${measured.length} third-person anaphors with a being in reach (mean ${mean(measured, (r) => r.beings).toFixed(1)} beings in reach):`);
console.log(`  top choice right: most recent ${count(measured, (r) => r.recent)} | expected, before the word ${count(measured, (r) => r.expected)} | word alone ${count(measured, (r) => r.heard)} | both ${count(measured, (r) => r.after)}`);
console.log(`  bits on the right answer: uniform ${mean(measured, (r) => r["bits uniform"]).toFixed(2)} | expected ${mean(measured, (r) => r["bits expected"]).toFixed(2)} | word ${mean(measured, (r) => r["bits heard"]).toFixed(2)} | both ${mean(measured, (r) => r["bits after"]).toFixed(2)}`);
console.log(`  uncertainty about who, bits: before the word ${mean(measured, (r) => r.uncertainty.before).toFixed(2)} | after it ${mean(measured, (r) => r.uncertainty.after).toFixed(2)} | belief moved ${mean(measured, (r) => r.moved).toFixed(2)}`);
const quarters = (key) => { const s = [...measured].sort((a, b) => a[key] - b[key]), q = Math.ceil(s.length / 4); return [0, 1, 2, 3].map((i) => count(s.slice(i * q, (i + 1) * q), (r) => r.after)).join(" | "); };
console.log(`  posterior right, by quarter of the word's surprisal (low→high): ${quarters("surprisal")}`);
console.log(`  posterior right, by quarter of belief moved (low→high):         ${quarters("moved")}`);
console.log(`  posterior right, by quarter of the top share (low→high):        ${quarters("share")}`);
const ev = P.open("reading", { dir, writer: "panini.eval" });
P.weave(ev, { cell: "EVA·Figure", kind: "panini.measure", addr: `measure:predict:${source}`, body: { at: new Date().toISOString(), layer: "coreference", arm: "sieves-knowledge-prediction", split: "dev", exploratory: true, reach, perPass, results: T, prediction: { n: measured.length, recent: measured.filter((r) => r.recent).length, expected: measured.filter((r) => r.expected).length, word: measured.filter((r) => r.heard).length, both: measured.filter((r) => r.after).length, bitsBefore: mean(measured, (r) => r.uncertainty.before), bitsAfter: mean(measured, (r) => r.uncertainty.after) } } });
process.exit(0);
