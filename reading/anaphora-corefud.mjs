// anaphora-corefud.mjs — learn the cue scores from a CorefUD train split, try them on its dev split, beside plain baselines. EXPLORATORY; gold annotation.
// usage: node reading/anaphora-corefud.mjs <CorefUD_dir> [weights-out.json]
import { readFileSync, readdirSync, writeFileSync } from "node:fs"; import { join } from "node:path";
import { isAnaphor, candidates, cues, learn, best, score } from "./anaphora.mjs";
function read(file) { const docs = []; let doc = [], toks = [], open = [];
  const endSent = () => { if (!toks.length) return; doc.push(toks); toks = []; };
  for (const l of readFileSync(file, "utf8").split("\n")) {
    if (l.startsWith("# newdoc")) { endSent(); if (doc.length) docs.push(doc); doc = []; continue; }
    if (!l) { endSent(); continue; } if (l[0] === "#") continue; const c = l.split("\t"); if (!/^\d+$/.test(c[0])) continue;
    const t = { id: +c[0], form: c[1], lemma: c[2], upos: c[3], feats: c[5], head: +c[6], deprel: c[7], opens: [], closes: [] };
    const m = /(?:^|\|)Entity=([^|]+)/.exec(c[9] ?? ""); if (m) for (const x of m[1].matchAll(/\(([^()-]+)(?:-[^()]*)?(\))?|([^()-]+)\)/g)) { if (x[1]) { const id = x[1].replace(/\[.*\]/, ""); if (x[2]) { t.opens.push(id); t.closes.push(id); } else t.opens.push(id); } else if (x[3]) t.closes.push(x[3].replace(/\[.*\]/, "")); }
    toks.push(t);
  }
  endSent(); if (doc.length) docs.push(doc);
  for (const d of docs) for (const s of d) { const stack = []; s.forEach((t, i) => { for (const e of t.opens) stack.push([e, i]); for (const e of t.closes) { let k = stack.length - 1; while (k >= 0 && stack[k][0] !== e) k--; if (k < 0) continue; const [, from] = stack.splice(k, 1)[0]; const span = s.slice(from, i + 1), ids = new Set(span.map((x) => x.id)); const h = span.find((x) => !ids.has(x.head)) ?? span.at(-1); (h.ents ??= new Set()).add(e); } }); }
  return docs;
}
function items(docs) { const out = []; let anaphors = 0, unlinked = 0, outside = 0;
  for (const d of docs) d.forEach((s, si) => { for (const a of s) { if (!isAnaphor(a)) continue; anaphors++; if (!a.ents) { unlinked++; continue; } const all = candidates(d, si, a); const cands = all.map((c, rank) => ({ ...c, cues: cues(d, si, a, c, rank, all), right: [...(c.r.ents ?? [])].some((e) => a.ents.has(e)) })); if (!cands.some((c) => c.right)) { outside++; continue; } out.push({ a, si, cands }); } });
  return { out, anaphors, unlinked, outside };
}
const [dir, wout] = process.argv.slice(2), file = (s) => join(dir, readdirSync(dir).find((f) => f.endsWith(`-${s}.conllu`)));
const train = items(read(file("train"))), dev = items(read(file("dev"))), w = learn(train.out);
const acc = (pick) => +(100 * dev.out.filter((it) => pick(it)?.right).length / dev.out.length).toFixed(1);
const agrees = (c) => !c.cues.some((k) => /\.(number|gender)=mismatch$/.test(k));
const res = { corpus: dir.split("/").pop(), trainItems: train.out.length, dev: { pronouns: dev.anaphors, noEntity: dev.unlinked, antecedentNotInWindow: dev.outside, scored: dev.out.length },
  chance: +(100 * dev.out.reduce((s, it) => s + it.cands.filter((c) => c.right).length / it.cands.length, 0) / dev.out.length).toFixed(1),
  nearestNoun: acc((it) => it.cands[0]), nearestAgreeing: acc((it) => it.cands.find(agrees) ?? it.cands[0]), learnedCues: acc((it) => best(w, it.cands)),
  strongestCues: [...w.entries()].sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 8).map(([k, v]) => `${k} ${v.toFixed(2)}`) };
// each cue family removed in turn: what it is worth here
res.without = Object.fromEntries([...new Set([...w.keys()].map((k) => k.split("=")[0].replace(/^(poss|pers)\./, "")))].map((fam) => { const w2 = new Map([...w].filter(([k]) => k.split("=")[0].replace(/^(poss|pers)\./, "") !== fam)); return [fam, +(acc((it) => best(w2, it.cands)) - res.learnedCues).toFixed(1)]; }));
if (wout) writeFileSync(wout, JSON.stringify({ schema: "AnaphoraCues@1", giver: `${res.corpus} train (CorefUD 1.3)`, window: 3, weights: Object.fromEntries(w) }, null, 1));
console.log(JSON.stringify(res, null, 1));
