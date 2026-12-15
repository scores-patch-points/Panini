// chain.mjs — ONE STAGE PER PROCESS, AND THE LOG IS THE ONLY THING BETWEEN THEM. khora perceives a saying (INS), janus marks off its clauses from that entry (SEG),
// penelope proposes, tests and lands what is told from janus's entries (DEF, EVA, REC). Each stage takes up whatever in the log it has not yet answered, so a stage
// can run later, again, or after a restart. Nothing here reads or reasons: the three stages are the existing build stand-ins and Penelope's belief organ.
// usage: node chain/chain.mjs <logdir> govern | perceive <source> <iso639-3> "<text>" | relate | believe | show
// env: BUILD (folder holding observe.mjs, clauses.mjs, penelope/), ZENODOTUS (reader), PHAROS_REPO (a pharos with lib/commons.mjs), KHORA_PRIORS_DIR, FOLD_FEATCTX_DIR
import { join, resolve } from "node:path"; import { pathToFileURL } from "node:url";
import { penelopeKit } from "./penelope-kit.mjs";
const missing = ["BUILD", "ZENODOTUS", "PHAROS_REPO"].filter((k) => !process.env[k]); if (missing.length) { console.error(`refused: set ${missing.join(", ")}`); process.exit(2); }
process.env.PHAROS_LIB = pathToFileURL(join(process.env.PHAROS_REPO, "lib/pharos.mjs")).href;
penelopeKit(); // before penelope is loaded: she reads it at load
const [dirArg, stage, ...rest] = process.argv.slice(2); if (!dirArg || !stage) { console.error("usage: node chain/chain.mjs <logdir> govern|perceive|relate|believe|show"); process.exit(2); }
const dir = resolve(dirArg), B = (f) => import(pathToFileURL(join(process.env.BUILD, f)).href), P = await import(process.env.PHAROS_LIB), NAME = "beliefs";
const say = (x) => console.log(JSON.stringify(x));
if (stage === "govern") {
  // in a log of its own: each role's process proposes or assents under its own name. In a log other agents share, only they may assent.
  const rule = { name: "domains", may: { khora: ["Existence"], janus: ["Structure"], penelope: ["Interpretation"] }, ladder: ["refuse"] };
  const r = P.propose(P.open(NAME, { dir, writer: "khora" }), rule); for (const w of ["janus", "penelope"]) P.answer(P.open(NAME, { dir, writer: w }), "assent", r.id);
  say({ governed: true, rule: r.id.slice(0, 12) });
} else if (stage === "perceive") {
  const [source, language, text] = rest, { observe, openKhora } = await B("observe.mjs"), e = await observe(openKhora(dir, NAME), { source, text, language });
  say({ khora: "observation", id: e.id.slice(0, 12), source, sentences: e.body.records.length, gaps: e.body.gaps.map((g) => g.gap) });
} else if (stage === "relate") {
  const { segment, openJanus } = await B("clauses.mjs"), w = segment(openJanus(dir, NAME));
  say({ janus: "clauses", wrote: w.length, asserted: w.filter((e) => e.body.asserted).length, gaps: w.flatMap((e) => (e.body.gaps ?? []).map((g) => g.gap)) });
} else if (stage === "believe") {
  const { consider, openPenelope } = await B("penelope/organs/beliefs.mjs"), w = consider(openPenelope(dir, NAME));
  say({ penelope: "beliefs", wrote: w.length, changed: w.filter((e) => e.kind === "belief_state").map((e) => `${e.body.from} -> ${e.body.to}`) });
} else if (stage === "show") {
  const { belief, content, openPenelope } = await B("penelope/organs/beliefs.mjs"), h = openPenelope(dir, NAME), all = P.entries(h);
  const keys = [...new Set(all.filter((e) => e.kind === "belief_state").map((e) => e.body.key))];
  for (const k of keys) { const b = belief(h, k), m = content(h, k)?.meaning; say({ claim: (m?.nodes ?? []).map((n) => n.lemma).join(" "), state: b.state, history: b.history, sources: b.sources.map((s) => `${s.source}:${s.polarity}`) }); }
  const by = {}; for (const e of all) if (!["frame", "kind"].includes(e.kind)) by[`${e.by} ${e.kind} ${e.cell}`] = (by[`${e.by} ${e.kind} ${e.cell}`] ?? 0) + 1; say({ whoWrote: by, violations: all.filter((e) => e.kind === "commons.violation").length });
} else { console.error(`unknown stage ${stage}`); process.exit(2); }
