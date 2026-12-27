// the-fold/prior-source.mjs — THE ONE DOOR THE READER'S PRIORS COME THROUGH (2026-10-24).
//
// Every prior is data in one home, <workspace root>/janus/priors (priors-home.js). Before this door, six reading modules each
// opened that directory with node:fs (language-grammar, langid, priors-home, read-quality, reading-rules, reader-bundle), so the
// reader could not load in a page and every browser surface kept its own port of the loader (the Holodeck's holodeck-reader.js,
// its reading-rules.js shim). Now every one of them asks this door for a prior BY NAME, and the door is the only code that knows
// where the bytes are:
//   · under Node it reads the home directory (KHORA_PRIORS_DIR overrides; a vendored tree with no janus beside it reads its own
//     native/priors copy, and one with both reads janus first, then its own copy for a name janus lacks);
//   · in a page there is no file system, so the door fetches from the vendored native/priors beside this file. A read is
//     synchronous (the organs read priors inside synchronous calls), so a page names the files it will read and awaits
//     `preloadPriors(names)` once, before reading. reading-rules.json is preloaded here, because three modules read it at their own
//     top level.
// An absent prior is null, never a throw and never a guessed table: the caller keeps its typed gap. A name a page asked for without
// preloading it is recorded (priorMisses) so the page can see what it forgot rather than read bare in silence.
//
//   priorJson(name)              → the parsed prior, or null
//   priorNames()                 → the prior file names this door can serve
//   priorsHome()                 → { dir, base, kind }: where the door reads (dir under Node, base URL in a page)
//   readJsonAt(dir, name)        → a prior from an explicit directory (Node only; tests and eval scripts that pass a dir)
//   preloadPriors(names)         → (page) fetch these names once; resolves to { loaded, missing }
//   setPriorSource(src | null)   → replace the door ({ read(name) → json|null, list() → names }); null restores the default
//   priorMisses()                → names read but never preloaded (page), for the caller's own gap report
//   priorGeneration()            → bumps whenever the door's contents change, so a module that builds from priors can rebuild

export const IS_NODE = typeof process !== "undefined" && !!process.versions?.node && typeof window === "undefined";
const fs = IS_NODE ? (await import("node:fs")).default : null;
const path = IS_NODE ? (await import("node:path")).default : null;
const url = IS_NODE ? await import("node:url") : null;
const os = IS_NODE ? (await import("node:os")).default : null;

/** A file the library holds and this repository does not: data not cleared to move here, or that the library itself distributes. The library is handed in as
 *  FOLD_LIBRARY, with no default (nexus rule 15: this repository looks for no other). Without it the path names nothing, so the file is the caller's typed gap,
 *  as before. Node only; null in a page. */
export const libraryFile = (...parts) => (IS_NODE ? path.join(path.resolve(process.env.FOLD_LIBRARY || url.fileURLToPath(new URL("../../.library-not-given", import.meta.url))), ...parts) : null);

function nodeHome() {
  const here = path.dirname(url.fileURLToPath(import.meta.url));
  // ONE PRIORS-HOME RULE: KHORA_PRIORS_DIR, handed in with no default; else priors vendored here (reader/priors), else nothing is there and the gaps say so.
  const dir = process.env.KHORA_PRIORS_DIR || path.join(here, "..", "priors");
  // priors this repo SHIPS (derived by a script here from a received treebank, with its giver and licence in the file): priors-shipped, read last
  const shipped = path.join(here, "..", "priors-shipped");
  // priors this repo does not ship, because their source forbids commercial use or is not established: the library holds them (derived-priors/reader-held-back),
  // at FOLD_LIBRARY, read last. Without it each is the caller's typed gap.
  const library = libraryFile("derived-priors", "reader-held-back");
  return { kind: "fs", dir, shipped: fs.existsSync(shipped) ? shipped : null, library: fs.existsSync(library) ? library : null, base: null };
}

const HOME = IS_NODE ? nodeHome() : { kind: "fetch", dir: null, base: new URL("../priors/", import.meta.url).href };

export function readJsonAt(dir, name) {
  if (!fs || !dir) return null;
  try { return JSON.parse(fs.readFileSync(path.join(dir, name), "utf8")); } catch { return null; }
}

// A directory's listing, remembered while the directory itself is unchanged (its mtime moves when a file is added or removed). Every grammarFor / stemOf / languageContextFor asked which stems have priors,
// and each ask listed the whole priors directory (1,957 files on the real home): 1.15 s of a 12 s read (cpu profile, EXPLORATORY).
const LISTED = new Map();
const listAt = (dir) => { try { if (!dir) return []; const m = fs.statSync(dir).mtimeMs, c = LISTED.get(dir); if (c && c.m === m) return c.names; const names = fs.readdirSync(dir); LISTED.set(dir, { m, names }); return names; } catch { return []; } };
const fsSource = () => ({
  read: (name) => readJsonAt(HOME.dir, name) ?? (HOME.shipped ? readJsonAt(HOME.shipped, name) : null) ?? (HOME.library ? readJsonAt(HOME.library, name) : null),
  list: () => [...new Set([...listAt(HOME.dir), ...listAt(HOME.shipped), ...listAt(HOME.library)])],
});

// the page's source: what was fetched, by name; a read of anything else is a recorded miss
const fetched = new Map();
const misses = new Set();
const fetchSource = () => ({
  read: (name) => { if (fetched.has(name)) return fetched.get(name); misses.add(name); return null; },
  list: () => [...fetched.keys()].filter((n) => fetched.get(n) != null),
});

let source = IS_NODE ? fsSource() : fetchSource();
const cache = new Map();
let generation = 0, handed = false;
export const priorGeneration = () => generation;

/** let a prior's parsed JSON go, once what it was read for is built; asked again, it is read again */
export const forgetPrior = (name) => void cache.delete(name);
export function priorJson(name) {
  if (!cache.has(name)) cache.set(name, source.read(name) ?? null);
  return cache.get(name);
}
/** which file a prior is read from, and its state ("path|size|mtime"): what a derived cache is keyed by. null in a page, with a handed-in source, or when no file holds it. */
export function priorStamp(name) {
  if (!IS_NODE || handed) return null;
  for (const dir of [HOME.dir, HOME.shipped, HOME.library]) { if (!dir) continue; try { const f = fs.realpathSync(path.join(dir, name)), s = fs.statSync(f); return `${f}|${s.size}|${s.mtimeMs}`; } catch { /* the next home */ } }
  return null;
}
export const priorNames = () => { try { return source.list() ?? []; } catch { return []; } };
// A CODEC IS ENOUGH TO BE A KNOWN LANGUAGE (2026-12-25). Five published codecs (parser, tokenizer, grammar) had no word-class prior filed beside them (pos-<stem>.json), and the full reading door
// refused their languages as unknown. A codec holds the same knowledge: every form its treebank gave it, with the classes it met the form in. Where no prior is filed, one is read off the codec's own
// word list. It keeps no counts (the codec keeps none), so each class a form was met in counts one, and it says where it came from (provenance.fromCodec, and the codec's own held-out scores), so the
// read can say so (read-core: gap pos_prior_from_codec). Node only; a page keeps the typed gap.
const zlib = IS_NODE ? (await import("node:zlib")).default : null, fromCodec = new Map();
export const codecOf = (stem) => priorNames().filter((n) => n.startsWith(`ud-parser-${stem}-`) && n.endsWith(".json.gz")).sort()[0] ?? null;
export function posFromCodec(stem) {
  if (!IS_NODE || handed || !stem) return null; const name = codecOf(stem); if (!name) return null; const key = `${name}|${generation}`; if (fromCodec.has(key)) return fromCodec.get(key);
  let out = null;
  for (const dir of [HOME.dir, HOME.shipped, HOME.library]) { if (!dir) continue; let j; try { j = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(dir, name)))); } catch { continue; }
    const forms = {}; for (const k in j.lexicon?.form ?? {}) { const at = k.lastIndexOf("|"); if (at <= 0) continue; const w = k.slice(0, at); if (!Object.hasOwn(forms, w)) Object.defineProperty(forms, w, { value: {}, writable: true, enumerable: true, configurable: true }); forms[w][k.slice(at + 1)] = 1; }
    out = { schema: "POSPrior@1", language: stem, provenance: { giver: j.meta?.giver ?? (j.meta?.treebank ? `Universal Dependencies ${j.meta.treebank}` : null), fromCodec: name, heldOut: j.meta?.scores ?? null, trainedOn: j.meta?.trainedOn ?? null, note: "read off the codec's own word list: every class the treebank gave a form counts one (the codec keeps no counts)" }, forms }; break; }
  fromCodec.set(key, out); return out;
}
export const priorsHome = () => ({ kind: HOME.kind, dir: HOME.dir, base: HOME.base });
export const PRIORS_HOME = HOME;
export const priorMisses = () => [...misses];

export function setPriorSource(src = null) {
  source = src ?? (IS_NODE ? fsSource() : fetchSource()); handed = src != null;
  cache.clear(); generation++;
}

export async function preloadPriors(names = [], { base = HOME.base } = {}) {
  if (IS_NODE) return { loaded: names.filter((n) => priorJson(n) != null), missing: names.filter((n) => priorJson(n) == null) };
  const loaded = [], missing = [];
  await Promise.all([...new Set(names)].map(async (name) => {
    if (fetched.has(name)) { (fetched.get(name) != null ? loaded : missing).push(name); return; }
    let json = null;
    try { const r = await fetch(new URL(name, base)); if (r.ok) json = await r.json(); } catch { json = null; }
    fetched.set(name, json); cache.delete(name); misses.delete(name); generation++;
    (json != null ? loaded : missing).push(name);
  }));
  return { loaded, missing };
}

// three modules read the reading rules at their own top level (grain-typing, medium, surprise-gate), so a page has them first
if (!IS_NODE) await preloadPriors(["reading-rules.json"]);

// ---- NAMED REFUSALS AND THE HOMES (2026-12-01) -------------------------------------------------------------------------------------------------------------------------------------
// The owner's rule: everything's work goes straight to the pharos log, so what broke is findable there. This door does not know pharos; it offers a sink. Whoever holds the pharos (the-fold/pharos-gate.mjs) registers one, and every
// refusal below, and the homes a read was made from, reach the log. The how-to-get lines are what the needing repo declared in holon.json.
const HOW = Object.freeze({
  priors: "Set KHORA_PRIORS_DIR to a folder that holds them",
  tables: "The CC BY-SA tables are in this repository's tables/; or set FOLD_FEATCTX_DIR, or FOLD_FEATCTX_URL to fetch once and cache",
});
let sink = null;
/** onNeedRefused(fn | null): fn({ need, looked, how, code }) is called before a refusal is thrown (and by homesReport's holders), so the refusal is in the log */
export const onNeedRefused = (fn) => { sink = fn; };
const refuse = (need, looked, how) => {
  const e = new Error(`${need} is not held. Looked in: ${looked.join(", ") || "(nowhere: no home resolved)"}. ${how}`); e.code = "PRIOR_MISSING"; e.need = need; e.looked = looked; e.how = how;
  try { sink?.({ code: e.code, need, looked, how }); } catch { /* a failing sink must not hide the refusal */ }
  return e;
};
const homesList = () => [HOME.dir, HOME.shipped, HOME.library].filter(Boolean);
/** needPrior(name, { how }) -> the prior, or throws PRIOR_MISSING naming the file, every place looked, and how to get it. priorJson stays the soft read (null = a typed gap the caller keeps). */
export function needPrior(name, { how = HOW.priors } = {}) {
  const v = priorJson(name); if (v != null) return v;
  throw refuse(name, homesList(), how);
}
/** featctxDirs() -> the places a language's verbal-feature table (ud-featctx-<code>.json.gz) is looked for, in order: a named directory, this repository's tables, the codec cache, the priors homes */
export function featctxDirs() {
  if (!IS_NODE) return [];
  const own = path.join(path.dirname(url.fileURLToPath(import.meta.url)), "..", "..", "tables");
  const cache = process.env.FOLD_UD_CODECS || path.join(os.homedir(), ".fold", "ud-codecs");
  return [...new Set([process.env.FOLD_FEATCTX_DIR, own, cache, ...homesList()].filter(Boolean).map((p) => path.resolve(p)))];
}
const holds = (dir, re) => { try { return fs.readdirSync(dir).some((f) => re.test(f)); } catch { return false; } };
/** homesReport() -> where each home is, how it was chosen, whether it holds anything, and how to get it when it does not. Written into the read's pharos entry. */
export function homesReport() {
  if (!IS_NODE) return { kind: "fetch", priors: { base: HOME.base } };
  const chose = process.env.KHORA_PRIORS_DIR ? "env KHORA_PRIORS_DIR" : "none given";
  const priors = { dir: HOME.dir, chose, held: !!HOME.dir && holds(HOME.dir, /^pos-.*\.json$/), ...(!(HOME.dir && holds(HOME.dir, /^pos-.*\.json$/)) ? { how: HOW.priors } : {}) };
  const named = (d) => (d === path.resolve(process.env.FOLD_FEATCTX_DIR ?? "\0") ? "env FOLD_FEATCTX_DIR" : d === path.resolve(path.dirname(url.fileURLToPath(import.meta.url)), "..", "..", "tables") ? "this repository's tables" : d === path.resolve(process.env.FOLD_UD_CODECS ?? path.join(os.homedir(), ".fold", "ud-codecs")) ? "codec cache" : "priors home");
  const dirs = featctxDirs().map((d) => ({ dir: d, chose: named(d), held: holds(d, /^ud-featctx-.*\.json\.gz$/) }));
  return { kind: "fs", priors, tables: { dirs, held: dirs.some((d) => d.held), ...(dirs.some((d) => d.held) ? {} : { how: HOW.tables }) }, commit: process.env.GIT_COMMIT ?? null };
}
