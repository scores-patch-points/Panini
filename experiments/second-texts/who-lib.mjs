// Coreference by the suite's own pipeline, the full "learned + safe sieves" arm of Panini/scripts/who-read.mjs, run on new text:
//   Pāṇini parses (GUM codec) → khora admits the mentions → janus offers who each could be → Pāṇini's safe sieves join first (speaker, exact extent, strict head)
//   → Pāṇini's learned ranker weighs the rest → Penelope holds one antecedent per mention.
// Saved habits only; nothing is learned here and nothing is written to any shared log.
// PANINI_HOME must name a checkout no later than 0133c60: the who-is-who files loaded here moved to penelope (organs/who/) on 2026-12-26.
import fs from "node:fs"; import os from "node:os"; import path from "node:path"; import { pathToFileURL } from "node:url";
const H0 = os.homedir(), W = path.join(H0, "Downloads/workspace"), N = path.join(H0, "nexus");
const PANINI = process.env.PANINI_HOME ?? path.join(W, "Panini");
const env = { PENELOPE_HOME: path.join(W, "penelope"), KHORA_HOME: path.join(W, "khora"), JANUS_HOME: path.join(H0, "janus-main"),
  PANINI_HABITS_DIR: path.join(W, "panini-habits"), KHORA_PRIORS_DIR: path.join(N, "priors-data/janus"), FOLD_FEATCTX_DIR: path.join(PANINI, "tables"),
  APERTIUM_ENG_DIX: path.join(W, "apertium/apertium-eng/apertium-eng.eng.dix"), PHAROS_LIB: pathToFileURL(path.join(N, "pharos/lib/pharos.mjs")).href };
for (const [k, v] of Object.entries(env)) process.env[k] ??= v;
const load = (p) => import(pathToFileURL(path.join(PANINI, p)).href);
const P = await load("reader/adapters/text/ud-parser.js");
const { organs } = await load("scripts/who-common.mjs");
const { habit } = await load("scripts/coref-habit.mjs");
const { reports } = await load("scripts/reports.mjs");
const { sieves } = await load("scripts/sieves.mjs");
const { apertiumNames, givenSpeakers, quotations } = await load("scripts/lists.mjs");
const { admission } = await load("scripts/admission.mjs");
const { store } = await load("scripts/habits-store.mjs");
const { resolvePronounsByPresence } = await load("reader/adapters/text/pronouns.js");
const { PRONOUN_PRESENCE_DEFAULT: D } = await load("reader/adapters/text/pronoun-presence-chosen.js");
const DIR = "CorefUD_English-GUM";
const O = await organs(DIR), S = store(process.env.PANINI_HABITS_DIR, DIR);
const HB = habit({ ...O.habitOrgans, stem: O.stem });
const R = reports({ describe: HB.describe, karakaRows: O.habitOrgans.karakaRows, stem: O.stem, quotations });
const admit = admission(O.beingsOf).load(S.load("admission").value);
const verbs = new Set(S.load("reporting").value.verbs), kinds = S.load("kinds").value, known = { types: new Map(kinds.types), genders: new Map(kinds.genders) };
const names = apertiumNames(process.env.APERTIUM_ENG_DIX);
const v = S.load("ranker-learned").value;
const ranker = { reach: v.reach, models: Object.fromEntries(O.WHO.map((w) => [w, HB.load({ ...v.models[w], K: v.K })])) };
const parserFile = [path.join(H0, ".fold/ud-codecs/ud-parser-eng-english-gum.json.gz"), path.join(H0, ".fold/ud-parse-eval/gum/ud-parser-eng-english-gum.json.gz")].find((f) => fs.existsSync(f));
if (!parserFile) throw new Error("no GUM parser codec on this machine");
const model = await P.loadModelFile(parserFile);

// Three fixes for speech, each switchable (COREF_FIX=names,groups,kinds; default all) so each can be measured:
//   names   a proper name carries no singular/plural: a utility called NES is "they". Otherwise Penelope's number rule refuses it outright.
//   groups  the same for nouns WordNet files as a group (council, board).
//   kinds   "they" is only offered candidates that can be one: names, and nouns WordNet files as a person or a group. A shutoff cannot hold a meeting.
const FIX = new Set((process.env.COREF_FIX ?? "names,groups,kinds").split(",").filter(Boolean));
const NOUN_AGENTS = process.env.NOUN_AGENTS; if (!NOUN_AGENTS) throw new Error("set NOUN_AGENTS to noun-agents.json (the WordNet noun kinds; not held in this repo)");
const AG = JSON.parse(fs.readFileSync(NOUN_AGENTS)).kinds;
const isName = (r) => r.upos === "PROPN" || /^[A-Z]{2,}$/.test(r.form);
function loosen(rows) {
  for (const r of rows) {
    const group = r.upos === "NOUN" && (AG[String(r.lemma).toLowerCase()] ?? "").includes("g");
    if (((FIX.has("names") && isName(r)) || (FIX.has("groups") && group)) && r.feats && r.feats !== "_") r.feats = r.feats.split("|").filter((x) => !x.startsWith("Number=")).join("|") || "_";
  }
  return rows;
}
/** read([{ text, speaker }]) → { sentences, mentions: [{ entry, order, form, lemma, upos, person, number, at, to }] } where `to` is the antecedent Penelope holds. */
export function read(input, hook = {}) {
  const sentences = input.map(({ text: t }, order) => { let cursor = 0; const forms = P.tokenize(t).map((x) => (typeof x === "string" ? x : x.form ?? x.text));
    const rows = loosen(forms.length ? P.analyse(model, forms) : []);
    for (const r of rows) { const p = t.indexOf(r.form, cursor); if (p >= 0) { r.start = p; r.end = p + r.form.length; cursor = r.end; } }
    return { order, rows }; });
  const everyone = [...new Set(input.map((x) => x.speaker))];
  const gdoc = { sents: input.map((x) => ({ lines: [`# speaker = ${x.speaker}`, `# addressee = ${everyone.find((s) => s !== x.speaker) ?? ""}`] })) };
  const L = { sentences, mentions: admit.admit(sentences, "interview") };
  const dials = { window: D.window, boost: D.boost, feed: D.feed, floor: D.floor, margin: D.margin };
  const { links } = O.linksOf(L, { resolve: resolvePronounsByPresence, dials });
  const offered = Object.fromEntries(O.WHO.map((w) => [w, O.offersOf(L, { reach: ranker.reach, who: w })])), whoOf = new Map(Object.entries(offered).flatMap(([w, l]) => l.map((o) => [o.from, w])));
  const given = new Map(links.filter((l) => l.type === "same-lemma").map((l) => [l.from, l.to])), taken = new Set();
  const ms = HB.describe(L, { roles: "karaka" });
  const floored = HB.describe(L, { roles: "karaka", floors: { held: (x, m) => R.floorsFor(x, m, verbs, O.habitOrgans.floorsOf) } });
  const safe = sieves({ mentions: floored, layer: L, passes: [1, 2, 5], knowledge: { names, ...known, speakers: givenSpeakers(gdoc), quotes: quotations(L), quoteSpeakers: R.quoteSpeakers(L, HB.describe(L), verbs) } });
  const last = new Map();
  for (const m of safe.mentions) { if (m.predicative) continue; const root = safe.root.get(m.entry); if (last.has(root)) { given.set(m.entry, last.get(root)); taken.add(m.entry); } last.set(root, m.entry); }
  if (FIX.has("kinds")) {
    const info = new Map(L.mentions.map((m) => [m.entry, { m, r: sentences[m.order].rows.find((x) => String(x.id) === String(m.row)) }]));
    const they = (e) => /^(they|them|their|theirs)$/i.test(info.get(e)?.r?.form ?? "");
    const canBe = (e) => { const x = info.get(e); if (!x?.r || x.m.kind !== "written") return false; if (isName(x.r) || they(e)) return true; return x.r.upos === "NOUN" && !!AG[String(x.r.lemma).toLowerCase()]; };
    for (const o of offered.third) if (they(o.from)) { const ok = o.candidates.filter((c) => canBe(c.to)); if (ok.length) o.candidates = ok; }
    for (const [from, to] of given) if (they(from) && !canBe(to)) given.delete(from);
    for (const e of [...taken]) if (they(e) && !given.has(e)) taken.delete(e);
  }
  const offers = new Map(O.WHO.flatMap((w) => offered[w].filter((o) => o.candidates.length && !taken.has(o.from)).map((o) => [o.from, o.candidates.map((c) => c.to)])));
  for (const from of offers.keys()) if (!taken.has(from)) given.delete(from);
  hook.before?.({ resolvePronounsByPresence, dials, L, ms, offered, offers, given, taken, sentences, ranker, whoOf, O });
  const pointer = O.holdBeings({ order: ms, offers, given, score: (a, c, b) => ranker.models[whoOf.get(a.entry)](a, c, b), rank: (a) => O.RANK[whoOf.get(a.entry)] }).revised.pointer;
  const step = (e) => { const x = pointer instanceof Map ? pointer.get(e) : pointer[e]; return x && typeof x === "object" ? x.to ?? x.entry ?? null : x ?? null; };
  const mentions = L.mentions.map((m) => { const r = sentences[m.order].rows.find((x) => String(x.id) === String(m.row)) ?? {};
    const to = step(m.entry);
    return { entry: m.entry, order: m.order, kind: m.kind, form: r.form ?? "", lemma: String(r.lemma ?? "").toLowerCase(), upos: r.upos, person: m.person ?? null, number: m.number ?? null, at: r.start ?? null, to: to === m.entry ? null : to }; });
  return { sentences, mentions };
}
/** the nearest name or noun in the chain Penelope holds for this mention, or null */
export function headOf(byEntry, m) {
  let x = m;
  for (let k = 0; x && k < 80; k++) { if (x.kind === "written" && (x.upos === "NOUN" || x.upos === "PROPN")) return x; x = x.to != null ? byEntry.get(x.to) : null; }
  return null;
}
