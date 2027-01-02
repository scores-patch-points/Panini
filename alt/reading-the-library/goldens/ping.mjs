#!/usr/bin/env node
// Ping a baseline.   node ping.mjs <baseline folder>                          run every golden
//                    node ping.mjs <baseline folder> "who arrested Mabini?"   ask one question
// --today  answers with what the baseline had before who-said-what (the document's speaker for every line)
//
// The baseline folder is handed in and has no default: docs/ (the witness files), full/ (reading/read.mjs --full output, one per file),
// selection.json (each file's name in the library) and parser/ (an English UD parser; KHORA_PRIORS_DIR names another). This repo holds none of the texts.
import fs from "node:fs"; import path from "node:path"; import crypto from "node:crypto"; import { fileURLToPath } from "node:url";
const here = path.dirname(fileURLToPath(import.meta.url)), panini = path.resolve(here, "../../.."), alt = path.resolve(here, "../custody");
const args = process.argv.slice(2), today = args.includes("--today"), [folder, ...ask] = args.filter((a) => !a.startsWith("--"));
if (!folder || !fs.existsSync(path.join(folder, "docs"))) { console.error("refused: give the baseline folder, the one that holds docs/ full/ selection.json"); process.exit(2); }
const base = path.resolve(folder);
const t0 = performance.now();
const C = await import(`${alt}/custody.mjs`);
const V = today ? null : await import(`${alt}/voice.mjs`);
const docs = C.documentsIn(`${base}/docs`);
const libraryName = new Map(JSON.parse(fs.readFileSync(`${base}/selection.json`, "utf8")).map((x) => [x.sha256, path.basename(x.path)])); // for some files the speaker's id is in the library's own file name
const fullBySha = new Map();
for (const f of fs.readdirSync(`${base}/full`).filter((x) => x.endsWith(".json"))) { const d = docs.find((x) => x.file === f.replace(".json", ".txt")); if (d) fullBySha.set(d.sha, `${base}/full/${f}`); }
const readOf = new Map(), full = (d) => { if (!readOf.has(d.sha)) readOf.set(d.sha, JSON.parse(fs.readFileSync(fullBySha.get(d.sha), "utf8"))); return readOf.get(d.sha); };
const bodyId = (d) => crypto.createHash("sha256").update(d.text.replace(/^---\n[\s\S]*?\n---\n/, "").split(/\s+/).join(" ")).digest("hex"); // regex-ok: a frontmatter block and whitespace, a file format
const partsOf = new Map();
function voiceAt(d, offset, end) {
  const header = C.headerOf(d.text), s = C.speakerOf(header, libraryName.get(d.sha) ?? d.file);
  if (today) return { voice: s.kind === "gap" ? "unknown" : "own", name: s.name };
  if (!partsOf.has(d.sha)) partsOf.set(d.sha, V.voicesOf(d.text, { header, read: full(d), speakerCode: s.kind === "code" ? s.name : null }));
  return V.voiceAt(partsOf.get(d.sha), offset, end);
}
const endOf = (d, s) => { const all = full(d).sentences; return all[all.indexOf(s) + 1]?.offset ?? d.text.length; };
const title = (d) => C.headerOf(d.text).title ?? d.file;

function whoSaid(phrase) {
  const want = phrase.split(/\s+/); // regex-ok: whitespace in the tool's own argument
  for (const d of [...docs].sort((a, b) => (a.file.startsWith("first") ? -1 : 1))) {
    let from = 0;
    for (let at = d.text.indexOf(want[0], from); at >= 0; at = d.text.indexOf(want[0], at + 1)) {
      if (d.text.slice(at, at + phrase.length * 2 + 40).split(/\s+/).join(" ").startsWith(phrase)) return { ...voiceAt(d, at, at + phrase.length), doc: title(d) }; // regex-ok: whitespace in a file, to find a quoted phrase across line breaks
    }
  }
  return null;
}

// "who <verb> <Name>?": the question is read by the same parser as the library, and matched on its marks
let grammar = null;
async function questionMarks(q) {
  const P = process.env.KHORA_PRIORS_DIR ?? path.join(base, "parser");
  if (!fs.existsSync(P)) throw new Error("refused: no parser. Put an English UD parser in <baseline folder>/parser, or set KHORA_PRIORS_DIR");
  Object.assign(process.env, { FOLD_UD_CODECS: P, KHORA_PRIORS_DIR: P, FOLD_FEATCTX_DIR: `${panini}/tables` });
  grammar ??= await (await import(`${panini}/reader/adapters/text/grammar-ud.js`)).loadGrammar("eng", {});
  if (!grammar) throw new Error(`refused: no English parser in ${P}`);
  const rows = grammar.rowsOf(q), v = rows.find((r) => r.head === 0), o = rows.find((r) => r.head === v?.id && r.upos !== "PUNCT" && r.form.toLowerCase() !== "who");
  return { lemma: v?.lemma, name: o?.form };
}
async function whoDid(q) {
  const { lemma, name } = await questionMarks(q), hits = [];
  for (const d of docs) {
    if (!d.text.includes(name)) continue;
    for (const s of full(d).sentences) {
      const kids = (id) => s.word.filter((w) => w.head === id), base_ = (x) => String(x).split(":")[0];
      const span = (w) => { const ids = new Set([w.id]); for (let grew = true; grew; ) { grew = false; for (const x of s.word) if (ids.has(x.head) && !ids.has(x.id) && base_(x.deprel) !== "conj" && !(x.head === w.id && base_(x.deprel) === "cc")) { ids.add(x.id); grew = true; } } return s.word.filter((x) => ids.has(x.id) && x.upos !== "PUNCT"); };
      for (const v of s.word.filter((w) => w.lemma === lemma && w.upos === "VERB")) {
        const ks = kids(v.id), passive = ks.some((k) => k.deprel === "aux:pass" || k.deprel === "nsubj:pass");
        const patient = passive ? ks.find((k) => base_(k.deprel) === "nsubj") : ks.find((k) => base_(k.deprel) === "obj");
        if (!patient || !span(patient).some((w) => w.form === name)) continue;
        const by = ks.find((k) => base_(k.deprel) === "obl" && kids(k.id).some((c) => c.deprel === "case" && c.lemma === "by"));
        const agent = passive ? by : ks.find((k) => base_(k.deprel) === "nsubj");
        // when: the parser's own obliques, and failing that a second sense: a year inside this clause, read back to the preposition that opens its phrase (the parser often hangs a date on the wrong head)
        const clause = new Set([v.id]); for (let grew = true; grew; ) { grew = false; for (const x of s.word) if (clause.has(x.head) && !clause.has(x.id) && !(x.head === v.id && base_(x.deprel) === "conj" && x.upos === "VERB")) { clause.add(x.id); grew = true; } }
        let date = []; const yi = s.word.findIndex((x) => clause.has(x.id) && x.upos === "NUM" && /^1\d{3}$|^20\d\d$/.test(x.form)); // regex-ok: the shape of a year, a numeral
        if (yi >= 0) { let j = yi; while (j > 0 && ["PROPN", "PUNCT", "NUM", "ADP"].includes(s.word[j - 1].upos)) { j--; if (s.word[j].upos === "ADP") break; } if (s.word[j].upos === "ADP") date = s.word.slice(j, yi + 1); else date = [s.word[yi]]; }
        const inDate = new Set(date.map((x) => x.id)), text = (xs) => xs.map((x) => x.form).join(" ").split(" ,").join(",");
        const words = (w) => text(span(w).filter((x) => !(x.head === w.id && x.deprel === "case") && !inDate.has(x.id)));
        const when = date.length ? [text(date)] : ks.filter((k) => k !== by && base_(k.deprel) === "obl").map((k) => text(span(k)));
        hits.push({ who: agent ? words(agent) : null, when: when.join(" "), ...voiceAt(d, s.offset, endOf(d, s)), doc: title(d), text: bodyId(d) });
      }
    }
  }
  if (!hits.length) return null;
  const best = hits.find((x) => x.who) ?? hits[0], same = hits.filter((x) => x.who === best.who && x.when === best.when);
  const sources = new Set(same.map((x) => `${x.text}|${x.voice}`)).size;
  return { ...best, files: same.length, sources: today ? same.length : sources, held: (today ? same.length : sources) >= 2 };
}

function whoSaidAt(at) { const d = docs.find((x) => x.sha === at.sha256); return d ? { ...voiceAt(d, at.from, at.to), doc: title(d) } : null; }
const answer = (q, at = null) => { if (at) return whoSaidAt(at); const m = /^who said "(.+)"$/i.exec(q); return m ? whoSaid(m[1]) : whoDid(q); }; // regex-ok: the tool's own command form, two fixed words and a quoted phrase
const said = (a) => (a.voice === "own" ? `${a.name}, in their own words` : a.voice === "quoted" ? "someone being quoted, inside another writer's text" : a.voice === "other" ? (a.name ? `${a.name}` : "an unnamed writer, not the author on the cover") : a.voice === "nobody" ? "nobody: it's a note about the file" : "I can't tell who");
function wrong(a, e) {
  if (!a) return ["no answer"];
  const out = [];
  if (e.who && !String(a.who ?? "").includes(e.who)) out.push(`who: wanted ${e.who}, got ${a.who ?? "nobody"}`);
  for (const w of e.when ?? []) if (!String(a.when ?? "").includes(w)) out.push(`when: no "${w}" in "${a.when ?? ""}"`);
  if (e.voice && a.voice !== e.voice) out.push(`said by: wanted ${e.voice}, got ${a.voice}${a.name ? ` (${a.name})` : ""}`);
  if (e.name && !String(a.name ?? "").includes(e.name)) out.push(`name: wanted ${e.name}, got ${a.name ?? "none"}`);
  for (const k of ["files", "sources", "held"]) if (k in e && a[k] !== e[k]) out.push(`${k}: wanted ${e[k]}, got ${a[k]}`);
  return out;
}
if (ask.length) {
  const a = await answer(ask.join(" "));
  if (!a) console.log("I don't have that.");
  else if ("who" in a) console.log(`${a.who ?? "It doesn't say who"}${a.when ? `, ${a.when}` : ""}.\nSaid by ${said(a)}, in ${a.doc}.\n${a.held ? `I hold this: ${a.sources} independent sources.` : a.files > 1 ? `It's in ${a.files} files, but they're the same text, so that's one source. I don't hold it yet.` : "That's my only source, so I don't hold it yet."}`);
  else console.log(`${said(a)}  (${a.doc})`);
} else {
  const G = JSON.parse(fs.readFileSync(`${here}/goldens.json`, "utf8")); let ok = 0;
  for (const g of G) { let w; try { w = wrong(await answer(g.q, g.at), g.expect); } catch (e) { w = [String(e.message ?? e)]; } if (!w.length) ok++; console.log(`${w.length ? "✗" : "✓"} ${g.q}`); for (const x of w) console.log(`    ${x}`); }
  console.log(`\n${ok} of ${G.length} passing, ${((performance.now() - t0) / 1000).toFixed(1)}s${today ? "   (the baseline as it is today)" : ""}`);
}
