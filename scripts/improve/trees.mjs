#!/usr/bin/env node
// trees.mjs: THE ONE WAY A MOVE OF THE LOOP GETS ITS TREES. A builder is run on a folder composed here and on nothing else.
//   node scripts/improve/trees.mjs --state=<dir> --stem=<stem> --out=<dir> [--part=fit]      composes <out>/<treebank>/ and prints its record
//   node scripts/improve/trees.mjs --state=<dir> --stem=<stem> --inspect=<folder>            says which parts the folder's sentences belong to
// Only the fit part is ever given. Asking for select, confirm-A, a fold, the vault or the test file is refused by name. A treebank whose licence is not
// CC BY, CC BY-SA or CC0 (scripts/fitting-trees.mjs reads it from the treebank's own LICENSE.txt) is refused.
// The composed folder looks like a treebank to the builders as they stand on main: a train file (nine tenths of fit) and a dev file (the tenth of fit whose place mod 10 is 9),
// so a builder that fits a scale "on dev" fits it inside fit and never sees select. LICENSE.txt is carried over, so each table still records its licence.
// inspect() is the judge's check: it hashes every sentence in a folder and looks each up in the treebank. A sentence of any part but fit is a leak, whatever the file is called.
import fs from "node:fs"; import path from "node:path"; import { pathToFileURL, fileURLToPath } from "node:url";
import { ROOT, args, refuse, stateDir, sentencesOf, sha } from "./lib.mjs"; import { listOf, sentencesOfPart, fitSetOf } from "./splits.mjs"; import { nameMap, rename } from "../guard/words.mjs";

export function compose(state, stem, out, { part = "fit" } = {}) {
  if (part !== "fit") throw new Error(`refused: only the fit part is given to a builder, never ${part}`);
  const L = listOf(state, stem); if (!L.permitted) throw new Error(`refused: ${L.treebank} is ${L.licence}: not a licence a released table may be fitted on`);
  const S = sentencesOfPart(L, "fit"); if (!S.length) throw new Error(`refused: ${stem} has no fit sentences`);
  const dir = path.join(out, L.treebank), stemOf = L.parts.fit.file.split("-ud-")[0], text = (list) => list.map((s) => s.block).join("\n\n") + "\n\n"; fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, `${stemOf}-ud-train.conllu`), text(S.filter((_, p) => p % 10 !== 9))); fs.writeFileSync(path.join(dir, `${stemOf}-ud-dev.conllu`), text(S.filter((_, p) => p % 10 === 9)));
  for (const f of ["LICENSE.txt"]) if (fs.existsSync(path.join(L.dir, f))) fs.copyFileSync(path.join(L.dir, f), path.join(dir, f));
  return { folder: dir, treebank: L.treebank, licence: L.licence, part, sentences: S.length, fitSet: L.fitSet }; }

// THE PLANTED FOLDER the loop shows its judge, to see it refused: the composed fit folder, with its train sentences said again in made-up words. Nothing but the fit folder is read, so no held-out
// sentence can be in it; the added sentences are in no file of any treebank, so inspect() refuses them and a table made from them is not the fit part's.
export function leakFolder(fit, out, seed) { fs.cpSync(fit, out, { recursive: true }); const files = fs.readdirSync(out).filter((x) => x.endsWith(".conllu")).sort(), texts = files.map((f) => fs.readFileSync(path.join(out, f), "utf8")), train = files.find((x) => x.endsWith("-ud-train.conllu"));
  fs.appendFileSync(path.join(out, train), rename(texts[files.indexOf(train)], nameMap(texts, seed))); return out; }

export function inspect(state, stem, folder) {
  const L = listOf(state, stem), where = new Map(), files = fs.readdirSync(L.dir).filter((x) => x.endsWith(".conllu")), partOf = new Map();
  for (const [name, p] of Object.entries(L.parts)) for (const i of p.idx) partOf.set(`${p.file}#${i}`, name);
  // a sentence's words may stand in more than one part; any part but fit wins (fit itself holds no such twin: splits.mjs dropped them)
  for (const f of files) for (const s of sentencesOf(fs.readFileSync(path.join(L.dir, f), "utf8"))) { const name = partOf.get(`${f}#${s.index}`) ?? `the ${f.split("-ud-")[1]?.split(".")[0] ?? f} file outside the parts`; if (!where.has(s.fh) || where.get(s.fh) === "fit") where.set(s.fh, name); }
  const counts = {}, seen = []; for (const f of fs.readdirSync(folder).filter((x) => x.endsWith(".conllu")).sort()) for (const s of sentencesOf(fs.readFileSync(path.join(folder, f), "utf8"))) { const name = where.get(s.fh) ?? "not in the treebank"; counts[name] = (counts[name] ?? 0) + 1; seen.push(s.fh); }
  const fitSet = fitSetOf(seen), leaks = Object.entries(counts).filter(([k]) => k !== "fit").map(([k, n]) => `${n} of ${k}`);
  return { ok: !leaks.length && fitSet === L.fitSet, counts, fitSet, wanted: L.fitSet, why: leaks.length ? `the fitting folder holds ${leaks.join(", ")}` : fitSet === L.fitSet ? null : "the fitting folder is not the fit part (sentences missing or added)" }; }

if (process.argv[1] === fileURLToPath(import.meta.url)) { const a = args(), state = stateDir(a); if (!a.stem) refuse("say which language: --stem=<stem>");
  try { console.log(JSON.stringify(a.inspect ? inspect(state, a.stem, path.resolve(a.inspect)) : compose(state, a.stem, path.resolve(a.out ?? refuse("say where to compose: --out=<dir>")), { part: a.part ?? "fit" }))); } catch (e) { console.error(e.message); process.exit(2); } }
