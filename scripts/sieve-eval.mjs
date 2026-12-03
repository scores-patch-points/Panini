// sieve-eval.mjs <corefud-data-dir> — THE SIEVES OF THE PRIOR ART on our reading, alone and in order, and beside what we learned. Numbers as in
// beings-eval (trace over the third-person anaphors; CoNLL by the unofficial stand-in scorer), and for each pass how many of its own joins are right.
//   pass N alone     only that pass
//   passes 1-N       the paper's order, cumulative
//   learned          our learned ranker with kāraka roles (the best arm of beings-eval)
//   learned+reports  the same, with the floors found by learned reporting verbs, whose words may fill the next sentence
//   sieves>learned   the sieves join first (1-9, or all ten), the ranker judges only what they left first in its cluster
// env: PENELOPE_HOME, KHORA_HOME, JANUS_HOME, READER_HOME, PHAROS_REPO, KHORA_READING_LOG, SCORE_PYTHON, OUT_DIR, KHORA_PRIORS_DIR.
import fs from "node:fs"; import path from "node:path"; import { tmpdir } from "node:os"; import { pathToFileURL } from "node:url";
import { goldLayers, goldOfMentions } from "./gold-layer.mjs";
import { habit } from "./coref-habit.mjs";
import { reports } from "./reports.mjs";
import { sieves, PASSES } from "./sieves.mjs";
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
const stem = DIR.includes("Greek") ? "grc" : "eng"; // regex-ok: a corpus folder name
const H = habit({ mentionsOf, differenceOf, beingsOf, karakaRows, floorsOf, partyOf, accessOf, stem });
const R = reports({ describe: H.describe, karakaRows, stem });
const train = H.trainLayers(DIR), reach = H.reachOf(train), verbs = R.learn(train);
const floorHabit = { held: (L, ms) => R.floorsFor(L, ms, verbs, floorsOf) };
const WHO = ["third", "speech", "noun"], RANK = { noun: 0, speech: 1, third: 2 };
const learned = new Map();
const model = (who, floors) => { const k = `${who}${floors ? " reports" : ""}`; return learned.get(k) ?? learned.set(k, H.learn({ train, reach, offersOf, newChoice: true, beings: true, who, roles: "karaka", speech: who !== "noun", floors: who !== "noun" ? floors : null })).get(k); };
const ALL = PASSES.map((_, i) => i + 1);
const SIEVE = [...ALL.map((n) => [`pass ${n} alone`, [n]]), ...ALL.map((n) => [`passes 1-${n}`, ALL.slice(0, n)])];
const LEARNED = [["learned", { floors: null, first: [] }], ["learned+reports", { floors: floorHabit, first: [] }], ["sieves1-9>learned", { floors: floorHabit, first: ALL.slice(0, 9) }], ["sieves1-10>learned", { floors: floorHabit, first: ALL }]];
const ARMS = ["oracle", ...SIEVE.map(([n]) => n), ...LEARNED.map(([n]) => n)];
const T = Object.fromEntries(ARMS.map((k) => [k, { trace: [0, 0], named: [0, 0], unnamed: [0, 0], fresh: [0, 0], speech: [0, 0], joins: 0 }]));
const perPass = PASSES.map(() => ({ made: 0, judged: 0, right: 0 }));
const { docs, source, file } = goldLayers({ P, dir, corpus: DIR, split: "dev" });
const lines = Object.fromEntries(ARMS.map((k) => [k, []])); let floorsHeld = 0, added = 0;
const log = P.open("reading", { dir, writer: "panini.eval" });
if (!P.hasKind(log, "panini.sieve_joins")) P.weave(log, { cell: "DEF·Figure", kind: "kind", addr: "kind:panini.sieve_joins", body: { name: "panini.sieve_joins", cell: "CON·Pattern" } });
for (const [index, { doc, L, ent, gdoc }] of docs.entries()) {
  const { links } = linksOf(L, { resolve: resolvePronounsByPresence, dials });
  const offered = Object.fromEntries(WHO.map((w) => [w, offersOf(L, { reach, who: w })]));
  const whoOf = new Map(Object.entries(offered).flatMap(([w, list]) => list.map((o) => [o.from, w])));
  const floored = H.describe(L, { roles: "karaka", floors: floorHabit }); floorsHeld += floored.floors.length;
  const rows = new Map(L.sentences.map((s) => [s.order, s.rows]));
  const sieve = (passes) => {
    const out = sieves({ mentions: floored, layer: L, passes });
    const extra = out.added.map((m) => { const r = rows.get(m.order).find((x) => x.id === m.row); return { entry: m.entry, order: m.order, row: String(m.row), kind: "written", start: r.start, end: r.end }; });
    const L2 = { sentences: L.sentences, mentions: L.mentions.concat(extra) };
    return { ...out, L2, ent: extra.length ? goldOfMentions(gdoc, L2).ent : ent };
  };
  const score = (name, ms, e_, pointer, L2) => {
    const t = T[name], by = new Map(ms.map((m) => [m.entry, m])), at = new Map(ms.map((m, i) => [m.entry, i]));
    const earlierOf = (from) => { const e = e_.get(from); return e ? ms.slice(0, at.get(from)).filter((m) => e_.get(m.entry) === e) : []; };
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
  { const earlierOf = (from) => { const e = ent.get(from); return e ? floored.slice(0, floored.findIndex((m) => m.entry === from)).filter((m) => ent.get(m.entry) === e) : []; };
    const pointer = new Map(links.filter((l) => l.type === "same-lemma" && ent.get(l.from) === ent.get(l.to)).map((l) => [l.from, l.to]));
    for (const w of ["noun", "speech", "third"]) for (const o of offered[w]) { const r = earlierOf(o.from).at(-1); if (r) pointer.set(o.from, r.entry); else pointer.delete(o.from); }
    score("oracle", floored, ent, pointer, L); }
  for (const [name, passes] of SIEVE) {
    const out = sieve(passes); score(name, out.mentions, out.ent, out.chain, out.L2);
    if (name === `passes 1-${ALL.length}`) {
      added += out.added.length;
      for (const j of out.joins) { const p = perPass[j.pass - 1]; p.made++; const a = out.ent.get(j.from), b = out.ent.get(j.to); if (a && b) { p.judged++; if (a === b) p.right++; } }
      P.weave(log, { cell: "CON·Pattern", kind: "panini.sieve_joins", addr: `sieves:${doc}`, body: { doc, joins: out.joins } });
    }
  }
  for (const [name, spec] of LEARNED) {
    const ms = spec.floors ? floored : H.describe(L, { roles: "karaka" });
    let given = new Map(links.filter((l) => l.type === "same-lemma").map((l) => [l.from, l.to]));
    if (spec.first.length) {
      // the sieves' clusters, over khora's own mentions, replace janus's same-lemma links
      const out = sieve(spec.first), last = new Map(); given = new Map();
      for (const m of out.mentions) { if (m.predicative) continue; const root = out.root.get(m.entry); if (last.has(root)) given.set(m.entry, last.get(root)); last.set(root, m.entry); }
    }
    const sieved = new Set(spec.first.length ? given.keys() : []);
    const offers = new Map(WHO.flatMap((w) => offered[w].filter((o) => o.candidates.length && !sieved.has(o.from)).map((o) => [o.from, o.candidates.map((c) => c.to)])));
    for (const from of offers.keys()) given.delete(from);
    const models = Object.fromEntries(WHO.map((w) => [w, model(w, spec.floors)]));
    const held = holdBeings({ order: ms, offers, given, score: (a, c, beingOf) => models[whoOf.get(a.entry)](a, c, beingOf), rank: (a) => RANK[whoOf.get(a.entry)] });
    score(name, ms, ent, held.revised.pointer, L);
  }
}
const OUT = process.env.OUT_DIR ?? path.join(tmpdir(), "sieve-eval"); fs.mkdirSync(OUT, { recursive: true });
const pct = ([a, b]) => (b ? `${(100 * a / b).toFixed(1)}% (${a}/${b})` : "-");
console.log(`${source}: reach ${reach}; reporting verbs learned ${verbs.size}; floors held ${floorsHeld}; predicate nouns added ${added}`);
for (const k of ARMS) { const t = T[k]; t.conll = conll(file, lines[k], path.join(OUT, `${source}.${k.replaceAll(" ", "_").replaceAll(">", "-")}.conllu`), python);
  console.log(`${k.padEnd(19)} CoNLL ${t.conll.toFixed(2)} | trace ${pct(t.trace)} | to noun ${pct(t.named)} | never named ${pct(t.unnamed)} | new ${pct(t.fresh)} | I/you right ${pct(t.speech)} | joins ${t.joins}`); }
console.log("each pass's own joins, in the full run:");
perPass.forEach((p, i) => console.log(`  ${String(i + 1).padStart(2)} ${PASSES[i].padEnd(19)} made ${p.made}; right ${pct([p.right, p.judged])} of those the gold can judge`));
P.weave(log, { cell: "EVA·Figure", kind: "panini.measure", addr: `measure:sieves:${source}`, body: { at: new Date().toISOString(), layer: "coreference", arm: "stanford-sieves", split: "dev", exploratory: true, reach, verbs: [...verbs], perPass, results: T } });
process.exit(0);
