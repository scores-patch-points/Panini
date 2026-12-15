// eval/reading-baseline/frozen/worker.mjs: reads one language's fixtures through every door the move touches and writes what came out, one JSON file per fixture and probe.
// Run by run.mjs in its own process with an empty HOME and no network (nonet.mjs). argv: <workspace> <outDir> <jobs.json>
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { stable } from "./stable.mjs";

const [ws, outDir, jobsFile] = process.argv.slice(2);
const jobs = JSON.parse(fs.readFileSync(jobsFile, "utf8"));
const at = (rel) => pathToFileURL(path.join(ws, rel)).href;
const load = (rel) => import(at(rel));
const door = process.env.FREEZE_DOOR || "Zenodotus/native/reading.js";

const R = await load(door);
const clauses = await load("janus/native/organs/clauses.mjs");
const say = await load("penelope/organs/say-eot.mjs");
const perceive = await load("khora/spine/perceive.mjs");
const beings = await load("khora/spine/beings.mjs");
const sig = await load("khora/spine/sig.mjs");

const places = [[fs.realpathSync(ws), "<ws>"], [ws, "<ws>"], [process.env.HOME, "<home>"]];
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
    return { sentences: sig.sentencesOf(text, language), words: sig.wordsOf(text, language), rows: sentences, beings: beings.beingsOf(sentences) };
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
