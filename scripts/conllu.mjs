// conllu.mjs — a parser's output as sentences of rows: "# text =" opens a sentence, word lines follow (multiword ranges and empty nodes are skipped).
import fs from "node:fs";
export function readConllu(file) {
  const out = []; let s = null;
  for (const ln of fs.readFileSync(file, "utf8").split("\n")) {
    if (ln.startsWith("# text =")) { s = { text: ln.slice(8).trim(), rows: [] }; out.push(s); continue; }
    if (!s || !/^\d+\t/.test(ln)) continue; // regex-ok: a CoNLL-U word line
    const f = ln.split("\t"); s.rows.push({ id: +f[0], form: f[1], lemma: f[2], upos: f[3], feats: f[5], head: +f[6], deprel: f[7] });
  }
  return out.filter((x) => x.rows.length);
}
