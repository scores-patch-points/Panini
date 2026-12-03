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
const [DIR] = process.argv.slice(2);
const O = await organs(DIR), S = store(O.need("PANINI_HABITS_DIR"), DIR), python = O.need("SCORE_PYTHON");
const { resolvePronounsByPresence } = await O.load("READER_HOME", "native/adapters/text/pronouns.js");
const { PRONOUN_PRESENCE_DEFAULT: D } = await O.load("READER_HOME", "native/adapters/text/pronoun-presence-chosen.js");
const dials = { window: D.window, boost: D.boost, feed: D.feed, floor: D.floor, margin: D.margin };
const P = await O.load("PHAROS_REPO", "lib/pharos.mjs"), dir = O.need("KHORA_READING_LOG");
const OUT = process.env.OUT_DIR ?? path.join(tmpdir(), "who-read"); fs.mkdirSync(OUT, { recursive: true });
const H = habit({ ...O.habitOrgans, stem: O.stem });
const R = reports({ describe: H.describe, karakaRows: O.habitOrgans.karakaRows, stem: O.stem, quotations });
// everything the reading knows beyond the organs comes from here
const admit = admission(O.beingsOf).load(S.load("admission").value);
const verbs = new Set(S.load("reporting").value.verbs), kinds = S.load("kinds").value, known = { types: new Map(kinds.types), genders: new Map(kinds.genders) };
const names = O.english ? apertiumNames(O.need("APERTIUM_ENG_DIX")) : new Map();
const rankers = Object.fromEntries(["khora", "hand", "learned"].map((a) => { const v = S.load(`ranker-${a}`).value; return [a, { reach: v.reach, models: Object.fromEntries(O.WHO.map((w) => [w, H.load({ ...v.models[w], K: v.K })])) }]; }));
const plain = (list, tag, sentences) => { const rows = new Map(sentences.map((s) => [s.order, new Map(s.rows.map((r) => [r.id, r]))])); return list.map((m, k) => { const r = rows.get(m.order).get(m.id); return { entry: `${tag}:${k}`, order: m.order, row: String(m.id), kind: m.kind, person: m.person, number: m.number, gender: m.gender, ...(r?.end != null ? { start: r.start, end: r.end } : {}) }; }); };
const { wideBeings } = handRule(O.beingsOf);
const ADMIT = { khora: (s, tag) => plain(O.beingsOf(s).mentions, tag, s), hand: (s, tag) => plain(wideBeings(s).mentions, tag, s), learned: (s, tag) => admit.admit(s, tag) };
// "as the log holds" takes khora's mentions as they stand on the log (dev only): what the running reading admitted, read with the learned ranker
const ARMS = [["khora admission", "khora", false], ["hand rule", "hand", false], ["learned admission", "learned", false], ["learned + safe sieves", "learned", true], ["as the log holds", "learned", false, true]];
function read(sentences, gdoc, index, name, safe, logged) {
  const { reach, models } = rankers[name], L = { sentences, mentions: logged ?? ADMIT[name](sentences, index) };
  const { links } = O.linksOf(L, { resolve: resolvePronounsByPresence, dials });
  const offered = Object.fromEntries(O.WHO.map((w) => [w, O.offersOf(L, { reach, who: w })])), whoOf = new Map(Object.entries(offered).flatMap(([w, list]) => list.map((o) => [o.from, w])));
  const given = new Map(links.filter((l) => l.type === "same-lemma").map((l) => [l.from, l.to])), taken = new Set();
  const ms = H.describe(L, { roles: "karaka" });
  if (safe) {
    const floored = H.describe(L, { roles: "karaka", floors: { held: (x, m) => R.floorsFor(x, m, verbs, O.habitOrgans.floorsOf) } });
    const out = sieves({ mentions: floored, layer: L, passes: [1, 2, 5], knowledge: { names, ...known, speakers: givenSpeakers(gdoc), quotes: quotations(L), quoteSpeakers: R.quoteSpeakers(L, H.describe(L), verbs) } });
    const last = new Map(); for (const m of out.mentions) { if (m.predicative) continue; const root = out.root.get(m.entry); if (last.has(root)) { given.set(m.entry, last.get(root)); taken.add(m.entry); } last.set(root, m.entry); }
  }
  const offers = new Map(O.WHO.flatMap((w) => offered[w].filter((o) => o.candidates.length && !taken.has(o.from)).map((o) => [o.from, o.candidates.map((c) => c.to)])));
  for (const from of offers.keys()) if (!taken.has(from)) given.delete(from);
  const pointer = O.holdBeings({ order: ms, offers, given, score: (a, c, b) => models[whoOf.get(a.entry)](a, c, b), rank: (a) => O.RANK[whoOf.get(a.entry)] }).revised.pointer;
  return { L, pointer };
}
const train = fs.readdirSync(DIR).find((f) => f.endsWith("-train.conllu")), trained = S.load("admission").entry;
const held = goldDocs(path.join(DIR, train)).map((d, n) => ({ d, n })).filter(({ n }) => trained.heldOut.includes(n));
if (trained.train !== train || held.some(({ n }) => !heldOut(n))) throw new Error("the saved habits were not learned with this split");
const heldFile = path.join(OUT, `${path.basename(DIR)}.heldout.gold.conllu`);
fs.writeFileSync(heldFile, held.flatMap(({ d }) => [...d.head, ...d.sents.flatMap((g) => [...g.lines, ""])]).join("\n") + "\n");
const dev = goldLayers({ P, dir, corpus: DIR, split: "dev" });
const SETS = [["held out", heldFile, held.map(({ d }) => ({ gdoc: d, sentences: rowsOf(d) }))], ["dev", dev.file, dev.docs.map((x) => ({ gdoc: x.gdoc, sentences: x.L.sentences, logged: x.L.mentions }))]];
const results = {};
for (const [set, gold, docs] of SETS) {
  console.log(`${path.basename(DIR)} ${set}: ${docs.length} documents, ${docs.reduce((s, x) => s + x.sentences.length, 0)} sentences`);
  for (const [arm, name, safe, fromLog] of ARMS) {
    if (fromLog && !docs[0].logged) continue;
    const lines = [], written = []; let found = 0, made = 0, marked = 0;
    docs.forEach(({ gdoc, sentences, logged }, index) => {
      const { L, pointer } = read(sentences, gdoc, index, name, safe, fromLog ? logged : null), heads = goldHeads(gdoc), { tokenOf } = goldOfMentions(gdoc, L);
      const hit = new Set([...tokenOf.values()].filter((k) => heads.has(k))); found += hit.size; made += L.mentions.length; marked += heads.size;
      lines.push(...sysLines(gdoc, index, L, [...pointer]));
      written.push(...sysLines(gdoc, index, { sentences, mentions: L.mentions.filter((m) => m.kind === "written") }, [...pointer]));
    });
    const stem = path.join(OUT, `${path.basename(DIR)}.${set.replace(" ", "")}.${arm.replaceAll(" ", "_")}`);
    const r = { found, made, marked, all: conll(gold, lines, `${stem}.conllu`, python), written: conll(gold, written, `${stem}.written.conllu`, python) };
    (results[set] ??= {})[arm] = r;
    console.log(`  ${arm.padEnd(24)} CoNLL ${r.all.toFixed(2)} | written only ${r.written.toFixed(2)} | mentions: ${(100 * found / marked).toFixed(1)}% of marked found (${found}/${marked}), ${(100 * found / made).toFixed(1)}% of its own marked (${found}/${made})`);
  }
}
const ev = P.open("reading", { dir, writer: "panini.eval" });
P.weave(ev, { cell: "EVA·Figure", kind: "panini.measure", addr: `measure:who-saved:${path.basename(DIR)}`, body: { at: new Date().toISOString(), layer: "coreference", arm: "saved-habits", exploratory: true, habits: S.manifest().map(({ habit, sha256, status }) => ({ habit, sha256, status })), results } });
process.exit(0);
