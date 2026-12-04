// act-eval.mjs <corefud-data-dir> — WHO IS WHO BY ACTIVATION (ACT-R's retrieval rule: Anderson; Lewis & Vasishth 2005), handed to the learned ranker
// as clues. A candidate's activation = base level (how recently and how often its being was mentioned: ln of the sum of distance^-d over its
// mentions) + spreading activation from the anaphor's cues (its sex, and its role, parallel with the candidate's), each cue spreading
// (ln N - ln fan)/n, where fan = how many earlier mentions match the cue and N = how many earlier mentions there are (so S is the pool's own size,
// not a typed constant). TYPED: d = 0.5, ACT-R's standard decay, declared and not measured here. Rank of the candidate among the earlier beings is
// the clue; the ranker learns its weight. Copy of word-knowledge-eval.mjs with an "act" arm. EXPLORATORY.
// (original header follows)
// word-knowledge-eval.mjs <corefud-data-dir> — DOES KNOWING WHO CAN BE "SHE" HELP, WHEN THE RANKER WEIGHS IT ITSELF? EXPLORATORY.
// Traced 2026-12-03: "Maria Lopez chairs the city council ... She signed" joined She to "council": the parser's rows give a name or a noun no Gender, so
// the ranker's agreement clue read "unmarked" for both. What a name or a noun can be is not in the sentence; it has givers. Their say is handed to the
// ranker as CLUES, each giver apart, and the weights are learned (none typed, nothing filtered):
//   ap    apertium's English dictionary: a proper name's sex and kind (GPL, read where it lies)
//   wk    Zenodotus's given-name dictionary, from English Wiktionary (CC BY-SA 4.0): masculine, feminine, both, or silent
//   rd    what text read before has called it (proform-table.mjs over the local corpus, through the reader's own pro-form tally and sign test); the one
//         giver that speaks for common nouns the corpus never marked
//   hl    the hyperlexicon's local giver: what EVERY dictionary sense of a noun says it is, and one step further (lexicon-heads.mjs); each head noun a clue
//   gum   the training half of the corpus: which kind and sex a head lemma has most often named (CROSS-FITTED: a training document is never described
//         by what its own half taught)
// Two arms, same split, admission and learner as who-learn.mjs: the ranker as it is, and the ranker with these clues for third-person anaphors.
// Scored on the training documents held out of learning (gold trees) and on dev as khora's layer on the log has it (reused). Nothing is saved.
// env: as who-read.mjs (without PANINI_HABITS_DIR), and ZENODOTUS (for the given-name dictionary).
import fs from "node:fs"; import path from "node:path"; import { tmpdir } from "node:os";
import { goldDocs, goldLayers, goldHeads, goldOfMentions } from "./gold-layer.mjs";
import { habit } from "./coref-habit.mjs";
import { admission } from "./admission.mjs";
import { apertiumNames, corpusKnowledge } from "./lists.mjs";
import { sysLines, conll } from "./sys-conllu.mjs";
import { organs, rowsOf, heldOut } from "./who-common.mjs";
import { lexiconHeads } from "./lexicon-heads.mjs";
const [DIR] = process.argv.slice(2);
const O = await organs(DIR), python = O.need("SCORE_PYTHON");
if (!O.english) throw new Error("the givers read here are English; another language is a typed gap");
const { resolvePronounsByPresence } = await O.load("READER_HOME", "native/adapters/text/pronouns.js");
const { PRONOUN_PRESENCE_DEFAULT: D } = await O.load("READER_HOME", "native/adapters/text/pronoun-presence-chosen.js");
const dials = { window: D.window, boost: D.boost, feed: D.feed, floor: D.floor, margin: D.margin };
const P = await O.load("PHAROS_REPO", "lib/pharos.mjs"), dir = O.need("KHORA_READING_LOG");
const OUT = process.env.OUT_DIR ?? path.join(tmpdir(), "word-knowledge"); fs.mkdirSync(OUT, { recursive: true });
const H = habit({ ...O.habitOrgans, stem: O.stem });

const train = fs.readdirSync(DIR).find((f) => f.endsWith("-train.conllu"));
const all = goldDocs(path.join(DIR, train)), learning = all.map((d, n) => ({ d, n })).filter(({ n }) => !heldOut(n));
const layers = learning.map(({ d, n }) => ({ d, n, sentences: rowsOf(d) }));
const A = admission(O.beingsOf), full = A.learn(layers), halves = [0, 1].map((h) => A.learn(layers.filter((x, i) => i % 2 !== h)));

const names = apertiumNames(O.need("APERTIUM_ENG_DIX"));
const dictionary = JSON.parse(fs.readFileSync(path.join(O.need("ZENODOTUS"), "native/adapters/text/name-gender/dictionary-en.json"), "utf8")).words;
const known = corpusKnowledge(learning.map((x) => x.d)), crossed = [0, 1].map((h) => corpusKnowledge(learning.filter((x, i) => i % 2 !== h).map((x) => x.d)));
if (!process.env.PROFORMS) throw new Error("set PROFORMS to a table written by proform-table.mjs");
const { proformOf, proformKey } = await O.load("ZENODOTUS", "native/adapters/text/gender-from-corpus.js");
const proforms = JSON.parse(fs.readFileSync(process.env.PROFORMS, "utf8")).words, FEAT = { m: "Masc", f: "Fem", n: "Neut", x: "Plur" };
const lemmaOf = (m) => String(m.lemma ?? m.up?.[0]?.lemma ?? m.word);
/** what each giver says one mention's head can be: { "ap sex": "Fem", ... }; a silent giver is absent */
function say(m, K) {
  const out = {}, w = lemmaOf(m), named = m.upos === "PROPN", noun = named || m.upos === "NOUN"; if (!noun) return out;
  if (named) { const a = names.get(w) ?? names.get(m.form); if (a?.gender) out["ap sex"] = a.gender; if (a?.type) out["ap kind"] = a.type;
    const c = dictionary[w.toLowerCase()]; if (c && (c[0] || c[1])) out["wk sex"] = c[0] && c[1] ? "both" : c[0] ? "Masc" : "Fem"; }
  const t = proforms[proformKey({ upos: m.upos, form: m.form, lemma: w })]; if (t) { const d = proformOf({ classes: t }); if (d) out["rd sex"] = d.contested ? "both" : FEAT[d.cls]; }
  if (K.genders.get(w)) out["gum sex"] = K.genders.get(w);
  if (K.types.get(w)) out["gum kind"] = K.types.get(w);
  return out;
}
const SEX3 = ["ap sex", "wk sex", "gum sex"], KIND = ["ap kind", "gum kind"];
const knowledge = (knowledgeOfLayer, SEX) => ({
  prepare: (L, ms) => { const K = knowledgeOfLayer(L), full_ = new Map(ms.map((m) => [m.entry, m])); return { said: new Map(ms.map((m) => [m.entry, say(m, K)])), full: full_ }; },
  clues: (x, a, c) => {
    const s = x.said.get(c.b.entry) ?? {}, out = [], mine = a.gender ?? null, who = `${a.cls} ${mine ?? a.word.toLowerCase()}`;
    for (const k of SEX) { const v = s[k]; out.push(mine ? `G ${k} ${!v ? "silent" : v === "both" ? "both" : String(mine).includes(v) ? "agrees" : "disagrees"} ${c.b.upos}` : `G ${k} of ${who} ${v ?? "silent"}`); }
    for (const k of KIND) out.push(`G ${k} ${s[k] ?? "silent"} for ${who}`);
    // what the candidate's whole being has been said to be
    if (c.being && mine) for (const k of SEX) { let yes = 0, no = 0; for (const m of c.being) { const v = x.said.get(m.entry)?.[k]; if (v && v !== "both") String(mine).includes(v) ? yes++ : no++; } if (yes || no) out.push(`G being ${k} ${no ? (yes ? "mixed" : "all disagree") : "all agree"}`); }
    return out;
  },
  fresh: (x, a, cands) => (a.gender ? SEX.map((k) => `NEW G ${k} ${cands.some((c) => String(a.gender).includes(x.said.get(c.b.entry)?.[k] ?? "-")) ? "a mate" : "no mate"}`) : []),
});

const layersOf = layers.map((x, i) => { const L = { sentences: x.sentences, mentions: halves[i % 2].admit(x.sentences, x.n), half: i % 2 }; return { L, ...goldOfMentions(x.d, L) }; });
const reach = H.reachOf(layersOf);
const { loadGrammar } = await O.load("ZENODOTUS", "native/adapters/text/grammar-ud.js"), { splitSentences } = await O.load("ZENODOTUS", "native/adapters/text/spans.js");
const G = await loadGrammar("eng", { priors: O.need("ENG_PRIORS") });
const LEX = await lexiconHeads({ zenodotus: O.need("ZENODOTUS"), rowsOf: (t) => G.rowsOf(t) });
const wordOf = (r) => (r.upos === "NOUN" ? String(r.lemma ?? r.form).toLowerCase() : r.upos === "PROPN" ? String(r.form) : null);
const probes = process.env.PROBE ? JSON.parse(fs.readFileSync(process.env.PROBE, "utf8")).map((q) => ({ ...q, sentences: splitSentences(q.text).map((x, order) => ({ order, rows: G.rowsOf(x.text) })) })) : [];
/** every noun and name any arm may weigh is asked once, before anything is learned or read */
const heard = async (sentences) => LEX.ready(sentences.flatMap((x) => x.rows.map(wordOf)).filter(Boolean));
await heard(layers.flatMap((x) => x.sentences));
await heard(all.map((d, n) => ({ d, n })).filter(({ n }) => heldOut(n)).flatMap(({ d }) => rowsOf(d)));
await heard(goldLayers({ P, dir, corpus: DIR, split: "dev" }).docs.flatMap((x) => x.L.sentences));
await heard(probes.flatMap((q) => q.sentences));
console.log(`hyperlexicon asked: giver snapshot ${LEX.giver?.snapshot}`);
const wordSaid = (m) => { const w = wordOf({ upos: m.upos, form: m.form, lemma: lemmaOf(m) }); return w ? LEX.of(w) : null; };
const hyper = { prepare: (L, ms) => new Map(ms.map((m) => [m.entry, wordSaid(m)])),
  clues: (x, a, c) => {
    const who = a.gender ?? a.word.toLowerCase(), h = x.get(c.b.entry), out = [];
    if (!h) out.push(`W silent ${c.b.upos} for ${who}`);
    else { out.push(`W first ${h.first} for ${who}`); for (const k of h.all) out.push(`W says ${k} for ${who}`); for (const k of h.further) out.push(`W further ${k} for ${who}`); }
    if (c.being) for (const k of new Set(c.being.map((m) => x.get(m.entry)?.first).filter(Boolean))) out.push(`W being ${k} for ${who}`);
    return out;
  },
  fresh: () => [] };
const both = (p, q) => ({ prepare: (L, ms) => [p.prepare(L, ms), q.prepare(L, ms)], clues: (x, a, c) => p.clues(x[0], a, c).concat(q.clues(x[1], a, c)), fresh: (x, a, cs) => p.fresh(x[0], a, cs).concat(q.fresh(x[1], a, cs)) });
const givers = (L) => (L.half === undefined ? known : crossed[L.half]);
const DECAY = 0.5;   // TYPED (ACT-R's standard base-level decay)
const keyOf = (m) => (m.anaphor ? `e:${m.entry}` : `w:${String(m.word || m.form).toLowerCase()}`);
const activation = {
  prepare: (L, ms) => { const K = givers(L); return { said: new Map(ms.map((m) => [m.entry, say(m, K)])), ms, at: new Map(ms.map((m, i) => [m.entry, i])), memo: new Map() }; },
  ranks(x, a) {
    if (x.memo.has(a.entry)) return x.memo.get(a.entry);
    const before = x.ms.slice(0, x.at.get(a.entry)), beings = new Map();
    for (const m of before) (beings.get(keyOf(m)) ?? beings.set(keyOf(m), []).get(keyOf(m))).push(m);
    const sexOf = (ms) => new Set(ms.flatMap((m) => [m.gender, ...Object.values(x.said.get(m.entry) ?? {})]).filter(Boolean).map(String));
    const cues = [];
    if (a.gender && /Masc|Fem/.test(a.gender)) cues.push((ms) => [...sexOf(ms)].some((v) => v !== "both" && String(a.gender).includes(v)));   // regex-ok: a UD feature value
    if (a.role && a.role !== "-") cues.push((ms) => ms.some((m) => m.role === a.role));
    const N = beings.size, fan = cues.map((f) => [...beings.values()].filter(f).length);
    const A = new Map([...beings].map(([k, ms]) => {
      const base = Math.log(ms.reduce((s, m) => s + Math.pow(a.order - m.order + 1, -DECAY), 0));
      const spread = cues.reduce((s, f, j) => s + (f(ms) && fan[j] ? (Math.log(N) - Math.log(fan[j])) / cues.length : 0), 0);
      return [k, { A: base + spread, base, spread }];
    }));
    const order = [...A].sort((p, q) => q[1].A - p[1].A).map(([k]) => k), r = { A, order, base: [...A].sort((p, q) => q[1].base - p[1].base).map(([k]) => k) };
    x.memo.set(a.entry, r); return r;
  },
  clues(x, a, c) {
    const r = activation.ranks(x, a), k = keyOf(c.b), i = r.order.indexOf(k), j = r.base.indexOf(k), bucket = (n) => (n < 0 ? "none" : n === 0 ? "1" : n === 1 ? "2" : n < 4 ? "3-4" : "5+");
    return [`ACT rank ${bucket(i)}`, `ACT rank ${bucket(i)} ${a.cls}`, `ACT base rank ${bucket(j)}`];
  },
  fresh: () => [],
};
const extras = { act: activation };
const plainModels = Object.fromEntries(O.WHO.map((w) => [w, H.learn({ train: layersOf, reach, offersOf: O.offersOf, newChoice: true, beings: true, who: w, roles: "karaka", speech: w !== "noun", floors: null })]));
const third = (extra) => H.learn({ train: layersOf, reach, offersOf: O.offersOf, newChoice: true, beings: true, who: "third", roles: "karaka", speech: true, floors: null, extra });
const arms = { plain: plainModels, act: { ...plainModels, third: third(extras.act) } };

function read(sentences, name, index, logged) {
  const L = { sentences, mentions: logged ?? full.admit(sentences, index) }, models = arms[name];
  const { links } = O.linksOf(L, { resolve: resolvePronounsByPresence, dials });
  const offered = Object.fromEntries(O.WHO.map((w) => [w, O.offersOf(L, { reach, who: w })])), whoOf = new Map(Object.entries(offered).flatMap(([w, list]) => list.map((o) => [o.from, w])));
  const given = new Map(links.filter((l) => l.type === "same-lemma").map((l) => [l.from, l.to]));
  const ms = H.describe(L, { roles: "karaka" }), here = Object.fromEntries(O.WHO.map((w) => [w, models[w].on(L, ms)]));
  const offers = new Map(O.WHO.flatMap((w) => offered[w].filter((o) => o.candidates.length).map((o) => [o.from, o.candidates.map((c) => c.to)])));
  for (const from of offers.keys()) given.delete(from);
  const pointer = O.holdBeings({ order: ms, offers, given, score: (a, c, b) => here[whoOf.get(a.entry)](a, c, b), rank: (a) => O.RANK[whoOf.get(a.entry)] }).revised.pointer;
  return { L, pointer, ms, third: offered.third };
}
/** each third-person anaphor with a being in the gold: was it put with that being (a name or noun reached through the chain), or, first of its being, with nothing */
function judge({ ms, pointer, third }, ent) {
  const by = new Map(ms.map((m) => [m.entry, m])), at = new Map(ms.map((m, i) => [m.entry, i])), out = [];
  for (const { from } of third) {
    const e = ent.get(from); if (!e) continue;
    const earlier = ms.slice(0, at.get(from)).filter((m) => ent.get(m.entry) === e), to = pointer.get(from) ?? null; let ok;
    if (!earlier.length) ok = to === null; else if (!to) ok = false;
    else { const named = earlier.some((m) => m.named); let x = to; const seen = new Set(); while (!by.get(x).named && pointer.get(x) && !seen.has(x)) { seen.add(x); x = pointer.get(x); } ok = ent.get(x) === e && Boolean(by.get(x).named) === named; }
    out.push({ from, ok, sexed: Boolean(by.get(from).gender && /Masc|Fem/.test(by.get(from).gender)) }); // regex-ok: a UD feature value
  }
  return out;
}
// PROBE=<json of { id, text, pron: "word@sentence", want }>: short texts, parsed with our own GUM codec, read by both arms
if (probes.length) {
  for (const q of probes) {
    const sentences = q.sentences, [w, n] = q.pron.split("@"), got = {};
    for (const name of Object.keys(arms)) {
      const r = read(sentences, name, 0, null), form = (m) => sentences[m.order].rows.find((x) => String(x.id) === String(m.row))?.form, by = new Map(r.L.mentions.map((m) => [m.entry, m]));
      let x = r.L.mentions.find((m) => m.kind === "written" && m.order === +n - 1 && form(m) === w)?.entry; const seen = new Set(), path_ = [];
      while (x && r.pointer.get(x) && !seen.has(x)) { seen.add(x); x = r.pointer.get(x); const m = by.get(x); path_.push(`${form(m)}@${m.order + 1}`); }
      got[name] = path_;
    }
    const ok = (p) => (p.some((x) => q.want.split("|").includes(x.split("@")[0])) ? "right" : "WRONG");
    console.log(`${q.id.padEnd(13)} want ${q.want.padEnd(16)} ${Object.keys(arms).map((a) => `${a} ${ok(got[a])} [${got[a].join(" > ")}]`).join("   ")}`);
  }
}
const heldDocs = all.map((d, n) => ({ d, n })).filter(({ n }) => heldOut(n));
const heldFile = path.join(OUT, "heldout.gold.conllu"); fs.writeFileSync(heldFile, heldDocs.flatMap(({ d }) => [...d.head, ...d.sents.flatMap((g) => [...g.lines, ""])]).join("\n") + "\n");
const dev = goldLayers({ P, dir, corpus: DIR, split: "dev" });
const SETS = [["held out", heldFile, heldDocs.map(({ d }) => ({ gdoc: d, sentences: rowsOf(d) }))], ["dev", dev.file, dev.docs.map((x) => ({ gdoc: x.gdoc, sentences: x.L.sentences, logged: x.L.mentions }))]];
const results = {};
for (const [set, gold, docs] of SETS) {
  const calls = {};
  for (const name of Object.keys(arms)) {
    const lines = []; calls[name] = [];
    docs.forEach(({ gdoc, sentences, logged }, index) => { const r = read(sentences, name, index, logged); lines.push(...sysLines(gdoc, index, r.L, [...r.pointer])); calls[name].push(...judge(r, goldOfMentions(gdoc, r.L).ent)); });
    const c = calls[name], tally = (f) => `${c.filter((x) => f(x) && x.ok).length}/${c.filter(f).length}`;
    const r = { conll: conll(gold, lines, path.join(OUT, `${set.replace(" ", "")}.${name}.conllu`), python), third: tally(() => true), heShe: tally((x) => x.sexed) };
    (results[set] ??= {})[name] = r; console.log(`${set.padEnd(9)} ${name.padEnd(10)} CoNLL ${r.conll.toFixed(2)} | third person right ${r.third} | he/she right ${r.heShe}`);
  }
  for (const name of ["act"]) for (const [label, f] of [["he/she", (x) => x.sexed], ["other third", (x) => !x.sexed]]) {
    const won = calls[name].filter((x, i) => f(x) && x.ok && !calls.plain[i].ok).length, lost = calls[name].filter((x, i) => f(x) && !x.ok && calls.plain[i].ok).length;
    console.log(`          ${name}, ${label}: put right ${won}, put wrong ${lost}`); results[set][`${name} ${label}`] = { won, lost };
  }
}
if (process.env.STORY_SAVE) { const saved = arms.act.third.saved(); fs.writeFileSync(process.env.STORY_SAVE, JSON.stringify({ reach, saved })); }
const ev = P.open("reading", { dir, writer: "panini.eval" });
P.weave(ev, { cell: "EVA·Figure", kind: "panini.measure", addr: "measure:who-activation:eng", body: { at: new Date().toISOString(), layer: "coreference", arm: "act-r-activation-clues", giver: LEX.giver, exploratory: true, proforms: JSON.parse(fs.readFileSync(process.env.PROFORMS, "utf8")).provenance, results } });
process.exit(0);
