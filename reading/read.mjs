// read.mjs — read a text by layer AND write the work to the shared pharos.   usage: node reading/read.mjs <iso639-3> <textfile>  [--full out.json]
// env: ZENODOTUS FOLD_FEATCTX_DIR KHORA_PRIORS_DIR (see layers.mjs); PHAROS_REPO (pharos clone, branch work-log) PANINI_PHAROS (shared log dir). No default paths: missing ones are refused by name.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { createHash } from "node:crypto";
import { readLayers, summary } from "./layers.mjs";
const [language, file] = process.argv.slice(2), i = process.argv.indexOf("--full");
const missing = ["ZENODOTUS", "FOLD_FEATCTX_DIR", "KHORA_PRIORS_DIR", "PHAROS_REPO", "PANINI_PHAROS"].filter((k) => !process.env[k]);
if (!language || !file || missing.length) { console.error(missing.length ? `refused: set ${missing.join(", ")}` : "usage: node reading/read.mjs <iso639-3> <textfile> [--full out.json]"); process.exit(2); }
const { work } = await import(pathToFileURL(join(process.env.PHAROS_REPO, "lib/gate.mjs")).href), log = process.env.PANINI_PHAROS;
process.env.PHAROS_CHATTER = process.env.PHAROS_CHATTER || join(log, "chatter");
const put = (what, body) => work(process.env.PHAROS_REPO, { writer: "claude.panini", what, body, pharosDir: log, chatterDir: join(log, "chatter") }).id;
let r; try { r = await readLayers(readFileSync(file, "utf8"), { language }); }
catch (e) { const id = put("panini.read.refused", { language, reason: String(e.message).slice(0, 300) }); console.error(`refused (${id}): ${e.message}`); process.exit(1); }
const s = summary(r), id = put(r.sentences.length ? "panini.read.layers" : "panini.read.refused", s);
// each pronoun binding of the read is a trace of its own, where another repo's agent can take it up: addresses and numbers, no text (the referent by hash). CON·Figure: a link, not a belief.
const { record } = await import(pathToFileURL(join(process.env.PHAROS_REPO, "lib/gate.mjs")).href), hash = (x) => createHash("sha256").update(String(x)).digest("hex").slice(0, 16);
const proposals = (r.discourse?.pronounProposals ?? []).map((p) => record(process.env.PHAROS_REPO, { door: "panini:pronoun", cell: "CON·Figure", kind: "coref.proposal", writer: "panini.reader", addr: `sha256:${r.textSha256}#${p.at[0]}-${p.at[1]}`, body: { at: p.at, sentence: p.sentence, referent: hash(p.ref), mechanism: p.mechanism, activation: p.activation, margin: p.margin, language: r.language, status: "proposed" }, pharosDir: log, chatterDir: join(log, "chatter") })?.id ?? null);
if (i > 0) writeFileSync(process.argv[i + 1], JSON.stringify(r, null, 1));
console.log(JSON.stringify({ pharosEntry: id, proposalEntries: proposals.length, ...s }, null, 1));
