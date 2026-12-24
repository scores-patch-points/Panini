#!/usr/bin/env node
// scripts/learn-asking.mjs — WHICH WORDS OF A LANGUAGE ASK, measured from its annotated sentences against the one sign of a question every script here shares: the mark a
// written question ends with. Nothing about any language is typed in. A word (lemma and class) is kept when the sentences it stands in are questions far more often than the
// language's sentences are — more than half of the room chance leaves, and beyond chance by the test used throughout (over all the words tested, fewer than one kept by chance).
// By what the word DOES in its sentences (the relation it most often stands in) it is one of two kinds:
//   mark   it hangs on the predicate as a function word (the scheme's mark, discourse, aux, advmod on nothing of its own ...): Japanese か, Chinese 吗, Hindi क्या
//   word   it stands in the place that is asked about (a subject, an object, an oblique, a determiner, a modifier): who, 誰, кто
//   node scripts/learn-asking.mjs --ud=<folder of treebanks> --out=<file.json> code:UD_Dir [code:UD_Dir ...]
import fs from "node:fs"; import path from "node:path";
import { parseConllu } from "../../reader/kernel/eot-rich.js";
const arg = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d, UD = arg("ud", "data/ud"), OUT = arg("out", null);
const ENDS = new Set(["?", "？", "؟", "՞", "⸮", ";", ";"]); // the marks written questions end with across scripts (Greek's question mark is ";"); characters, not words
const PLACES = new Set(["nsubj", "obj", "iobj", "obl", "nmod", "det", "amod", "advmod", "nummod", "root", "xcomp", "ccomp", "csubj"]); // the scheme's relations of a word that fills a place of its own
const tail = (n, k, q) => { let p = 0, c = 1; for (let i = 0; i <= n; i++) { if (i >= k) p += c * q ** i * (1 - q) ** (n - i); c = c * (n - i) / (i + 1); } return p; };
const out = { schema: "AskingWords@1", rule: "a word, as it hangs on the main predicate, whose sentences end in a question mark more than half of the room chance leaves, beyond chance (fewer than one kept by chance over all tested)", languages: {} };
for (const pair of process.argv.slice(2).filter((a) => !a.startsWith("--"))) { const [code, dir] = pair.split(":"), files = fs.readdirSync(path.join(UD, dir)).filter((f) => f.endsWith("-ud-train.conllu")); if (!files.length) { out.languages[code] = { gap: "no_train_split", treebank: dir }; continue; }
  const sents = parseConllu(fs.readFileSync(path.join(UD, dir, files[0]), "utf8")).filter((s) => s.tokens.length > 1), stat = new Map(); let asked = 0, greek = code === "ell";
  for (const s of sents) { const last = s.tokens.at(-1), isQ = ENDS.has(last.form) && (greek || (last.form !== ";" && last.form !== ";")); if (isQ) asked++; const seen = new Set();
    const root = s.tokens.find((t) => t.head === 0)?.id ?? -1;
    for (const t of s.tokens) { if (t.upos === "PUNCT") continue; const main = t.head === root || t.id === root; if (!main) continue; // the word AS IT HANGS ON THE MAIN PREDICATE: the same word inside an embedded clause (a relative who, an embedded whether) is another use and is not counted
      const k = `${String(t.lemma).toLowerCase()}|${t.upos}`; let e = stat.get(k); if (!e) { e = { n: 0, q: 0, rel: new Map() }; stat.set(k, e); } e.rel.set(String(t.deprel).split(":")[0], (e.rel.get(String(t.deprel).split(":")[0]) ?? 0) + 1); if (!seen.has(k)) { seen.add(k); e.n++; if (isQ) e.q++; } } }
  const q = asked / sents.length; if (!asked) { out.languages[code] = { gap: "no_question_in_the_material", treebank: dir, sentences: sents.length }; continue; }
  const tested = stat.size, marks = [], words = [];
  for (const [k, e] of stat) { if ((e.q / e.n - q) / (1 - q) <= 0.5 || (e.n < 400 && tail(e.n, e.q, q) * tested >= 1)) continue; const [lemma, upos] = k.split("|"), rel = [...e.rel].sort((a, b) => b[1] - a[1])[0][0];
    (PLACES.has(rel) ? words : marks).push({ lemma, upos, rel, in: e.n, asking: e.q }); }
  const by = (a, b) => b.asking - a.asking; out.languages[code] = { treebank: dir, sentences: sents.length, questions: asked, marks: marks.sort(by), words: words.sort(by) };
  console.log(`${code}: ${asked}/${sents.length} questions; marks: ${marks.sort(by).slice(0, 8).map((x) => x.lemma).join(" ") || "-"}; words: ${words.sort(by).slice(0, 14).map((x) => x.lemma).join(" ") || "-"}`); }
if (OUT) fs.writeFileSync(OUT, JSON.stringify(out, null, 1));
