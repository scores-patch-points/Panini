// eval/reading-baseline/frozen/worker.mjs: reads one language's fixtures through every door the move touches and writes what came out, one JSON file per fixture and probe.
// Run by run.mjs in its own process with an empty HOME and no network (nonet.mjs). argv: <outDir> <jobs.json>; this checkout, the library's texts and the log library are named in the environment.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { stable } from "./stable.mjs";

const [outDir, jobsFile, how] = process.argv.slice(2), degraded = how === "--degraded" ? { allowDegraded: true } : {}; // read with no dictionary, on purpose
const jobs = JSON.parse(fs.readFileSync(jobsFile, "utf8"));

const R = await import("../../../reader/reading.js"); // the reader is this repository's own
const cutter = await import("../../../reader/adapters/text/ud-tokenizer.js");
const { tablesOnLog } = await import("../../../chain/saying-read.mjs");
// WHAT THE OTHER PARTS MAKE OF THE SAME READ (owner, 2026-12-25: "repos should never call each other and all just write to an instances shared pharos"): each read goes on a log of this run as
// `panini.frozen_read` (what the read holds: its records and its parse, the text cut into sentences and words, and which outputs are wanted). Janus, khora and Penelope each answer with a step of
// their own (`<part>.frozen_probe`), started by the hub (elinor frozen.mjs); run.mjs --gather takes their answers off the log.
const P = await import(process.env.PHAROS_LIB), log = P.open("khora", { dir: path.join(outDir, "..", "log"), writer: "panini", members: false }), KIND = "panini.frozen_read", OTHERS = ["claims", "spine", "say"];
if (!P.hasKind(log, KIND)) P.weave(log, { cell: "DEF·Figure", kind: "kind", addr: `kind:${KIND}`, body: { name: KIND, cell: "INS·Figure" } });
tablesOnLog({ P, dir: path.join(outDir, "..", "log") });
const blob = (x) => P.putBlob(log, Buffer.from(JSON.stringify(x)));

// a checkout's own path is written as <ws>/<repo>, so the outputs do not depend on where each one sits
const places = [...Object.entries({ Panini: "PANINI_HOME", Zenodotus: "ZENODOTUS_HOME" }).flatMap(([repo, name]) => [[fs.realpathSync(process.env[name]), `<ws>/${repo}`], [process.env[name], `<ws>/${repo}`]]), [process.env.HOME, "<home>"]];
const write = (id, probe, value) => fs.writeFileSync(path.join(outDir, `${id}.${probe}.json`), stable(value, places));
const threw = (e) => ({ threw: e?.name ?? "Error", code: e?.code ?? null, message: String(e?.message ?? e) });
/** a probe that throws is frozen as its error: a move must not turn a refusal into an answer, or the reverse */
const probe = async (id, name, fn) => {
  let value;
  try { value = await fn(); } catch (e) { value = threw(e); }
  write(id, name, value);
  return value;
};

for (const job of jobs) {
  const { id, language, text, probes } = job;
  const started = Date.now();
  let entry = null;
  if (probes.includes("read")) entry = await probe(id, "read", () => R.readDocument(text, { language, lexicon: false, rows: true, ...degraded }));
  const wanted = probes.filter((p) => OTHERS.includes(p));
  if (wanted.length) {
    let cut; try { cut = { sentences: cutter.sentences(text), words: cutter.tokenize(text) }; } catch (e) { cut = { threw: threw(e) }; }
    P.weave(log, { cell: "INS·Figure", kind: KIND, addr: `frozen:${id}`, body: { id, language, wanted, records: blob(entry?.eot ?? []), parse: blob(entry?.parse ?? []), cut: blob(cut) } });
  }
  if (probes.includes("detect")) await probe(id, "detect", () => R.placeLanguage(text.slice(0, 300)));
  if (probes.includes("detected-read")) await probe(id, "detected-read", () => R.readDocument(text, { lexicon: false, ...degraded }));
  if (probes.includes("door")) await probe(id, "door", () => R.readForDoor(text, { language, lexicon: false, ...degraded }));
  if (probes.includes("weft")) await probe(id, "weft", () => R.readToWeft(text, { language, ...degraded }));
  if (probes.includes("message"))
    await probe(id, "message", async () => { const out = []; for (const line of text.split("\n").filter(Boolean)) out.push(await R.readerFor(line.toLowerCase())); return out; });
  process.stderr.write(`done ${id} ${((Date.now() - started) / 1000).toFixed(1)}s\n`);
}
process.exit(0);
