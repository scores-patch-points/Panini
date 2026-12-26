// eval/reading-baseline/frozen/worker.mjs: reads one language's fixtures through every door the move touches and writes what came out, one JSON file per fixture and probe.
// Run by run.mjs in its own process with an empty HOME and no network (nonet.mjs). argv: <outDir> <jobs.json>; each checkout is named in the environment.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { stable } from "./stable.mjs";

const [outDir, jobsFile] = process.argv.slice(2);
const jobs = JSON.parse(fs.readFileSync(jobsFile, "utf8"));
const GIVEN = { janus: "JANUS_HOME", penelope: "PENELOPE_HOME", khora: "KHORA_HOME" };
const at = (rel) => { const [repo, ...rest] = rel.split("/"); return pathToFileURL(path.join(process.env[GIVEN[repo]], ...rest)).href; };
const load = (rel) => import(at(rel));

const R = await import("../../../reader/reading.js"); // the reader is this repository's own
const clauses = await load("janus/native/organs/clauses.mjs");
// penelope takes the reader's kernel as a kit (her organs/outside.mjs). This harness is what puts the checkouts together, so it writes the kit.
const kit = path.join(process.env.HOME, "penelope-kit.mjs");
fs.writeFileSync(kit, [["eotRich", "reader/kernel/eot-rich.js"], ["eotRealize", "reader/kernel/eot-realize.js"], ["priorSource", "reader/the-fold/prior-source.mjs"]].map(([name, file]) => `export * as ${name} from ${JSON.stringify(new URL(`../../../${file}`, import.meta.url).href)};`).join("\n"));
process.env.PENELOPE_KIT = kit;
const say = await load("penelope/organs/say-eot.mjs");
const perceive = await load("khora/spine/perceive.mjs");
const beings = await load("khora/spine/beings.mjs");
const sig = await load("khora/spine/sig.mjs");
const cutter = await import("../../../reader/adapters/text/ud-tokenizer.js"); // the organs khora's spine is handed

// a checkout's own path is written as <ws>/<repo>, so the outputs do not depend on where each one sits
const places = [...Object.entries({ Panini: "PANINI_HOME", Zenodotus: "ZENODOTUS_HOME", ...GIVEN }).flatMap(([repo, name]) => [[fs.realpathSync(process.env[name]), `<ws>/${repo}`], [process.env[name], `<ws>/${repo}`]]), [process.env.HOME, "<home>"]];
const write = (id, probe, value) => fs.writeFileSync(path.join(outDir, `${id}.${probe}.json`), stable(value, places));
/** a probe that throws is frozen as its error: a move must not turn a refusal into an answer, or the reverse */
const probe = async (id, name, fn) => {
  let value;
  try { value = await fn(); } catch (e) { value = { threw: e?.name ?? "Error", code: e?.code ?? null, message: String(e?.message ?? e) }; }
  write(id, name, value);
  return value;
};

for (const job of jobs) {
  const { id, language, text, probes } = job;
  const started = Date.now();
  let entry = null;
  if (probes.includes("read")) entry = await probe(id, "read", () => R.readDocument(text, { language, lexicon: false, rows: true }));
  const eot = entry?.eot ?? [], parsed = entry?.parse ?? [];
  if (probes.includes("claims"))
    await probe(id, "claims", () => eot.map((r) => clauses.clausesOf(r.meaning, r.language).map((c) => ({ ...c, identity: c.identity }))));
  if (probes.includes("spine")) await probe(id, "spine", () => {
    const sentences = eot.map((r, order) => ({ order, rows: perceive.rowsFromEot(r) }));
    return { sentences: sig.sentencesOf(text, language, cutter), words: sig.wordsOf(text, language, cutter), rows: sentences, beings: beings.beingsOf(sentences) };
  });
  if (probes.includes("say")) await probe(id, "say", async () => {
    const code = entry?.eot?.[0]?.language ?? language, W = await say.loadWriter(code), out = [];
    if (W.gap) return { gap: W.gap };
    for (const s of parsed) {
      if (!s.rows?.length) continue;
      try { out.push(await say.write(await say.recordOf(s.rows, { text: s.text, language: code }), W)); }
      catch (e) { out.push({ threw: e?.name ?? "Error", message: String(e?.message ?? e) }); }
    }
    return out;
  });
  if (probes.includes("detect")) await probe(id, "detect", () => R.placeLanguage(text.slice(0, 300)));
  if (probes.includes("detected-read")) await probe(id, "detected-read", () => R.readDocument(text, { lexicon: false }));
  if (probes.includes("door")) await probe(id, "door", () => R.readForDoor(text, { language, lexicon: false }));
  if (probes.includes("weft")) await probe(id, "weft", () => R.readToWeft(text, { language }));
  if (probes.includes("message"))
    await probe(id, "message", async () => { const out = []; for (const line of text.split("\n").filter(Boolean)) out.push(await R.readerFor(line.toLowerCase())); return out; });
  process.stderr.write(`done ${id} ${((Date.now() - started) / 1000).toFixed(1)}s\n`);
}
process.exit(0);
