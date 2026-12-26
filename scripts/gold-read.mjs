// gold-read.mjs <corefud-data-dir> <split> <lang>: the reader reads the sentences of a CorefUD gold file, their TEXT only, and leaves the read on the log for khôra: one `panini.read` a document,
// the sentences as EOT records in the gold's own order. The gold's trees and marks are never read here. Then khôra perceives with her own step, and the scorers beside this file read the log:
//   node scripts/gold-read.mjs <dir> <split> <lang>;  khora spine/perceive-read.mjs <log> --habits;  chain/admit-read.mjs <log>;  khora spine/perceive-read.mjs <log> --habits;  node scripts/admit-eval.mjs …, or a study of Penelope's (eval/who/, link-eval.mjs …)
// (without --habits khôra goes by her own rule, and her step need run only once). Run again on the same log it adds nothing.
// env: PHAROS_REPO, KHORA_READING_LOG, ENG_PRIORS (the English codec folder); ROWS_CONLLU with ROWS_CODEC hands in another parser's rows (rows-from.mjs).
import fs from "node:fs"; import path from "node:path"; import { homedir } from "node:os"; import { createHash } from "node:crypto"; import { pathToFileURL } from "node:url";
import { goldDocs, goldFile } from "./gold-layer.mjs"; import { rowsFrom } from "./rows-from.mjs"; import { loadGrammar } from "../reader/adapters/text/grammar-ud.js"; import { toEot } from "../reader/kernel/eot-rich.js";
const [DIR, split, lang] = process.argv.slice(2), need = (n) => { const v = process.env[n]; if (!v) throw new Error(`set ${n}`); return v; }, sha = (b) => createHash("sha256").update(b).digest("hex"), cell = (x) => (x == null || x === "" ? "_" : String(x));
const file = goldFile(DIR, split), source = path.basename(file), P = await import(pathToFileURL(path.join(need("PHAROS_REPO"), "lib/pharos.mjs")).href), h = P.open("reading", { dir: need("KHORA_READING_LOG"), writer: "panini" });
if (!P.hasKind(h, "panini.read")) P.weave(h, { cell: "DEF·Figure", kind: "kind", addr: "kind:panini.read", body: { name: "panini.read", cell: "INS·Figure" } });
const handed = rowsFrom(), G = handed ? null : await loadGrammar(lang, lang === "eng" ? { priors: process.env.ENG_PRIORS ?? path.join(homedir(), ".fold/ud-codecs/eng-gum") } : {}); if (!handed && !G) throw new Error("no codec for " + lang);
const codec = handed ? handed.name : `${path.basename(G.parser.file)}:${sha(fs.readFileSync(G.parser.file)).slice(0, 16)}`, rowsOf = handed ? handed.parse : (t) => G.rowsOf(t);
const all = P.entries(h), gone = P.takenBack(all), newest = new Map(); for (const e of all) if (e.kind === "panini.read" && e.by === "panini" && !gone.has(e.id) && !(newest.get(e.addr)?.at > e.at)) newest.set(e.addr, e);
let docs = 0, sentences = 0, added = 0;
for (const d of goldDocs(file)) {
  const records = d.sents.map((s, i) => { const R = rowsOf(s.text); return toEot({ lines: R.map((r) => [r.id, r.form, r.lemma, r.upos, r.xpos, r.feats, r.head, r.deprel, "_", "_"].map(cell).join("\t")), text: s.text, sentId: `s${i}`, tokens: R.map((r) => ({ ...r, feats: cell(r.feats), deprel: String(r.deprel) })) }, { language: lang, source }); });
  const addr = `read:${sha(`${source}\0${d.sents.map((s) => s.text).join("\n")}`).slice(0, 32)}`, body = { source, language: lang, records: P.putBlob(h, Buffer.from(JSON.stringify(records))), sentences: records.length, gaps: [], codec }, prior = newest.get(addr); docs++; sentences += records.length;
  if (!prior || P.canonical(prior.body) !== P.canonical(body)) { P.weave(h, { cell: "INS·Figure", kind: "panini.read", addr, body, ...(prior ? { of: [prior.id] } : {}) }); added++; }
}
console.log(JSON.stringify({ panini: "read", source, documents: docs, sentences, added }));
