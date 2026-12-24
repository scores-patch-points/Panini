#!/usr/bin/env node
// run.mjs questions | clauses | keep <out.json> : each sentence of sets.mjs through the one reading door (reader/reading.js readDocument), scored or recorded.
// Env as for a read (CLAUDE.md "A full read is handed"): PHAROS, PHAROS_HOME, KHORA_JANUS_HOME, KHORA_PRIORS_DIR, FOLD_UD_CODECS, HL_DOOR, the Wiktionary pack. Nothing is defaulted here.
import fs from "node:fs"; import * as S from "./sets.mjs";
const { readDocument } = await import("../../reader/reading.js");
async function parse(q) { const w = await readDocument(q, { language: "eng" }), recs = [];
  for (const r of w.eot ?? []) { const word = new Map(r.surface.lines.map((l) => l.split("\t")).map((c) => [r.surface.keyOfId[c[0]], c[1]]));
    recs.push({ nodes: r.meaning.nodes.map((n) => `${word.get(n.key) ?? n.lemma}/${n.upos}`), arcs: r.meaning.arcs.map((a) => `${word.get(a.from) ?? "ROOT"}-${a.rel}${a.karaka ? "(" + a.karaka + ")" : ""}->${word.get(a.to)}`), markers: (r.meaning.markers ?? []).map((m) => `${m.lemma}@${word.get(m.attachedTo)}:${m.rel}`) }); }
  return { q, gaps: (w.gaps ?? []).map((g) => g.gap), recs }; }
const has = (p, s) => p.recs.some((r) => r.arcs.includes(s) || r.markers.includes(s) || r.nodes.includes(s)), subj = (p, v, s) => has(p, `${v}-nsubj(kartṛ)->${s}`);
const [set, out] = process.argv.slice(2);
if (set === "keep") { const all = []; for (const q of S.keep) all.push(await parse(q)); fs.writeFileSync(out, JSON.stringify(all, null, 1)); console.log("recorded", all.length); }
else if (set === "questions") { let ok = 0; for (const [q, pred, s] of S.questions) { const p = await parse(q), good = has(p, `ROOT-root->${pred}`) && subj(p, pred, s) && has(p, `be@${pred}:cop`); ok += good; console.log(good ? "ok  " : "BAD ", q, good ? "" : JSON.stringify(p.recs)); } console.log(`questions right ${ok} of ${S.questions.length}`); }
else if (set === "clauses") { let ok = 0; for (const [q, v, s, sub] of S.clauses) { const p = await parse(q), good = has(p, `ROOT-root->${v}`) && subj(p, v, s) && has(p, `${v}/VERB`) && (!sub || (subj(p, sub[0], sub[1]) && has(p, `${sub[0]}/VERB`))); ok += good; console.log(good ? "ok  " : "BAD ", q, good ? "" : JSON.stringify(p.recs)); } console.log(`clauses right ${ok} of ${S.clauses.length}`); }
else { console.error("run.mjs questions | clauses | keep <out.json>"); process.exit(2); }
process.exit(0);
