#!/usr/bin/env node
// splits.mjs: cuts every treebank a codec names into its parts, once, by seed, and seals the vault. Run it before anything else.
//   node scripts/improve/splits.mjs --state=<dir> [--priors=<label>=<dir>] [--only=<stem>,<stem>] [--seed=20261225]
// Env, no defaults: UD_TREEBANKS, KHORA_PRIORS_DIR. A language is a codec file in the priors (ud-parser-<stem>-*.json.gz); its treebank is the one the codec's own record names.
// The parts (the plan's):
//   fit        the train file. With no dev file: the fitting sentences whose place mod 10 is under 8. A fit sentence whose words also stand in another part is dropped (a twin).
//   select     the dev file, at most 300 sentences by seeded draw. With no dev file: place mod 10 = 8.
//   confirm-A  the baseline scout's held-out sample replayed exactly (same generator, same seed, first 300).
//   fresh      the held-out sentences after those 300, less those earlier work has read (eval/scoreboard/USED.tsv). They are shared out by the scoreboard's own rule (eval/scoreboard/splits.mjs shareOut):
//              one vault and one set of five folds in this repo, whichever program asks and whatever seed it is given (2026-12-25; before, this file drew a second vault of its own).
// Writes <state>/bank/SPLITS.tsv, <state>/bank/VAULT.tsv (the vault's checksum, recorded as it is drawn) and <state>/bank/lists/<stem>.json (places only, no text).
// A state folder that already holds a vault is never cut again: the vault is drawn once (pass --only for languages not yet cut).
import fs from "node:fs"; import path from "node:path"; import zlib from "node:zlib"; import { pathToFileURL, fileURLToPath } from "node:url";
import { ROOT, TYPED, args, need, refuse, stateDir, priorsArms, places, sha, rng, shuffle, seedOf, sentencesOf, readTsv, writeJson, readJson } from "./lib.mjs"; import { shareOut, usedKeys, mustHold, vaultKeys, keyOf } from "../../eval/scoreboard/splits.mjs";

export const WHOLE = "the whole test file", TENTH = "every tenth sentence (index mod 10 = 9)";
export const stemsOf = (priors) => [...new Set(fs.readdirSync(priors).filter((x) => x.startsWith("ud-parser-") && x.endsWith(".json.gz")).map((x) => x.split("-")[2]))].sort();
export const codecOf = (priors, stem) => path.join(priors, fs.readdirSync(priors).find((x) => x.startsWith(`ud-parser-${stem}-`) && x.endsWith(".json.gz")));
const pick = (dir, part) => (fs.existsSync(dir) ? fs.readdirSync(dir).find((x) => x.endsWith(`-ud-${part}.conllu`)) ?? null : null);
const sumOf = (list) => sha(list.map((s) => s.fh).join("\n")), setSum = (hashes) => sha([...hashes].sort().join("\n"));
export const fitSetOf = setSum;

// one language's parts, from its treebank folder and its codec's record. Pure: the same folder, record and seed give the same parts.
export function cut({ stem, dir, meta = {}, held = null, seed = TYPED.seed, cap = TYPED.cap, used = usedKeys() }) {
  const train = pick(dir, "train"), dev = pick(dir, "dev"), test = pick(dir, "test"), read = (f) => sentencesOf(fs.readFileSync(path.join(dir, f), "utf8")), ok = (s) => s.text && s.words.length;
  const parts = {}, put = (name, file, list) => (parts[name] = { file, idx: list.map((s) => s.index).sort((a, b) => a - b), sum: sumOf(list.slice().sort((a, b) => a.index - b.index)) });
  let fit, pool, heldAll, heldFile, fitFile, poolFile, others = [];
  if (train) { const T = read(train), D = dev ? read(dev) : null, X = test ? read(test) : []; fitFile = train; heldFile = test;
    const rule = held && held.file === test ? held.rule : meta.file === test ? TENTH : WHOLE; heldAll = X.filter((s) => rule === WHOLE || s.index % 10 === 9);
    if (D) { fit = T; pool = D; poolFile = dev; others = [...D, ...X]; } else { fit = T.filter((s) => s.index % 10 < 8); pool = T.filter((s) => s.index % 10 === 8); poolFile = train; others = [...T.filter((s) => s.index % 10 >= 8), ...X]; } }
  else { const sole = test ?? dev; if (!sole) throw new Error(`${path.basename(dir)}: no CoNLL-U file`); const A = read(sole), nine = A.filter((s) => s.index % 10 !== 9); fitFile = poolFile = heldFile = sole;
    heldAll = A.filter((s) => s.index % 10 === 9); fit = nine.filter((_, p) => p % 10 < 8); pool = nine.filter((_, p) => p % 10 === 8); others = [...nine.filter((_, p) => p % 10 >= 8), ...heldAll]; }
  const taken = new Set(others.map((s) => s.fh)), clean = fit.filter((s) => !taken.has(s.fh)), twins = fit.length - clean.length;
  const h = seedOf(seed, stem), select = shuffle(pool.filter(ok), rng(h ^ 0x9e3779b9)).slice(0, cap);
  const order = heldFile ? shuffle(heldAll.filter(ok), rng(seedOf(TYPED.seed, stem))) : [], shared = shareOut(path.basename(dir), heldFile ? read(heldFile) : [], order, used);
  put("fit", fitFile, clean); put("select", poolFile, select); put("confirm-A", heldFile, order.slice(0, TYPED.cap)); put("vault", heldFile, shared.vault);
  for (let k = 0; k < TYPED.folds; k++) put(`fold-${k}`, heldFile, shared.folds[k]);
  return { stem, treebank: path.basename(dir), dir, twins, fitSet: setSum(clean.map((s) => s.fh)), parts }; }

// the sentences of one part, read again from the treebank by the places the list holds. Fit and select are open; any other part only to the run whose claim took it (the scoreboard's one list, eval/scoreboard/splits.mjs)
export function sentencesOfPart(list, part) { const p = list.parts[part]; if (!p) throw new Error(`${list.stem}: no part called ${part}`); const open = part === "fit" || part === "select"; if (!open) mustHold(part, list.stem); if (!p.idx.length) return []; const want = new Set(p.idx), S = sentencesOf(fs.readFileSync(path.join(list.dir, p.file), "utf8")).filter((s) => want.has(s.index));
  if (!open && part !== "confirm-A") { const V = vaultKeys(), U = usedKeys(), n = S.filter((s) => { const k = keyOf(s.sid, s.text); return U.has(k) || V.has(k) !== (part === "vault"); }).length; if (n) throw new Error(`${list.stem}: ${part} of this state was cut before the lists on file: ${n} of its sentences are held out elsewhere or already read. Cut a new state`); }
  return S; }
export function listOf(state, stem) { const f = path.join(places(state).lists, `${stem}.json`); if (!fs.existsSync(f)) refuse(`${stem} has no split list in ${state}: run node scripts/improve/splits.mjs first`); return readJson(f); }
export const stemsCut = (state) => (fs.existsSync(places(state).lists) ? fs.readdirSync(places(state).lists).filter((x) => x.endsWith(".json")).map((x) => x.slice(0, -5)).sort() : []);

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const a = args(), state = stateDir(a), P = places(state), stores = need("UD_TREEBANKS", "folders of UD_* treebanks, joined by ':'").split(":").filter(Boolean), priors = priorsArms(a)[0].dir, seed = a.seed ? +a.seed : TYPED.seed;
  const FT = await import(pathToFileURL(path.join(ROOT, "scripts/fitting-trees.mjs")).href), HELD = FT.heldOut(), only = typeof a.only === "string" ? a.only.split(",") : null, had = new Set(stemsCut(state));
  const rows = readTsv(P.splits).slice(1), vault = readTsv(P.vault).slice(1); let done = 0;
  for (const stem of stemsOf(priors).filter((s) => !only || only.includes(s))) {
    if (had.has(stem)) { console.log(`${stem}: already cut (its vault is drawn once)`); continue; }
    const meta = JSON.parse(zlib.gunzipSync(fs.readFileSync(codecOf(priors, stem)))).meta ?? {}, tb = meta.treebank ?? (String(meta.seed ?? "").startsWith("UD_") ? String(meta.seed).split("#")[0] : null);
    if (!tb) { console.log(`${stem}: the codec names no treebank: not cut`); continue; }
    // the folder: of the stores that hold the treebank with a test file, the one whose fitting file is the very file the codec was fitted on, else the first (the scout's choice, so its sample is replayed)
    const same = (d) => !!(meta.file && meta.sha256 && fs.existsSync(path.join(d, meta.file)) && sha(fs.readFileSync(path.join(d, meta.file))) === meta.sha256), cands = stores.map((u) => path.join(u, tb)).filter((d) => fs.existsSync(d) && pick(d, "test"));
    if (!cands.length) { console.log(`${stem}: ${tb} is not on disk with a test file: not cut`); continue; }
    const dir = cands.find(same) ?? cands[0], licence = FT.licenceOf(dir); let L; try { L = cut({ stem, dir, meta, held: HELD.get(tb) ?? null, seed }); } catch (e) { console.log(`${stem}: ${e.message}: not cut`); continue; }
    L.licence = licence; L.permitted = FT.permitted(licence); L.seed = seed; writeJson(path.join(P.lists, `${stem}.json`), L); done++;
    for (const [part, p] of Object.entries(L.parts)) rows.push([stem, tb, licence, L.permitted ? "yes" : "no", part, p.file ?? "-", p.idx.length, p.sum]);
    vault.push([stem, tb, L.parts.vault.idx.length, L.parts.vault.sum, seed, "sealed"]);
    console.log(`${stem}: fit ${L.parts.fit.idx.length} (twins dropped ${L.twins}), select ${L.parts.select.idx.length}, confirm-A ${L.parts["confirm-A"].idx.length}, vault ${L.parts.vault.idx.length}, folds ${[0, 1, 2, 3, 4].map((k) => L.parts[`fold-${k}`].idx.length).join("/")}; ${licence}`);
  }
  const by = (x, y) => (x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : 0); fs.mkdirSync(path.dirname(P.splits), { recursive: true });
  fs.writeFileSync(P.splits, [["stem", "treebank", "licence", "may be fitted on", "part", "file", "sentences", "sha256 of the part's sentence hashes"], ...rows.sort(by)].map((r) => r.join("\t")).join("\n") + "\n");
  fs.writeFileSync(P.vault, [["stem", "treebank", "sentences", "sha256 of the vault's sentence hashes", "seed", "state"], ...vault.sort(by)].map((r) => r.join("\t")).join("\n") + "\n");
  console.log(`${done} language(s) cut; vault file sha256 ${sha(fs.readFileSync(P.vault))}`);
}
