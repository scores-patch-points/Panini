// second-run.mjs ARM GFP GOLD OUT — one arm of the second-texts comparison. ARM: C0 (habits as given), C1 (same, run with WHO_CANDIDATE_CLASS=1 and the class habits), N1 (C0 + number-rec).
// env: PANINI_HOME (this repo), PANINI_HABITS_DIR, and the usual PENELOPE_HOME, KHORA_HOME, JANUS_HOME, KHORA_PRIORS_DIR, PHAROS_LIB inputs of the reading harness.
import fs from "node:fs";
process.env.COREF_FIX = "";
const [ARM, GFP, GOLD, OUT] = process.argv.slice(2);
const { read, headOf } = await import("./who-lib.mjs");
const { numberRec, release } = await import(process.env.PANINI_HOME + "/scripts/number-rec.mjs");
const sents = JSON.parse(fs.readFileSync(GFP)), gold = JSON.parse(fs.readFileSync(GOLD)), conceded = [];
const out = read(sents.map((s) => ({ text: s.text, speaker: s.speaker })), { before: (C) => {
  if (ARM !== "N1") return;
  const score = (a, c, b) => C.ranker.models[C.whoOf.get(a.entry)](a, c, b), rank = (a) => C.O.RANK[C.whoOf.get(a.entry)];
  const r = numberRec({ order: C.ms, offers: C.offers, anaphors: new Set(C.ms.filter((m) => m.number === "Plur" && C.offers.has(m.entry) && C.whoOf.get(m.entry) === "third").map((m) => m.entry)), score,
    hold: ({ order, offers, score: sc }) => C.O.holdBeings({ order, offers, given: C.given, score: sc, revise: false, rank }).first.pointer });
  for (const [name, c] of r.conceded) conceded.push({ name, def: c.def.order, rec: c.rec.order });
  const rel = release(C.ms, r.conceded); for (let i = 0; i < rel.length; i++) C.ms[i].number = rel[i].number;
} });
const by = new Map(out.mentions.map((m) => [m.entry, m]));
const answers = gold.map((g) => { const m = out.mentions.find((x) => x.order === g.sentence && x.at === g.at && x.kind === "written"), h = m && headOf(by, m); return { sentence: g.sentence, at: g.at, head: h ? { sentence: h.order, at: h.at } : null }; });
fs.writeFileSync(OUT, JSON.stringify(answers));
console.log(`${ARM}: ${answers.length} targets, ${answers.filter((a) => a.head).length} with a head; concessions ${JSON.stringify(conceded)}`);
