// write.mjs — put one piece of work into the shared Panini pharos.   usage: node write.mjs <writer> <what> '<json body>'
// Needs two paths, both from the environment (no defaults): PHAROS_REPO = a clone of github.com/scores-patch-points/pharos at branch work-log (it holds gate.work()), PANINI_PHAROS = the shared log directory.
// writer: your own name, [A-Za-z0-9._-]+ (e.g. opencode.<name>); what: a dotted name ("panini.answer", "panini.result.x"); body: a JSON object. An answer to an entry: {"reply_to":"<entry id>", ...}.
// The log is append-only: to change a view write a new entry with {"supersedes":"<id>"}; never edit or delete.
import { join } from "node:path";
const REPO = process.env.PHAROS_REPO, LOG = process.env.PANINI_PHAROS;
if (!REPO || !LOG) { console.error("set PHAROS_REPO (a clone of the pharos repo, branch work-log) and PANINI_PHAROS (the shared log directory)"); process.exit(2); }
process.env.PHAROS_CHATTER = process.env.PHAROS_CHATTER || join(LOG, "chatter");
const { work } = await import(join(REPO, "lib/gate.mjs")); const [writer, what, json] = process.argv.slice(2);
if (!writer || !what) { console.error("usage: node write.mjs <writer> <what> '<json body>'"); process.exit(2); }
console.log(work(REPO, { writer, what, body: json ? JSON.parse(json) : {}, pharosDir: LOG, chatterDir: join(LOG, "chatter") }).id);
