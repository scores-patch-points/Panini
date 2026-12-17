// who-learn.mjs <corefud-data-dir> — PANINI LEARNS WHAT THE WHO-IS-WHO READING NEEDS, ONCE, and keeps it:
//   admission     which words are mentions (admission.mjs)
//   reporting     which verbs report speech (reports.mjs)
//   kinds         which kind and sex a head lemma has most often named, where the corpus marks them (lists.mjs)
//   ranker-<a>    for each admission a (khora's rule, the trial hand rule, the learned one): the sentence reach, and the learned weights that
//                 weigh "this is that earlier mention" for third-person anaphors, first and second person, and nouns (coref-habit.mjs)
// from the corpus's training file, with every ninth document HELD OUT (typed: index % 9 == 4) so that who-read.mjs has text nothing was learned from.
// The learned admission that makes the ranker's training mentions is cross-fitted: each half of the documents is admitted by what the other half taught.
// env: PANINI_HABITS_DIR, PENELOPE_HOME, KHORA_HOME, JANUS_HOME, READER_HOME.
import fs from "node:fs"; import path from "node:path"; import { pathToFileURL } from "node:url";
import { goldDocs, goldOfMentions } from "./gold-layer.mjs";
import { habit } from "./coref-habit.mjs";
import { reports } from "./reports.mjs";
import { corpusKnowledge, quotations } from "./lists.mjs";
import { admission, handRule } from "./admission.mjs";
import { store } from "./habits-store.mjs";
import { organs, rowsOf, heldOut } from "./who-common.mjs";
import { rowsFrom } from "./rows-from.mjs";
const [DIR] = process.argv.slice(2);
const O = await organs(DIR), S = store(O.need("PANINI_HABITS_DIR"), DIR);
const train = fs.readdirSync(DIR).find((f) => f.endsWith("-train.conllu"));
const all = goldDocs(path.join(DIR, train)), learning = all.map((d, n) => ({ d, n })).filter(({ n }) => !heldOut(n));
const parsedBy = rowsFrom()?.name ?? null;
const meta = { train, heldOut: all.map((d, n) => n).filter(heldOut), parsedBy };
const layers = learning.map(({ d, n }) => ({ d, n, sentences: rowsOf(d) }));
const A = admission(O.beingsOf), full = A.learn(layers), halves = [0, 1].map((h) => A.learn(layers.filter((x, i) => i % 2 !== h)));
const kept = S.save("admission", full.saved(), { ...meta, code: O.stem, from: `the marked mention heads, over ${parsedBy ?? "the treebank's trees"}, with khora's participant rule as a clue` });
const khora = (sentences, tag) => O.beingsOf(sentences).mentions.map((m, k) => ({ entry: `${tag}:${k}`, order: m.order, row: String(m.id), kind: m.kind, person: m.person, number: m.number, gender: m.gender }));
const { wideBeings } = handRule(O.beingsOf);
const hand = (sentences, tag) => wideBeings(sentences).mentions.map((m, k) => ({ entry: `${tag}:${k}`, order: m.order, row: String(m.id), kind: m.kind, person: m.person, number: m.number, gender: m.gender }));
const ADMIT = { khora: (x) => khora(x.sentences, x.n), hand: (x) => hand(x.sentences, x.n), learned: (x, i) => halves[i % 2].admit(x.sentences, x.n) };
const H = habit({ ...O.habitOrgans, stem: O.stem });
const ARMS_ONLY = process.env.WHO_LEARN_ARMS?.split(","); // e.g. khora,learned: the hand-rule arm is skipped
for (const [name, admit] of Object.entries(ADMIT).filter(([n]) => !ARMS_ONLY || ARMS_ONLY.includes(n))) {
  const layersOf = layers.map((x, i) => { const L = { sentences: x.sentences, mentions: admit(x, i) }; return { L, ...goldOfMentions(x.d, L) }; });
  const reach = H.reachOf(layersOf);
  const models = {};
  for (const who of O.WHO) models[who] = H.learn({ train: layersOf, reach, offersOf: O.offersOf, newChoice: true, beings: true, who, roles: "karaka", speech: who !== "noun", floors: null });
  // the word counts are the same for the three: kept once
  const saved = Object.fromEntries(Object.entries(models).map(([who, m]) => [who, m.saved()])), K = saved[O.WHO[0]].K;
  for (const who of O.WHO) delete saved[who].K;
  // the learned ranker is good only over the admission it was learned with: it says which
  const e = S.save(`ranker-${name}`, { ...(name === "learned" ? { admission: kept.sha256 } : {}), reach, K, models: saved }, { ...meta, code: O.stem, from: `mentions marked as one, over ${name} admission` });
  console.log(`ranker-${name}: reach ${reach}; examples ${O.WHO.map((w) => `${w} ${models[w].trained}`).join(", ")}; ${(e.bytes / 1e6).toFixed(1)} MB`);
  if (name === "khora") {
    const R = reports({ describe: H.describe, karakaRows: O.habitOrgans.karakaRows, stem: O.stem, quotations }), verbs = R.learn(layersOf);
    S.save("reporting", { verbs: [...verbs], seen: [...verbs.seen] }, { ...meta, code: O.stem, from: "who the first and second persons under a verb are" });
    const known = corpusKnowledge(learning.map((x) => x.d));
    S.save("kinds", { types: [...known.types], genders: [...known.genders] }, { ...meta, code: O.stem, from: "marked entity types and the gender of pronouns marked as one with a head" });
    console.log(`reporting verbs ${verbs.size}; head kinds ${known.types.size}; head genders ${known.genders.size}`);
  }
}
for (const e of S.manifest()) console.log(`${e.habit.padEnd(16)} ${e.status.padEnd(10)} ${e.licence} ${e.bytes} bytes ${e.sha256.slice(0, 12)}`);
console.log(`saved in ${S.dir}; learned from ${learning.length} documents, held out ${meta.heldOut.length}`);
process.exit(0);
