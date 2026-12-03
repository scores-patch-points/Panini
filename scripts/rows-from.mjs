// rows-from.mjs — another parser's reading handed in: ROWS_CONLLU a CoNLL-U file made beforehand (stanza-parse.py), ROWS_CODEC the model file it
// was made with. Each word is given its place in the sentence's text. A sentence the file lacks is a refusal, never a fall back to another parser.
import { createHash } from "node:crypto"; import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process"; import path from "node:path"; import { fileURLToPath } from "node:url";
import { readConllu } from "./conllu.mjs";
const key = (t) => t.split(" ").filter(Boolean).join(" ");
const hashOf = (f) => createHash("sha256").update(readFileSync(f)).digest("hex").slice(0, 16);
/** each word's place in the sentence's text */
const placed = (text, rows) => { let at = 0; return rows.map((r) => { const i = text.indexOf(r.form, at); if (i < 0) return { ...r, start: at, end: at }; at = i + r.form.length; return { ...r, start: i, end: at }; }); };
export function rowsFrom(env = process.env) {
  if (!env.ROWS_CONLLU) return null;
  if (!env.ROWS_CODEC) throw new Error("set ROWS_CODEC to the model file ROWS_CONLLU was parsed with");
  const by = new Map(readConllu(env.ROWS_CONLLU).map((s) => [s.text, s.rows]));
  const parse = (text) => { const rows = by.get(key(text)); if (!rows) throw new Error(`no parse handed in for a sentence of ${text.length} characters`); return placed(text, rows); };
  return { name: `${path.basename(env.ROWS_CODEC)}:${hashOf(env.ROWS_CODEC)}`, parse };
}
/** stanzaRows({ python, models, work }) → the neural parser as the reader wants one: prefetch(texts) parses them in one go; a sentence not among them is
 *  parsed when asked, by the same models. What went in and came out is kept in `work`. */
export function stanzaRows({ python, models, work }) {
  const script = fileURLToPath(new URL("stanza-parse.py", import.meta.url)), model = path.join(models, "en/depparse/gum_charlm.pt"), by = new Map(); let n = 0;
  const prefetch = (texts) => {
    const want = [...new Set(texts.map(key))].filter((t) => t && !by.has(t)); if (!want.length) return;
    mkdirSync(work, { recursive: true }); const i = n++, inp = path.join(work, `texts-${i}.json`), out = path.join(work, `parse-${i}.conllu`);
    writeFileSync(inp, JSON.stringify(want)); execFileSync(python, ["-I", script, models, inp, out], { stdio: ["ignore", "ignore", "inherit"] });
    for (const s of readConllu(out)) by.set(s.text, s.rows);
  };
  const parse = (text) => { prefetch([text]); return placed(text, by.get(key(text))); };
  return { name: `stanza-gum:${hashOf(model)}`, prefetch, parse };
}
