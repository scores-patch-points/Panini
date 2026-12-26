// looked.mjs — what the experiments here ask the dictionary, asked and answered on the log (owner, 2026-12-25: "repos should never call each other and all just write to an instances shared pharos"; "Through the log, the
// action of using the dictionary records there which keeps it hotter"). They used to load the store's reader from janus's checkout.
//   panini.to_look_up → janus.looked_up   (INS·Figure)   on the log named "looked"; janus's own step answers: node <janus>/native/organs/hyperlexicon/asked-step.mjs <log folder> --stay --store <the store>
//   openLooked(dir) → { answer(ask) }     stands still until the answer is there. An ask already answered on the log is taken as it stands, so a kept log runs an experiment again without any dictionary
// Nothing asked in vain passes for a word the dictionary does not hold: no answer in `wait` seconds, a refusal, or answers of two dictionaries on one log end the run.
// env: PHAROS_LIB (the log library's module; no default).
import path from "node:path"; import { pathToFileURL } from "node:url";
export const ASK = "panini.to_look_up", ANSWER = "janus.looked_up", CELL = "INS·Figure", LOG = "looked";
export async function openLooked(dir, { wait = 900 } = {}) {
  const lib = process.env.PHAROS_LIB;
  if (!dir || !lib) throw new Error("refused: name the log folder the dictionary's step answers on, and set PHAROS_LIB to the log library's module; no defaults");
  const P = await import(lib.startsWith("file:") ? lib : pathToFileURL(path.resolve(lib)).href), h = P.open(LOG, { dir: path.resolve(dir), writer: "panini", members: false }), still = new Int32Array(new SharedArrayBuffer(4)), asked = new Map(), answered = new Map(), seen = new Set(), held = new Map(); let one = null;
  if (!P.hasKind(h, ASK)) P.weave(h, { cell: "DEF·Figure", kind: "kind", addr: `kind:${ASK}`, body: { name: ASK, cell: CELL } });
  const news = () => { const all = P.entries(h), gone = P.takenBack(all); for (const e of all) if (!seen.has(e.id) && !gone.has(e.id)) { seen.add(e.id); if (e.kind === ASK) asked.set(e.body.asks, e.id); if (e.kind === ANSWER && e.by === "janus") answered.set(e.body.ask, e.body); } };
  return { answer(ask) { const key = JSON.stringify(ask); if (held.has(key)) return held.get(key); const asks = P.putBlob(h, Buffer.from(JSON.stringify([ask]))); news();
    const id = asked.get(asks) ?? P.weave(h, { cell: CELL, kind: ASK, addr: `to_look_up:${asks}`, body: { asks, n: 1 } }).id; for (let left = wait * 100; !answered.has(id); left--) { if (left <= 0) throw new Error(`refused: the dictionary did not answer in ${wait} seconds. Is janus's step running on this log?`); Atomics.wait(still, 0, 0, 10); news(); }
    const a = answered.get(id); if (a.refused) throw new Error(`refused by the dictionary: ${a.refused}`); if (one !== null && one !== a.dictionary) throw new Error("refused: two dictionaries have answered on this log"); one = a.dictionary; const out = JSON.parse(P.getBlob(h, a.answers).toString("utf8"))[0]; held.set(key, out); return out; } };
}
