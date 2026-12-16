// marker-translation.mjs — THE MARKER TRANSLATION TABLE: every grammatical marker that Universal Dependencies and UniMorph name, joined where they mean the same, set against the
// three cubes, with the markers that nest kept as nested paths, and with every source FINGERPRINTED.
//
//   node reading/marker-translation.mjs --ud <UD docs folder> --unimorph <um-canonicalize folder> --wals <WALS cldf folder> --grambank <Grambank cldf folder> [--out tables/marker-translation.json]
//
// The folders are handed in; nothing is looked for on disk (rule 15). Nothing is typed in that the sources or the treebank tables do not say, except the three hand layers named in
// the output (marker-layers.mjs, marker-crosswalk.mjs, marker-candidates.mjs), which are fingerprinted too and are every one of them a typed gap until something measures them (rules 13 and 14).
//
// FINGERPRINTS. Every file read is hashed (sha256 of its bytes) and listed under its source, with the source's commit and licence file hash; a source's `fingerprint` is the hash of its
// sorted "path, hash" lines. Each row names the file it came from and that file's hash. The hand layers are hashed. The table's own `fingerprint` is the hash of the table without it.
// reader/tests/marker-translation.test.mjs recomputes all of it, so a layer edited, a source re-read or a row changed without rebuilding is caught there.
//
// FOUR STATES. A typed value on an axis is superposed (live candidates disagree: it narrows nothing and keeps them; marker-candidates.mjs), marked (a mark fixed it), inferred (structure, a paradigm, a default, a word or an omission narrowed it; marker-typing.mjs), or open.
// Open is the base, not a blank: an unmarked slot holds every position at once and marking only narrows it. A row here carries marked and open; inferred arises when a figure is typed.
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { MARKS, AXES, compose } from "./marker-layers.mjs";
import { CATEGORY, VALUE } from "./marker-crosswalk.mjs";
import { CANDIDATES, statusOf } from "./marker-candidates.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, "..");
export const sha = (buf) => crypto.createHash("sha256").update(buf).digest("hex");

// ── reading, with a hash for every file ──────────────────────────────────────────────────────────────────────────────────────────
export function source(id, name, url, dir, licenceFile) {
  const files = [], commit = (() => { try { return execFileSync("git", ["-C", dir, "rev-parse", "HEAD"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim(); } catch { return null; } })();
  const read = (rel, { raw = false } = {}) => { const buf = fs.readFileSync(path.join(dir, rel)); files.push({ path: rel, sha256: sha(buf), bytes: buf.length }); return raw ? buf : buf.toString("utf8"); };
  const lic = licenceFile ? sha(fs.readFileSync(path.join(dir, licenceFile))) : null;
  return { id, name, url, commit, licenceFile, licenceSha256: lic, files, read, hash: (rel) => files.find((f) => f.path === rel)?.sha256 ?? null };
}
const rollup = (files) => sha([...files].sort((a, b) => (a.path < b.path ? -1 : 1)).map((f) => `${f.path}\t${f.sha256}`).join("\n"));
const describe = (s, licence) => ({ id: s.id, name: s.name, url: s.url, commit: s.commit, licence, licenceFile: s.licenceFile, licenceSha256: s.licenceSha256, files: s.files.length, bytes: s.files.reduce((n, f) => n + f.bytes, 0), fingerprint: rollup(s.files), fileHashes: s.files });

// ── parsers: each takes text, so a test can hand it a small fixture ──────────────────────────────────────────────────────────────
/** One UD feature page: its feature, its layer (Number-subj is Number, agreement with the subject), and every value it heads. */
export function udFeaturePage(text, file) {
  const [feature, layer = null] = path.basename(file, ".md").split("-");
  const values = [...text.matchAll(/^###\s+<a name="([^"]+)">`[^`]*`<\/a>:?\s*(.*)$/gm)].map((m) => ({ code: m[1], gloss: m[2].trim() })); // regex-ok: a heading of the UD docs
  return { feature, layer, values };
}
/** UD's list of every feature any language uses, one entry per label (a label listed twice is merged): [{ label, languages: [code, …], universal }]. */
export function udFeatureList(text) {
  const by = new Map();
  for (const m of text.matchAll(/^- label: '([^']*)'\n  filename: '[^']*'\n  languages:\n((?:  - label: '[^']*'\n)+)/gm)) { // regex-ok: the UD docs' feature list
    const langs = [...m[2].matchAll(/label: '([^']*)'/g)].map((x) => x[1]), e = by.get(m[1]) ?? { label: m[1], languages: new Set(), universal: false}; // regex-ok
    langs.forEach((l) => (l === "u/feat" ? (e.universal = true) : e.languages.add(l.replace(/\/feat$/, "")))); // regex-ok: the docs' language-page label
    by.set(m[1], e);
  }
  return [...by.values()].map((e) => ({ label: e.label, languages: [...e.languages].sort(), universal: e.universal }));
}
/** UniMorph's tags.yaml: { category: [tag, …] }. */
export function unimorphCategories(text) {
  const block = text.replace(/^\uFEFF/, "").split("categories:")[1].split("\nordering:")[0], out = {}; let cur = null;
  for (const line of block.split("\n")) {
    if (!line.trim() || line.trim().startsWith("#")) continue;
    if (/^ {2}\S/.test(line)) { cur = line.trim().replace(/:$/, "").replace(/^'|'$/g, ""); out[cur] = []; } // regex-ok: yaml indentation
    else if (cur && /^ {4}- /.test(line)) out[cur].push(line.trim().slice(2).replace(/^'|'$/g, "")); // regex-ok
  }
  return out;
}
/** A CSV file as rows of objects (quotes, escaped quotes and newlines inside quotes are handled). */
export function csv(text) {
  const rows = []; let row = [], cell = "", q = false;
  for (let i = 0; i < text.length; i += 1) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i += 1; } else q = false; } else cell += c; }
    else if (c === '"') q = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n") { row.push(cell.replace(/\r$/, "")); rows.push(row); row = []; cell = ""; } // regex-ok: a line end
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const [head, ...rest] = rows;
  return rest.filter((r) => r.length === head.length).map((r) => Object.fromEntries(head.map((h, i) => [h, r[i]])));
}

// ── the hand layers, joined to the UD rows by feature and code ───────────────────────────────────────────────────────────────────
const UD_FEATURE = { Evidentiality: "Evident", Definiteness: "Definite" };
const udFeatureOf = (m) => UD_FEATURE[m.feature] ?? m.feature;
const axesOf = (fixes) => Object.fromEntries(Object.keys(AXES).map((ax) => [ax, ax in fixes ? { state: "marked", value: fixes[ax], from: "mark" } : { state: "open", value: null, from: null }]));
const cubeOf = (m) => ({ axes: axesOf(m.fixes), holocube: { slot: m.holo?.slot ?? null, operator: m.holo?.operator ?? null, grain: m.holo?.grain ?? null }, basis: m.basis, note: m.note || null });


/** Give a placed row its candidates: its own placement is the first, the alternatives in marker-candidates.mjs follow, each with its evidence and a status computed from it. An axis they disagree on is superposed. */
function withCandidates(r) {
  const entry = CANDIDATES[r.id], names = Object.keys(AXES);
  const fixesOf = (axes) => Object.fromEntries(Object.entries(axes).filter(([, v]) => v.state === "marked").map(([a, v]) => [a, v.value]));
  const cands = [{ id: "original", axes: fixesOf(r.cube.axes), holocube: r.cube.holocube, basis: r.cube.basis, evidence: entry?.original ?? [] },
    ...(entry?.alternatives ?? []).map((a) => ({ id: a.id, axes: a.axes, holocube: { slot: a.holo?.slot ?? null, operator: null, grain: null }, basis: a.basis, evidence: a.evidence }))]
    .map((c) => ({ ...c, status: statusOf(c.evidence) }));
  for (const ax of names) {
    const vals = [...new Set(cands.map((c) => c.axes[ax] ?? null))].sort((x, y) => (x === null ? 1 : y === null ? -1 : x - y));
    r.cube.axes[ax] = vals.length > 1 ? { state: "superposed", value: null, from: null, values: vals, candidates: cands.filter((c) => (c.axes[ax] ?? null) !== null).map((c) => c.id) }
      : vals[0] === null ? { state: "open", value: null, from: null } : { state: "marked", value: vals[0], from: "mark" };
  }
  r.cube.candidates = cands; r.cube.status = cands[0].status;
}

/** build({ ud, unimorph, wals, grambank, tables }) → the table. Each of the four is a folder; `tables` is Panini's own tables folder. */
export function build({ ud, unimorph, wals, grambank, tables = path.join(ROOT, "tables") }) {
  const U = source("ud-docs", "Universal Dependencies documentation", "https://github.com/UniversalDependencies/docs", ud, "LICENSE.txt");
  const M = source("unimorph-spec", "UniMorph tag specification (um-canonicalize)", "https://github.com/unimorph/um-canonicalize", unimorph, "LICENSE.txt");
  const W = source("wals", "World Atlas of Language Structures (CLDF)", "https://github.com/cldf-datasets/wals", path.dirname(wals), "LICENSE");
  const G = source("grambank", "Grambank (CLDF)", "https://github.com/grambank/grambank", path.dirname(grambank), "LICENSE");
  const P = source("panini-featctx", "Panini's own UD feature tables (verbal markers, counts only)", "https://github.com/scores-patch-points/Panini", tables, null);

  // UniMorph
  const um = unimorphCategories(M.read("um_canonicalize/tags.yaml")), umHash = M.hash("um_canonicalize/tags.yaml");
  // UD: universal feature pages, and the list of every feature any language uses
  const pages = fs.readdirSync(path.join(ud, "_u-feat")).filter((f) => f.endsWith(".md")).sort().map((f) => ({ file: `_u-feat/${f}`, ...udFeaturePage(U.read(`_u-feat/${f}`), f) }));
  const list = udFeatureList(U.read("_data/features.yaml"));

  // counts from Panini's own verbal tables
  const featctx = fs.readdirSync(tables).filter((f) => /^ud-featctx-.*\.json\.gz$/.test(f)).sort(); // regex-ok: a file name of this repo's own tables
  const slots = [], atomLangs = new Map(), tuples = new Map(), languages = [];
  for (const f of featctx) {
    const g = JSON.parse(zlib.gunzipSync(P.read(f, { raw: true })).toString("utf8"));
    if (!slots.length) slots.push(...g.verbal); else if (slots.join() !== g.verbal.join()) throw new Error(`${f}: its verbal slots differ from the others`);
    languages.push({ code: g.code, treebank: g.treebank });
    for (const v of Object.values(g.form)) {
      const parts = v.split("|"); if (parts.length !== slots.length) continue;
      const set = tuples.get(v) ?? new Set(); set.add(g.code); tuples.set(v, set);
      parts.forEach((p, i) => p.split(",").filter(Boolean).forEach((x) => { const k = `${slots[i]}=${x}`, s = atomLangs.get(k) ?? new Set(); s.add(g.code); atomLangs.set(k, s); }));
    }
  }

  const layerFor = new Map(MARKS.filter((m) => m.kind !== "role").map((m) => [`${udFeatureOf(m)}=${m.code}`, m]));
  const rows = [], taken = new Set(), matchedTags = new Set();
  for (const p of pages) {
    for (const v of p.values) {
      const key = `${p.feature}=${v.code}`, layered = p.layer ? `${p.feature}[${p.layer}]=${v.code}` : key;
      const tag = !p.layer && VALUE[p.feature]?.[v.code] ? { category: CATEGORY[p.feature], tag: VALUE[p.feature][v.code] } : null;
      if (tag) { if (!um[tag.category]?.includes(tag.tag)) throw new Error(`crosswalk: UniMorph has no ${tag.category}/${tag.tag} (for UD ${key})`); matchedTags.add(`${tag.category}/${tag.tag}`); }
      const m = !p.layer ? layerFor.get(key) : null; if (m) taken.add(key);
      const n = atomLangs.get(key) ?? null;
      rows.push({ id: `UD:${layered}`, system: "Universal Dependencies", kind: "value", dimension: p.feature, layer: p.layer, value: v.code, name: v.gloss || null, unimorph: tag,
        source: { id: U.id, file: p.file, sha256: U.hash(p.file) }, attested: n ? { languages: n.size, codes: [...n].sort() } : null,
        ...(m?.kind === "case" ? { types: m.types, when: m.when || null, rule: m.rule, sanskrit: m.sanskrit } : {}),
        cube: m ? cubeOf(m) : null });
    }
  }
  for (const [f, vals] of Object.entries(VALUE)) for (const c of Object.keys(vals)) if (!rows.some((r) => r.id === `UD:${f}=${c}`)) throw new Error(`crosswalk: no UD feature page heads ${f}=${c}`);
  for (const [key, m] of layerFor) if (!taken.has(key)) throw new Error(`marker-layers: ${m.feature} ${m.value} (${key}) is not a value any UD feature page heads`);
  for (const f of list.filter((x) => !x.universal)) rows.push({ id: `UD:${f.label}`, system: "Universal Dependencies", kind: "feature", dimension: f.label, layer: null, value: null, name: null, unimorph: null,
    source: { id: U.id, file: "_data/features.yaml", sha256: U.hash("_data/features.yaml") }, attested: null, languagesUsing: f.languages.length, cube: null });
  for (const [category, tags] of Object.entries(um)) for (const tag of tags) if (!matchedTags.has(`${category}/${tag}`))
    rows.push({ id: `UM:${category}:${tag}`, system: "UniMorph", kind: "value", dimension: category, layer: null, value: tag, name: null, unimorph: { category, tag },
      source: { id: M.id, file: "um_canonicalize/tags.yaml", sha256: umHash }, attested: null, cube: null });
  for (const m of MARKS.filter((x) => x.kind === "role")) rows.push({ id: `PAN:role:${m.value.split(" ")[0]}`, system: "Pāṇini", kind: "role", dimension: "Role (kāraka)", layer: null, value: m.value, name: null, unimorph: null,
    source: { id: "marker-layers", file: "reading/marker-layers.mjs", sha256: sha(fs.readFileSync(path.join(HERE, "marker-layers.mjs"))) }, attested: null, cube: cubeOf(m) });

  for (const r of rows) if (r.cube) withCandidates(r);

  // nested verbal paths, from the verbal tables: a path is a tuple of slots, and it nests under the same tuple with its last marked slot cleared
  const byCode = (slot, code) => layerFor.get(`${slot}=${code}`) ?? { fixes: {} };
  const paths = [...tuples.entries()].sort(([a], [b]) => (a < b ? -1 : 1)).map(([tuple, langs]) => {
    const parts = tuple.split("|"), last = parts.map((p, i) => (p ? i : -1)).reduce((a, b) => Math.max(a, b), -1);
    const parent = last < 0 ? null : parts.map((p, i) => (i === last ? "" : p)).join("|");
    const atoms = parts.flatMap((p, i) => p.split(",").filter(Boolean).map((x) => byCode(slots[i], x)));
    const c = compose(atoms);
    return { tuple, languages: langs.size, codes: [...langs].sort(), parent, parentAttested: parent === null ? null : tuples.has(parent), fixes: c.fixes, conflicts: c.conflicts };
  });
  const dims = slots.map((_, i) => new Set([...tuples.keys()].flatMap((t) => t.split("|")[i].split(",").filter(Boolean))).size), possible = dims.reduce((n, d) => n * (d + 1), 1);

  // typology: which features WALS and Grambank record. They are not assigned to a dimension: doing that by name would be classification by pattern (rule 14).
  const typology = (S, dir, id) => { const P_ = csv(S.read(`cldf/parameters.csv`)), C_ = csv(S.read(`cldf/codes.csv`)), L_ = csv(S.read(`cldf/languages.csv`)); return { source: id, features: P_.length, codes: C_.length, languages: L_.length, list: P_.map((p) => ({ id: p.ID, name: p.Name, dimension: null })) }; };
  const wt = typology(W, wals, "wals"), gt = typology(G, grambank, "grambank");

  const hand = ["marker-layers.mjs", "marker-crosswalk.mjs", "marker-candidates.mjs"].map((f) => ({ path: `reading/${f}`, sha256: sha(fs.readFileSync(path.join(HERE, f))) }));
  const out = {
    schema: "MarkerTranslation@1", exploratory: true,
    note: "A floor, not a total. The attested counts come from 38 languages' verbal tables only; the inventories name more markers than any treebank shows. Every placement on a cube is a typed gap until measured (rules 13 and 14).",
    states: { superposed: "live candidates disagree on this axis: it narrows nothing, and keeps the candidates for a later measurement to collapse; weights are never typed in", marked: "a mark fixed it", inferred: "structure, a paradigm, a default, a word or an omission narrowed it, with the carrier and rule recorded (marker-typing.mjs)", open: "the base: an unmarked slot holds every position at once; marking only narrows it", rule: "a mark beats an inference; an inference never counts as a mark" },
    cubes: { small: ["Server (+1)", "Operand (−1)", "Pattern (√2)"], middle: AXES, big: { operators: ["NUL", "SIG", "INS", "SEG", "CON", "SYN", "DEF", "EVA", "REC"], grains: ["Ground", "Figure", "Pattern"] } },
    sources: [describe(U, "Apache-2.0"), describe(M, "Apache-2.0"), describe(W, "CC-BY-4.0"), describe(G, "CC-BY-4.0"), describe(P, "CC BY-SA 4.0 (counts only; the treebanks are named in each table)")],
    handLayers: hand,
    languages,
    verbal: { slots, singleValues: dims, possibleTuples: possible, attestedTuples: paths.length, share: +(paths.length / possible).toFixed(5), conflicts: paths.filter((p) => p.conflicts.length).length, parentAttested: paths.filter((p) => p.parentAttested).length },
    typology: [wt, gt],
    summary: { rows: rows.length, ud: rows.filter((r) => r.system === "Universal Dependencies").length, unimorphOnly: rows.filter((r) => r.system === "UniMorph").length, crosswalked: rows.filter((r) => r.unimorph && r.system === "Universal Dependencies").length, placed: rows.filter((r) => r.cube).length },
    rows, paths,
  };
  return { ...out, fingerprint: sha(JSON.stringify(out)) };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const arg = (n) => { const i = process.argv.indexOf(`--${n}`); return i > -1 ? process.argv[i + 1] : null; };
  const [ud, unimorph, wals, grambank] = ["ud", "unimorph", "wals", "grambank"].map(arg);
  if (!ud || !unimorph || !wals || !grambank) { console.error("usage: node reading/marker-translation.mjs --ud <UD docs folder> --unimorph <um-canonicalize folder> --wals <WALS cldf folder> --grambank <Grambank cldf folder> [--out file]\nNo folder is defaulted: say where each source is."); process.exit(2); }
  const t = build({ ud, unimorph, wals, grambank }), out = arg("out") ?? path.join(ROOT, "tables", "marker-translation.json");
  fs.writeFileSync(out, JSON.stringify(t, null, 1) + "\n");
  console.log(`${t.summary.rows} rows (${t.summary.ud} UD, ${t.summary.unimorphOnly} UniMorph only; ${t.summary.crosswalked} crosswalked, ${t.summary.placed} placed), ${t.paths.length} nested verbal paths; fingerprint ${t.fingerprint.slice(0, 16)}`);
}
