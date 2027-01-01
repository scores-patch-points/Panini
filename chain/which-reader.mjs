#!/usr/bin/env node
// which-reader.mjs: THE READER SAYS WHICH READER IT IS, as an entry of its own on the log (owner, 2026-12-25: "repos should never call each other and all just write to an instances
// shared pharos"). Whoever keeps readings must know whether the reader that made them is the one reading now. It used to open this checkout and hash its folders to find out; now it reads this entry, and
// is told WHICH entry by the instance that started this step, so an older reader's entry on the same log is never taken for this one's.
//   panini.reader  (INS·Figure)  addr reader:<stamp>   body { stamp, record, node, settings }
//     stamp     sha256 of all that a full reading is made from, but for the dictionary's own state: every file of the reader's folders, every prior, the reader's settings, the pack's file name, Node's version.
//               The same reader in another place has the same stamp. The dictionary is not in it: its door says its own head, and whoever keeps a reading adds that
//     record    the first 16 hex of the sha256 of eval/reading-baseline/BASELINE.json, or null where a copy has none
//     settings  the NAMES of the settings that were counted, never their values
//   panini.reader_before  (INS·Figure)  body { reader, name }, resting on the entry above   the name a store of sentence rows had for this reader before 2026-12-24: 16 hex of the sha1 of these folders
//               by content, the English parser, the pack's file name and Node's version. Written only when asked for (--before), for whoever must tell whether a store that old holds this reader's rows
// usage: node chain/which-reader.mjs <logdir> <log's name> [--before]      prints { "panini": "reader", "id", "stamp", "added" }; run again by the same reader it adds nothing
// env: PHAROS_LIB (the log library's module, a path or a file URL) or PHAROS_REPO (its checkout); no default. KHORA_PRIORS_DIR, and the settings the reader itself will be run with.
// TYPED GAPS: settings are picked out by how their names begin; a named file over 16 MB (the dictionary pack) counts by its name and size, a named folder only as a folder; what the reader opens from anywhere else is not seen.
import fs from "node:fs"; import path from "node:path"; import { createHash } from "node:crypto"; import { fileURLToPath, pathToFileURL } from "node:url";
export const KIND = "panini.reader", BEFORE = "panini.reader_before", CELL = "INS·Figure";
const ROOT = fileURLToPath(new URL("..", import.meta.url)), PARTS = ["reader/reading.js", "reader/adapters", "reader/kernel", "reader/organs", "reader/the-fold", "reader/memory", "reader/priors-shipped", "tables", "scripts/wiktionary"], RECORD = "eval/reading-baseline/BASELINE.json";
const SETTING = /^(FOLD|KHORA|PANINI|JANUS|PENELOPE|WIKTIONARY|WORD)_/, BIG = 16 << 20; // regex-ok: names of settings, not language. The log's own (PHAROS_...) and the door's address are no part of a reading
const sha = (b) => createHash("sha256").update(b).digest("hex");
/** every file at or under a path, by its place under `from` and its bytes, in the order of their names; what is not there adds nothing */
function add(h, from, at) { let st; try { st = fs.statSync(at); } catch { return; } if (st.isDirectory()) for (const n of fs.readdirSync(at).sort()) add(h, from, path.join(at, n)); else h.update(`${path.relative(from, at)}\0${sha(fs.readFileSync(at))}\n`); }
/** a setting's value as it bears on a reading: a named file is its bytes, so the same reader elsewhere is the same reader */
function worth(v) { let p = String(v); if (p.startsWith("file:")) { try { p = fileURLToPath(p); } catch { return p; } } if (!path.isAbsolute(p)) return p; let st; try { st = fs.statSync(p); } catch { return "absent"; } return st.isDirectory() ? "folder" : st.size > BIG ? `file ${path.basename(p)} ${st.size}` : `file ${sha(fs.readFileSync(p))}`; }
/** whichReader(env, root) → { stamp, record, node, settings }. Without the priors folder a reader cannot be told, and that is refused */
export function whichReader(env = process.env, root = ROOT) {
  const priors = env.KHORA_PRIORS_DIR; if (!priors || !fs.existsSync(priors)) throw new Error("KHORA_PRIORS_DIR names no folder: which reader this is cannot be told without its priors");
  const h = createHash("sha256"), names = Object.keys(env).filter((k) => SETTING.test(k)).sort(); for (const p of PARTS) add(h, root, path.join(root, p)); h.update("priors\n"); add(h, priors, priors);
  h.update(`${path.basename(env.WIKTIONARY_PACK ?? "")} ${process.versions.node}\n`); for (const k of names) h.update(`${k}=${worth(env[k])}\n`);
  let record = null; try { record = sha(fs.readFileSync(path.join(root, RECORD))).slice(0, 16); } catch { /* no record in this copy: null, said as such */ }
  return { stamp: h.digest("hex"), record, node: process.versions.node, settings: names };
}
/** sayWhich({ P, dir, name, is }) → { id, stamp, added }: the entry, written once for a reader */
export function sayWhich({ P, dir, name, is }) {
  const h = P.open(name, { dir, writer: "panini", only: (k) => k === KIND }); if (!P.hasKind(h, KIND)) P.weave(h, { cell: "DEF·Figure", kind: "kind", addr: `kind:${KIND}`, body: { name: KIND, cell: CELL } });
  const addr = `reader:${is.stamp}`, all = P.entries(h), gone = P.takenBack(all), had = all.findLast((e) => e.kind === KIND && e.by === "panini" && e.addr === addr && !gone.has(e.id) && P.canonical(e.body) === P.canonical(is));
  return { id: (had ?? P.weave(h, { cell: CELL, kind: KIND, addr, body: is })).id, stamp: is.stamp, added: had ? 0 : 1 };
}
/** the name a store of this reader's sentence rows had before 2026-12-24, or null without its English parser: kept word for word as it was worked out then, so an old folder can still be known */
export function nameBefore(env = process.env, root = ROOT) {
  const parser = path.join(env.KHORA_PRIORS_DIR ?? "", "ud-parser-eng-ewt.json.gz"); if (!fs.existsSync(parser)) return null; const h = createHash("sha1"), walk = (f) => { let st; try { st = fs.statSync(f); } catch { return; } if (st.isDirectory()) for (const n of fs.readdirSync(f).sort()) walk(path.join(f, n)); else h.update(`${path.relative(root, f)}\0`).update(fs.readFileSync(f)); };
  for (const p of [...PARTS, "package.json"]) walk(path.join(root, p)); return h.update(createHash("sha1").update(fs.readFileSync(parser)).digest("hex")).update(`${path.basename(env.WIKTIONARY_PACK ?? "")} ${process.versions.node}`).digest("hex").slice(0, 16);
}
/** sayBefore({ P, dir, name, reader, was }) → the id of the entry that says it, written once */
export function sayBefore({ P, dir, name, reader, was }) {
  const h = P.open(name, { dir, writer: "panini", only: (k) => k === BEFORE }), body = { reader, name: was }; if (!P.hasKind(h, BEFORE)) P.weave(h, { cell: "DEF·Figure", kind: "kind", addr: `kind:${BEFORE}`, body: { name: BEFORE, cell: CELL } });
  const all = P.entries(h), gone = P.takenBack(all), had = all.findLast((e) => e.kind === BEFORE && e.by === "panini" && !gone.has(e.id) && P.canonical(e.body) === P.canonical(body)); return (had ?? P.weave(h, { cell: CELL, kind: BEFORE, addr: `reader_before:${reader}`, of: [reader], body })).id;
}
if (process.argv[1] && fs.existsSync(process.argv[1]) && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url))) { // run as a command, by whatever path
  const [dir, name, more] = process.argv.slice(2), refuse = (why) => { console.error(`refused: ${why}`); process.exit(2); }; if (!dir || !name || (more && more !== "--before")) refuse("usage: node chain/which-reader.mjs <logdir> <log's name> [--before]");
  const lib = process.env.PHAROS_LIB ? (process.env.PHAROS_LIB.startsWith("file:") ? fileURLToPath(process.env.PHAROS_LIB) : path.resolve(process.env.PHAROS_LIB)) : process.env.PHAROS_REPO ? path.join(process.env.PHAROS_REPO, "lib/pharos.mjs") : null;
  if (!lib) refuse("set PHAROS_LIB (the log library's module) or PHAROS_REPO (its checkout): the reader holds no log library of its own"); if (!fs.existsSync(lib)) refuse(`the log library is not at ${lib}`);
  let is; try { is = whichReader(); } catch (e) { refuse(e.message); }
  const P = await import(pathToFileURL(lib).href), at = path.resolve(dir), told = sayWhich({ P, dir: at, name, is });
  if (more) sayBefore({ P, dir: at, name, reader: told.id, was: nameBefore() });
  console.log(JSON.stringify({ panini: "reader", ...told }));
}
