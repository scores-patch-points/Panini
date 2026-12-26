#!/usr/bin/env node
// admit-read.mjs: THE READER'S STEP FOR WHICH WORDS ARE MENTIONS, by the habit it learned for a language (scripts/admission.mjs, kept by penelope's eval/who/who-learn.mjs). One process, and it loads no other part.
// Khôra perceives; she asks on the log (`khora.to_admit`: the sentences' rows, and which of the words her own rule admits), and this step answers there. Neither loads the other's code.
//   khora.to_admit → panini.admitted   (INS·Figure)   { ask, language, habit: { sha256, treebank, licence }, mentions }    `mentions`: a blob, each { order, id, kind, relation, takes, person, number, gender, start, end }
//                                                      { ask, language, habit: null, gap }     no habit is kept for the language: khôra's own rule is hers to fall back on, and to say so
//                                                      { ask, language, refused }              a kept habit whose bytes are not its manifest's, or two for one language: a refusal, never a quiet fall back
// usage: node chain/admit-read.mjs <logdir>        every ask with no answer is answered. Run again it adds nothing; with other habits kept than an ask was answered by, a new ask is needed
// env: PHAROS_LIB (the log library's module) or PHAROS_REPO (its checkout), no default. PANINI_HABITS_DIR: the folder of kept habits (<corpus>/MANIFEST.json, one gzipped file each); none named is the gap.
import fs from "node:fs"; import path from "node:path"; import { createHash } from "node:crypto"; import { gunzipSync } from "node:zlib"; import { fileURLToPath, pathToFileURL } from "node:url"; import { admission } from "../scripts/admission.mjs";
export const ASK = "khora.to_admit", ANSWER = "panini.admitted", CELL = "INS·Figure";
/** keptAdmission(language, { habitsDir }) → { habit, admit(sentences, own) → mentions } | { habit: null, gap }. `own`: the mentions khôra's own rule finds in these sentences, a clue of the habit's. Throws where a kept habit cannot be read as its manifest says */
export function keptAdmission(language, { habitsDir = process.env.PANINI_HABITS_DIR } = {}) {
  if (!habitsDir) return { habit: null, gap: "no folder of habits is named (PANINI_HABITS_DIR)" };
  if (!fs.existsSync(habitsDir)) throw new Error("the habits folder named is not there: learn them with penelope's eval/who/who-learn.mjs, or name none");
  const kept = fs.readdirSync(habitsDir).map((d) => path.join(habitsDir, d, "MANIFEST.json")).filter((f) => fs.existsSync(f)).flatMap((m) => JSON.parse(fs.readFileSync(m, "utf8")).filter((e) => e.habit === "admission" && e.code === language).map((e) => ({ ...e, at: path.join(path.dirname(m), e.file) })));
  if (!kept.length) return { habit: null, gap: `no admission habit is kept for ${language}` };
  if (kept.length > 1) throw new Error(`${kept.length} admission habits for ${language} (${kept.map((e) => e.treebank).join(", ")}): keep one`);
  const [e] = kept, bytes = fs.readFileSync(e.at), sha256 = createHash("sha256").update(bytes).digest("hex"); if (sha256 !== e.sha256) throw new Error(`${e.file}: sha256 differs from its manifest`);
  const value = JSON.parse(gunzipSync(bytes).toString("utf8"));
  return { habit: { sha256, treebank: e.treebank, licence: e.licence }, admit: (sentences, own) => admission(() => ({ mentions: own })).load(value).admit(sentences, "m").map(({ entry, row, takes, ...m }) => ({ ...m, id: +row, takes })) };
}
/** admitterWith(own, language) → khôra's own admitter with this language's kept habit laid over it, for the reader's measuring scripts, which hold her admitter already; her own where none is kept */
export function admitterWith(own, language, more) { const K = keptAdmission(language, more); return K.habit ? { habit: K.habit, admit: (sentences) => { const o = own.admit(sentences); return { mentions: K.admit(sentences, o.mentions), gaps: o.gaps.filter((g) => g.gap !== "no_admission_habit") }; } } : own; }
/** answerAsks({ P, dir }) → [{ ask, admitted | gap | refused }] */
export function answerAsks({ P, dir, habitsDir }) {
  const h = P.open("reading", { dir, writer: "panini" }); if (!P.hasKind(h, ANSWER)) P.weave(h, { cell: "DEF·Figure", kind: "kind", addr: `kind:${ANSWER}`, body: { name: ANSWER, cell: CELL } });
  const all = P.entries(h), gone = P.takenBack(all), done = new Set(all.filter((e) => e.kind === ANSWER && e.by === "panini" && !gone.has(e.id)).map((e) => e.body.ask)), held = new Map(), out = [], blob = (x) => JSON.parse(P.getBlob(h, x).toString("utf8"));
  for (const e of all) if (e.kind === ASK && !gone.has(e.id) && !done.has(e.id)) { const language = e.body.language ?? null; let body, said;
    try { if (!held.has(language)) held.set(language, keptAdmission(language, habitsDir === undefined ? {} : { habitsDir })); const K = held.get(language), mentions = K.habit ? K.admit(blob(e.body.sentences), blob(e.body.mentions)) : null;
      body = mentions ? { ask: e.id, language, habit: K.habit, mentions: P.putBlob(h, Buffer.from(JSON.stringify(mentions))) } : { ask: e.id, language, habit: null, gap: K.gap }; said = mentions ? { admitted: mentions.length } : { gap: K.gap };
    } catch (x) { body = { ask: e.id, language, refused: String(x?.message ?? x).slice(0, 200) }; said = { refused: body.refused }; }
    P.weave(h, { cell: CELL, kind: ANSWER, addr: `admitted:${e.id}`, of: [e.id], body }); out.push({ ask: e.id, ...said }); }
  return out;
}
if (process.argv[1] && fs.existsSync(process.argv[1]) && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url))) { // run as a command, by whatever path
  const [dir, more] = process.argv.slice(2), refuse = (why) => { console.error(`refused: ${why}`); process.exit(2); }; if (!dir || more) refuse("usage: node chain/admit-read.mjs <logdir>");
  const lib = process.env.PHAROS_LIB ? (process.env.PHAROS_LIB.startsWith("file:") ? fileURLToPath(process.env.PHAROS_LIB) : path.resolve(process.env.PHAROS_LIB)) : process.env.PHAROS_REPO ? path.join(process.env.PHAROS_REPO, "lib/pharos.mjs") : null;
  if (!lib) refuse("set PHAROS_LIB (the log library's module) or PHAROS_REPO (its checkout): the reader holds no log library of its own"); if (!fs.existsSync(lib)) refuse(`the log library is not at ${lib}`);
  const out = answerAsks({ P: await import(pathToFileURL(lib).href), dir: path.resolve(dir) }); for (const o of out) console.log(JSON.stringify({ panini: "admitted", ...o })); if (!out.length) console.log(JSON.stringify({ panini: "nothing asked" }));
}
