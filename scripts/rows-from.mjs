// rows-from.mjs — another parser's reading handed in: ROWS_CONLLU a CoNLL-U file made beforehand (stanza-parse.py), ROWS_CODEC the model file it
// was made with. Each word is given its place in the sentence's text. A sentence the file lacks is a refusal, never a fall back to another parser.
import { createHash } from "node:crypto"; import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { execFileSync, spawn } from "node:child_process"; import { tmpdir } from "node:os"; import path from "node:path"; import { fileURLToPath, pathToFileURL } from "node:url";
import { readConllu } from "./conllu.mjs";
const key = (t) => t.split(/\s+/).filter(Boolean).join(" "); // regex-ok: white space only, as stanza-parse.py collapses it (a passage with line breaks was not found again)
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
// WHAT HAS BEEN PARSED IS REMEMBERED, in the pharos: one entry a sentence, addressed by what it was parsed with and a digest of the sentence, found through
// the log's index without reading the log. It is the run's own log unless READER_MEMORY names another folder, which several runs then share.
export async function parseMemory({ pharosRepo, dir }) {
  const P = await import(pathToFileURL(path.join(pharosRepo, "lib/pharos.mjs")).href), S = await import(pathToFileURL(path.join(pharosRepo, "lib/scoped.mjs")).href).catch(() => null);
  if (!S?.pick) return null;   // a pharos without the index: nothing is remembered, and every sentence is parsed
  const h = P.open("reading", { dir, writer: "panini" });
  const addr = (made, t) => `parse:${made}:${createHash("sha256").update(t).digest("hex")}`;
  return {
    recall: (made, texts) => { const want = new Map(texts.map((t) => [addr(made, t), t])); return S.pick(h, { addr: [...want.keys()] }).filter((e) => e.kind === "parse_remembered").map((e) => [want.get(e.addr), e.body.rows]); },
    keep: (made, parsed) => { if (!parsed.length) return; if (!P.hasKind(h, "parse_remembered")) P.weave(h, { cell: "DEF·Figure", kind: "kind", addr: "kind:parse_remembered", body: { name: "parse_remembered", cell: "INS·Figure" } });
      P.weaveMany(h, parsed.map(([t, rows]) => ({ cell: "INS·Figure", kind: "parse_remembered", addr: addr(made, t), body: { parser: made, rows } }))); },
  };
}

// THE PARSER STAYS RUNNING. Loading its models is nearly all of what a read costs, so one is left listening on a socket in the user's own temp folder, named
// after the python, the models and this script's bytes (a changed script or another model gets another server). It leaves by itself after
// STANZA_IDLE_SECONDS without a question (600: typed in). STANZA_SERVE=0 loads afresh each time. Same parser, same pipeline, either way.
const WAIT = 120;   // seconds to wait for a starting server before refusing: typed in
const pause = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
const ask = (sock, inp, out) => { try { execFileSync("curl", ["--silent", "--fail", "--unix-socket", sock, "--data-binary", `@${inp}`, "--output", out, "http://parser/"], { stdio: "ignore" }); return 0; } catch (e) { return e.status ?? -1; } };
function warm({ python, models, script }, inp, out) {
  const sock = path.join(tmpdir(), `stz-${createHash("sha256").update([python, path.resolve(models), readFileSync(script)].join("\u0000")).digest("hex").slice(0, 16)}.sock`);
  let status = ask(sock, inp, out);
  if (status === 22) throw new Error("the parser refused these sentences (its server answered with an error)");
  if (status === 0) return;
  const child = spawn(python, ["-I", script, "--serve", path.resolve(models), sock, process.env.STANZA_IDLE_SECONDS ?? "600"], { detached: true, stdio: "ignore" }); child.unref();
  for (const began = Date.now(); Date.now() - began < WAIT * 1000;) { pause(250); status = ask(sock, inp, out); if (status === 0) return; if (status === 22) throw new Error("the parser refused these sentences (its server answered with an error)"); }
  throw new Error(`the parser did not answer within ${WAIT} seconds; STANZA_SERVE=0 loads it afresh each time and shows its errors`);
}
/** stanzaRows({ python, models, work }) → the neural parser as the reader wants one: prefetch(texts) parses them in one go; a sentence not among them is
 *  parsed when asked, by the same models. What went in and came out is kept in `work`. */
export function stanzaRows({ python, models, work, memory = null }) {
  const script = fileURLToPath(new URL("stanza-parse.py", import.meta.url)), model = path.join(models, "en/depparse/gum_charlm.pt"), by = new Map(); let n = 0;
  const parser = `stanza-gum:${hashOf(model)}`, made = `${parser}:${hashOf(script)}`;   // what a remembered parse was made with: the model and the pipeline's script
  const prefetch = (texts) => {
    let want = [...new Set(texts.map(key))].filter((t) => t && !by.has(t)); if (!want.length) return;
    for (const [t, rows] of memory?.recall(made, want) ?? []) by.set(t, rows);   // a sentence parsed before is not parsed again
    want = want.filter((t) => !by.has(t)); if (!want.length) return;
    mkdirSync(work, { recursive: true }); const i = n++, inp = path.join(work, `texts-${i}.json`), out = path.join(work, `parse-${i}.conllu`);
    writeFileSync(inp, JSON.stringify(want));
    if (process.env.STANZA_SERVE === "0") execFileSync(python, ["-I", script, models, inp, out], { stdio: ["ignore", "ignore", "inherit"] }); else warm({ python, models, script }, inp, out);
    const fresh = readConllu(out).map((s) => [s.text, s.rows]); for (const [t, rows] of fresh) by.set(t, rows);
    memory?.keep(made, fresh);
  };
  const parse = (text) => { prefetch([text]); return placed(text, by.get(key(text))); };
  // what the pharos already remembers of these sentences, with nothing parsed: a sentence not remembered is null (the layered reader asks this before it asks for a parse)
  const recalled = (texts) => { const want = [...new Set(texts.map(key))].filter((t) => t && !by.has(t)); if (want.length) for (const [t, rows] of memory?.recall(made, want) ?? []) by.set(t, rows); return texts.map((t) => (by.has(key(t)) ? placed(t, by.get(key(t))) : null)); };
  return { name: parser, prefetch, parse, recalled };
}
