// who-read.mjs <corefud-data-dir> — A READING WITH SAVED HABITS ONLY: nothing is learned here. Each saved reading is run on
//   held out   the training documents who-learn.mjs never learned from (their GOLD trees)
//   dev        the development documents as khora's sentences stand on the log: THE CODEC'S OWN PARSE of the text (reused many times while this was built)
// Arms: the admission (khora's rule | the trial hand rule | the learned habit), each with the ranker learned over it; and on the learned one, the
// three safe sieve passes joining first with the saved reporting verbs and head kinds. For each: mention heads found against the marked ones,
// CoNLL by the unofficial stand-in scorer ("written only" leaves verb-carried subjects out of the answer).
// env: PANINI_HABITS_DIR, PENELOPE_HOME, KHORA_HOME, JANUS_HOME, READER_HOME, PHAROS_REPO, KHORA_READING_LOG, SCORE_PYTHON, OUT_DIR, KHORA_PRIORS_DIR, APERTIUM_ENG_DIX.
import fs from "node:fs"; import path from "node:path"; import { tmpdir } from "node:os";
import { goldDocs, goldLayers, goldHeads, goldOfMentions } from "./gold-layer.mjs";
import { habit } from "./coref-habit.mjs";
import { reports } from "./reports.mjs";
import { sieves } from "./sieves.mjs";
import { apertiumNames, givenSpeakers, quotations } from "./lists.mjs";
import { admission, handRule } from "./admission.mjs";
import { store } from "./habits-store.mjs";
import { sysLines, conll } from "./sys-conllu.mjs";
import { organs, rowsOf, heldOut } from "./who-common.mjs";
import { numberRec, release } from "./number-rec.mjs";
const [DIR] = process.argv.slice(2);
const ONLY = process.env.WHO_READ_ONLY, ONLY_HELD = () => ONLY === "held out";
const O = await organs(DIR), S = store(O.need("PANINI_HABITS_DIR"), DIR), python = O.need("SCORE_PYTHON");
const { resolvePronounsByPresence } = await import("../reader/adapters/text/pronouns.js");
const { PRONOUN_PRESENCE_DEFAULT: D } = await import("../reader/adapters/text/pronoun-presence-chosen.js");
const dials = { window: D.window, boost: D.boost, feed: D.feed, floor: D.floor, margin: D.margin };
const P = await O.load("PHAROS_REPO", "lib/pharos.mjs"), dir = O.need("KHORA_READING_LOG");
const OUT = process.env.OUT_DIR ?? path.join(tmpdir(), "who-read"); fs.mkdirSync(OUT, { recursive: true });
const H = habit({ ...O.habitOrgans, stem: O.stem });
const R = reports({ describe: H.describe, karakaRows: O.habitOrgans.karakaRows, stem: O.stem, quotations });
// everything the reading knows beyond the organs comes from here
const admit = admission(O.beingsOf).load(S.load("admission").value);
const verbs = new Set(S.load("reporting").value.verbs), kinds = S.load("kinds").value, known = { types: new Map(kinds.types), genders: new Map(kinds.genders) };
const names = O.english ? apertiumNames(O.need("APERTIUM_ENG_DIX")) : new Map();
const learnedArms = ["khora", "hand", "learned"].filter((a) => S.manifest().some((e) => e.habit === `ranker-${a}`)); // an arm that was not learned is not read (WHO_LEARN_ARMS)
const rankers = Object.fromEntries(learnedArms.map((a) => { const v = S.load(`ranker-${a}`).value; return [a, { reach: v.reach, models: Object.fromEntries(O.WHO.map((w) => [w, H.load({ ...v.models[w], K: v.K })])) }]; }));
const plain = (list, tag, sentences) => { const rows = new Map(sentences.map((s) => [s.order, new Map(s.rows.map((r) => [r.id, r]))])); return list.map((m, k) => { const r = rows.get(m.order).get(m.id); return { entry: `${tag}:${k}`, order: m.order, row: String(m.id), kind: m.kind, person: m.person, number: m.number, gender: m.gender, ...(r?.end != null ? { start: r.start, end: r.end } : {}) }; }); };
const { wideBeings } = handRule(O.beingsOf);
const ADMIT = { khora: (s, tag) => plain(O.beingsOf(s).mentions, tag, s), hand: (s, tag) => plain(wideBeings(s).mentions, tag, s), learned: (s, tag) => admit.admit(s, tag) };
// "as the log holds" takes khora's mentions as they stand on the log (dev only): what the running reading admitted, read with the learned ranker
const ARMS = [["khora admission", "khora", false], ["hand rule", "hand", false], ["learned admission", "learned", false], ["learned + safe sieves", "learned", true], ["+ number REC", "learned", true, false, true], ["as the log holds", "learned", false, true]];
function read(sentences, gdoc, index, name, safe, logged, rec = false) {
  const { reach, models } = rankers[name], L = { sentences, mentions: logged ?? ADMIT[name](sentences, index) };
  const { links } = O.linksOf(L, { resolve: resolvePronounsByPresence, dials });
  const offered = Object.fromEntries(O.WHO.map((w) => [w, O.offersOf(L, { reach, who: w })])), whoOf = new Map(Object.entries(offered).flatMap(([w, list]) => list.map((o) => [o.from, w])));
  const given = new Map(links.filter((l) => l.type === "same-lemma").map((l) => [l.from, l.to])), taken = new Set();
  let ms = H.describe(L, { roles: "karaka" });
  if (safe) {
    const floored = H.describe(L, { roles: "karaka", floors: { held: (x, m) => R.floorsFor(x, m, verbs, O.habitOrgans.floorsOf) } });
    const out = sieves({ mentions: floored, layer: L, passes: [1, 2, 5], knowledge: { names, ...known, speakers: givenSpeakers(gdoc), quotes: quotations(L), quoteSpeakers: R.quoteSpeakers(L, H.describe(L), verbs) } });
    const last = new Map(); for (const m of out.mentions) { if (m.predicative) continue; const root = out.root.get(m.entry); if (last.has(root)) { given.set(m.entry, last.get(root)); taken.add(m.entry); } last.set(root, m.entry); }
  }
  const offers = new Map(O.WHO.flatMap((w) => offered[w].filter((o) => o.candidates.length && !taken.has(o.from)).map((o) => [o.from, o.candidates.map((c) => c.to)])));
  for (const from of offers.keys()) if (!taken.has(from)) given.delete(from);
  const score = (a, c, b) => models[whoOf.get(a.entry)](a, c, b), rank = (a) => O.RANK[whoOf.get(a.entry)];
  // the number on a name is a held designation: conceded only where letting it go makes a difference, and again (number-rec.mjs), then held again over it
  let conceded = new Map();
  if (rec) {
    const r = numberRec({ order: ms, offers, anaphors: new Set(ms.filter((m) => m.number === "Plur" && offers.has(m.entry) && whoOf.get(m.entry) === "third").map((m) => m.entry)), score,
      hold: ({ order, offers: o, score: sc }) => O.holdBeings({ order, offers: o, given, score: sc, revise: false, rank }).first.pointer });
    conceded = r.conceded; ms = release(ms, conceded);
  }
  const pointer = O.holdBeings({ order: ms, offers, given, score, rank }).revised.pointer;
  return { L, pointer, ms, conceded };
}
const train = fs.readdirSync(DIR).find((f) => f.endsWith("-train.conllu")), trained = S.load("admission").entry;
const held = goldDocs(path.join(DIR, train)).map((d, n) => ({ d, n })).filter(({ n }) => trained.heldOut.includes(n));
if (trained.train !== train || held.some(({ n }) => !heldOut(n))) throw new Error("the saved habits were not learned with this split");
const heldFile = path.join(OUT, `${path.basename(DIR)}.heldout.gold.conllu`);
fs.writeFileSync(heldFile, held.flatMap(({ d }) => [...d.head, ...d.sents.flatMap((g) => [...g.lines, ""])]).join("\n") + "\n");
const dev = ONLY_HELD() ? null : goldLayers({ P, dir, corpus: DIR, split: "dev" });
// WHO_READ_DEBUG=<n>: read training document n (never a held-out one) as the "held out" set, to try the plumbing without reading the held-out documents
const DEBUG = process.env.WHO_READ_DEBUG, debugDocs = DEBUG === undefined ? null : goldDocs(path.join(DIR, train)).filter((_, n) => n === +DEBUG && !heldOut(n)).map((d) => ({ d }));
if (DEBUG !== undefined && !debugDocs.length) throw new Error("WHO_READ_DEBUG names a held-out document or none");
if (debugDocs) fs.writeFileSync(heldFile, debugDocs.flatMap(({ d }) => [...d.head, ...d.sents.flatMap((g) => [...g.lines, ""])]).join("\n") + "\n");
const SETS = [["held out", heldFile, (debugDocs ?? held).map(({ d }) => ({ gdoc: d, sentences: rowsOf(d) }))], ...(dev ? [["dev", dev.file, dev.docs.map((x) => ({ gdoc: x.gdoc, sentences: x.L.sentences, logged: x.L.mentions }))]] : [])];
const results = {}, report = {};
// per plural third-person pronoun: is the chain Penelope holds for it one that reaches a mention of its own gold being? (the measure of experiments/number-rec/PREREG.md)
function pronounsOf({ doc, ms, L, pointer, ent, conceded }) {
  const by = new Map(ms.map((m) => [m.entry, m])), out = [];
  const step = (e) => { const x = pointer instanceof Map ? pointer.get(e) : pointer[e]; return x && typeof x === "object" ? x.to ?? x.entry ?? null : x ?? null; };
  const sing = new Set(); for (const m of ms) if (m.written && m.upos === "PROPN" && ent.has(m.entry) && m.number === "Sing") sing.add(ent.get(m.entry)); // the gold being has a name the reader marks singular, as the parser marked it (before any concession)
  for (const m of ms) {
    if (!m.written || m.upos !== "PRON" || m.person === "1" || m.person === "2" || !ent.has(m.entry) || !/^(they|them|their|theirs|he|him|his|she|her|hers|it|its)$/i.test(m.form)) continue; // regex-ok: the third-person pronoun forms the measure counts
    const g = ent.get(m.entry); let x = step(m.entry), k = 0, right = false;
    while (x && k++ < 400) { if (ent.get(x) === g) { right = true; break; } x = step(x); }
    out.push({ doc, order: m.order, entry: m.entry, form: m.form, plural: m.number === "Plur" && /^(they|them|their|theirs)$/i.test(m.form), gold: g, target: sing.has(g), right }); // regex-ok: pronoun forms
  }
  out.push({ doc, conceded: [...conceded].map(([name, c]) => ({ name, def: c.def.order, rec: c.rec.order, gold: [...new Set(ms.filter((x) => x.word === name && ent.has(x.entry)).map((x) => ent.get(x.entry)))], pluralInGold: ms.some((x) => x.written && x.upos === "PRON" && x.number === "Plur" && ent.has(x.entry) && ms.some((y) => y.word === name && ent.get(y.entry) === ent.get(x.entry))) })) });
  return out;
}
for (const [set, gold, docs] of SETS.filter(([set]) => !ONLY || set === ONLY)) {
  console.log(`${path.basename(DIR)} ${set}: ${docs.length} documents, ${docs.reduce((s, x) => s + x.sentences.length, 0)} sentences`);
  for (const [arm, name, safe, fromLog, rec] of ARMS.filter((x) => learnedArms.includes(x[1]))) {
    if (fromLog && !docs[0].logged) continue;
    const lines = [], written = []; let found = 0, made = 0, marked = 0;
    docs.forEach(({ gdoc, sentences, logged }, index) => {
      const { L, pointer, ms: held, conceded } = read(sentences, gdoc, index, name, safe, fromLog ? logged : null, rec), heads = goldHeads(gdoc), { tokenOf, ent } = goldOfMentions(gdoc, L);
      if (process.env.NUMBER_REC_REPORT && safe && !fromLog) (report[`${set}|${arm}`] ??= []).push(...pronounsOf({ doc: gdoc.head[0], ms: held, L, pointer, ent, conceded }));
      const hit = new Set([...tokenOf.values()].filter((k) => heads.has(k))); found += hit.size; made += L.mentions.length; marked += heads.size;
      lines.push(...sysLines(gdoc, index, L, [...pointer]));
      written.push(...sysLines(gdoc, index, { sentences, mentions: L.mentions.filter((m) => m.kind === "written") }, [...pointer]));
    });
    const stem = path.join(OUT, `${path.basename(DIR)}.${set.replace(" ", "")}.${arm.replaceAll(" ", "_")}`);
    const noScore = !!process.env.WHO_READ_NO_CONLL, r = { found, made, marked, all: noScore ? null : conll(gold, lines, `${stem}.conllu`, python), written: noScore ? null : conll(gold, written, `${stem}.written.conllu`, python) }; // WHO_READ_NO_CONLL: the stand-in scorer needs scipy; not run
    (results[set] ??= {})[arm] = r;
    console.log(`  ${arm.padEnd(24)} CoNLL ${r.all?.toFixed(2) ?? 'not run'} | written only ${r.written?.toFixed(2) ?? 'not run'} | mentions: ${(100 * found / marked).toFixed(1)}% of marked found (${found}/${marked}), ${(100 * found / made).toFixed(1)}% of its own marked (${found}/${made})`);
  }
}
if (process.env.NUMBER_REC_REPORT) fs.writeFileSync(process.env.NUMBER_REC_REPORT, JSON.stringify({ report }, null, 1));
const ev = P.open("reading", { dir, writer: "panini.eval" });
P.weave(ev, { cell: "EVA·Figure", kind: "panini.measure", addr: `measure:who-saved:${path.basename(DIR)}`, body: { at: new Date().toISOString(), layer: "coreference", arm: "saved-habits", exploratory: true, habits: S.manifest().map(({ habit, sha256, status }) => ({ habit, sha256, status })), results } });
process.exit(0);
