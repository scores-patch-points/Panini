// data.mjs — what the emergence tests read: a treebank's raw TRAIN text (no annotation) and its TEST gold. PREREG-EMERGENCE.md (and its amendment 2026-12-01).
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
const TB = process.env.UD_TREEBANKS || join(process.env.HOME, "ud-treebanks");
const PUNCT = /[\p{P}\p{S}\s]/u;
export const letters = (s) => Array.from(String(s).normalize("NFC")).filter((ch) => !PUNCT.test(ch)).join("");
function conllu(file) {
  const sents = []; let cur = { text: null, toks: [] };
  for (const l of readFileSync(file, "utf8").split("\n")) {
    if (l === "") { if (cur.toks.length) sents.push(cur); cur = { text: null, toks: [] }; continue; }
    if (l.startsWith("# text = ")) { cur.text = l.slice(9); continue; } if (l[0] === "#") continue;
    const c = l.split("\t"); if (/^\d+-\d+$/.test(c[0])) { cur.mwt = [...(cur.mwt ?? []), { from: +c[0].split("-")[0], to: +c[0].split("-")[1], form: c[1] }]; continue; } if (!/^\d+$/.test(c[0])) continue;
    cur.toks.push({ id: +c[0], form: c[1], lemma: c[2], upos: c[3] });
  }
  if (cur.toks.length) sents.push(cur); return sents;
}
/** units(sentence) -> the gold units of a sentence: tokens, a multi-word token counted once, PUNCT tokens dropped; each unit's letters (punctuation removed) */
export function units(s) {
  const skip = new Set(); const out = [];
  for (const t of s.toks) { if (skip.has(t.id)) continue; const m = (s.mwt ?? []).find((x) => x.from === t.id); if (m) { for (let k = m.from; k <= m.to; k++) skip.add(k); out.push({ form: m.form, upos: t.upos, mwt: true }); } else if (t.upos !== "PUNCT") out.push({ form: t.form, lemma: t.lemma, upos: t.upos }); }
  return out.map((u) => ({ ...u, letters: letters(u.form) })).filter((u) => u.letters);
}
export function load(treebank) {
  const dir = join(TB, treebank), files = readdirSync(dir).filter((f) => f.endsWith(".conllu"));
  const tr = files.find((f) => /-train\./.test(f)), te = files.find((f) => /-test\./.test(f)) ?? files.find((f) => /-dev\./.test(f));
  return { train: conllu(join(dir, tr)), test: conllu(join(dir, te)), trainFile: tr, testFile: te };
}

/** loadSplit(treebank, "dev"|"test") -> the sentences of that split alone */
export function loadSplit(treebank, which) { const dir = join(TB, treebank), f = readdirSync(dir).find((x) => new RegExp(`-${which}\\.`).test(x)); return conllu(join(dir, f)); }
