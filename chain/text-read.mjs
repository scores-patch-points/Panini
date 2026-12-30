#!/usr/bin/env node
// text-read.mjs: THE READER'S STEP FOR ONE PLAIN TEXT (owner, 2026-12-25: "repos should never call each other and all just write to an instances shared pharos"). One process, and it loads no other part.
// The text is read once through the front door (reader/reading.js) and what was read is left on the log: `panini.read`, the sentences as EOT records in order, a blob. Khôra's own step perceives it, and the
// parts after her go on from there; the hub's `text.mjs` starts them in turn. With it go the three tables janus cuts clauses by (`panini.table`, saying-read.mjs), so nobody is handed a file of this reader's.
//   node chain/text-read.mjs <logdir> <source> <textfile>      Run again on the same log it adds nothing.
// ENGLISH ONLY so far, by the reader it names. Stanza's English GUM models are the default where they are named (STANZA_PYTHON, STANZA_MODELS: local files, nothing fetched; measured 2026-12-04, UP English EWT
// dev, roles right through the parse: ours 64.3%, Stanza 74.9%). PARSER=ours asks for our own GUM codec, the one the who-is-who habits were learned over. Not configured is a refusal that says how, never a
// silent fall back to the weaker parser. Either way the model is named on the entry.
// env: PHAROS_LIB (the log library's module) or PHAROS_REPO (its checkout), no default; KHORA_PRIORS_DIR; FOLD_UD_CODECS or ENG_PRIORS (the folder of our own GUM codec).
import { existsSync, readFileSync } from "node:fs"; import { createHash } from "node:crypto"; import { homedir } from "node:os"; import path from "node:path"; import { pathToFileURL } from "node:url";
const LANG = "eng", refuse = (why) => { console.error(`refused: ${why}`); process.exit(2); }, sha = (b) => createHash("sha256").update(b).digest("hex"), [dirArg, source, file, more] = process.argv.slice(2);
if (!dirArg || !source || !file || more) refuse("usage: node chain/text-read.mjs <logdir> <source> <textfile>"); if (!process.env.KHORA_PRIORS_DIR) refuse("set KHORA_PRIORS_DIR");
const lib = process.env.PHAROS_LIB || (process.env.PHAROS_REPO ? path.join(process.env.PHAROS_REPO, "lib/pharos.mjs") : null); if (!lib) refuse("set PHAROS_LIB (the log library's module) or PHAROS_REPO (its checkout): the reader holds no log library of its own");
const ours = process.env.PARSER === "ours"; if (!ours && !(process.env.STANZA_PYTHON && process.env.STANZA_MODELS)) refuse("the English reader is Stanza: set STANZA_PYTHON (a Python with stanza installed) and STANZA_MODELS (its English GUM models, local), or PARSER=ours to read with our own GUM codec");
if (!existsSync(file)) refuse(`no text at ${file}`);
const P = await import(lib.startsWith("file:") ? lib : pathToFileURL(path.resolve(lib)).href), dir = path.resolve(dirArg), text = readFileSync(file, "utf8");
const { readDocument, rowsOfFor } = await import("../reader/reading.js"), { splitSentences } = await import("../reader/adapters/text/spans.js"), { tablesOnLog } = await import("./saying-read.mjs"), { withTimeOrder } = await import("../reader/organs/time-order.js");
const reader = await rowsOfFor(LANG, { reader: ours ? "ours" : "stanza", priors: process.env.ENG_PRIORS ?? path.join(process.env.FOLD_UD_CODECS ?? path.join(homedir(), ".fold/ud-codecs"), "eng-gum"), memory: dir }); if (reader.gap) refuse(typeof reader.gap === "string" ? reader.gap : JSON.stringify(reader.gap));
reader.prefetch?.(splitSentences(text).map((x) => x.text));
const read = await readDocument(text, { language: LANG, eotRowsOf: reader.rowsOf }), records = withTimeOrder(read.eot, LANG), gaps = [...new Set((read.gaps ?? []).map((g) => g.gap))], codec = ours ? `${reader.model.split("/").at(-1)}:${sha(readFileSync(reader.model)).slice(0, 16)}` : reader.by;
const h = P.open("reading", { dir, writer: "panini" }); if (!P.hasKind(h, "panini.read")) P.weave(h, { cell: "DEF·Figure", kind: "kind", addr: "kind:panini.read", body: { name: "panini.read", cell: "INS·Figure" } });
const addr = `read:${sha(`${source}\0${text}`).slice(0, 32)}`, all = P.entries(h), gone = P.takenBack(all), prior = all.filter((e) => e.kind === "panini.read" && e.by === "panini" && e.addr === addr && !gone.has(e.id)).sort((a, b) => (a.at < b.at ? -1 : 1)).at(-1);
const body = { source, language: LANG, records: P.putBlob(h, Buffer.from(JSON.stringify(records))), sentences: records.length, gaps, codec }; let added = tablesOnLog({ P, dir });
if (!prior || P.canonical(prior.body) !== P.canonical(body)) { P.weave(h, { cell: "INS·Figure", kind: "panini.read", addr, body, ...(prior ? { of: [prior.id] } : {}) }); added++; }
console.log(JSON.stringify({ panini: "read", source, sentences: records.length, gaps, added })); process.exit(0);
