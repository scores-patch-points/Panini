#!/usr/bin/env node
// rules.mjs: THE COUNTER OF RULE BREACHES, WHICH MAY NOT GROW (2026-12-25). In the reader's code (reader/ and reading/; tests and legacy-ported left out) it counts text that looks like deciding
// something about language by what the owner's rules forbid:
//   language   a comparison with a typed language code (the codes are read from bank/SPLITS.tsv: each stem, and the code its treebank's files begin with)
//   capital    a test or a making of capital letters
//   mark       a typed closing mark, or a set of marks holding the question mark
//   script     a typed script: a \\p{Script=...} test, or a typed range of code points
// It is a count of matches in source text, not a judgement of each: some are harmless. What it holds is the direction: eval/scoreboard/RULES.tsv is the count on main, file by file, and a
// candidate may not raise any file's count of any kind (a new file starts from nought). The patterns below are over source code, never over language.
//   node eval/scoreboard/rules.mjs [--checkout=<dir>]            print the totals
//   node eval/scoreboard/rules.mjs --write                       write RULES.tsv from this checkout (the integrator, when main moves)
//   node eval/scoreboard/rules.mjs --checkout=<dir> --against    exit 1 and name every file and kind that grew over RULES.tsv
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url"; import { ROOT, tsv } from "./splits.mjs";
const HERE = path.dirname(fileURLToPath(import.meta.url));
export const KINDS = ["language", "capital", "mark", "script"];
// the codes looked for are read from the bank, not typed: every stem of bank/SPLITS.tsv and the code its treebank's files begin with ("xx_name-ud-train.conllu")
const codes = () => { const s = new Set(); for (const c of tsv(path.join(ROOT, "bank/SPLITS.tsv")).slice(1)) { s.add(c[0]); const i = String(c[3]).indexOf("_"); if (i > 0) s.add(c[3].slice(0, i)); } return [...s].sort(); };
function patterns() { const c = codes().join("|");   // regex-ok (all four): patterns over source code
  return { language: new RegExp(`(?:===|!==|==|!=)\\s*["'](?:${c})["']|["'](?:${c})["']\\s*(?:===|!==|==|!=)`, "g"), capital: /toUpperCase\(|toLocaleUpperCase\(|\\p\{Lu\}|\\p\{Uppercase|\[A-Z/g, mark: /["'`][?？؟!.]["'`]|\[[^\]\n]{0,12}\\\?[^\]\n]{0,12}\]/g,
    script: /\\p\{(?:Script(?:_Extensions)?|scx?)=|\\u[0-9a-fA-F]{4}-\\u[0-9a-fA-F]{4}/g }; }
const SKIP = new Set(["legacy-ported", "tests", "node_modules"]);
const walk = (d) => (fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? (SKIP.has(e.name) ? [] : walk(path.join(d, e.name))) : (e.name.endsWith(".js") || e.name.endsWith(".mjs")) && !e.name.includes(".test.") ? [path.join(d, e.name)] : [])) : []);
// file -> { language, capital, mark, script }
export function count(root) { const P = patterns(), out = new Map(); for (const f of [...walk(path.join(root, "reader")), ...walk(path.join(root, "reading"))].sort()) { const s = fs.readFileSync(f, "utf8"), r = {}; let any = 0; for (const k of KINDS) { r[k] = (s.match(P[k]) ?? []).length; any += r[k]; } if (any) out.set(path.relative(root, f), r); } return out; }
export const totals = (m) => { const t = Object.fromEntries(KINDS.map((k) => [k, 0])); for (const r of m.values()) for (const k of KINDS) t[k] += r[k]; return t; };
export const recorded = (file = path.join(HERE, "RULES.tsv")) => new Map(tsv(file).slice(1).map((c) => [c[0], Object.fromEntries(KINDS.map((k, i) => [k, +c[i + 1]]))]));
// every file and kind where the candidate holds more than the base
export function grown(baseCount, candCount) { const out = []; for (const [f, r] of candCount) for (const k of KINDS) { const was = baseCount.get(f)?.[k] ?? 0; if (r[k] > was) out.push({ file: f, kind: k, was, now: r[k] }); } return out; }
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = Object.fromEntries(process.argv.slice(2).map((a) => { const i = a.indexOf("="); return i < 0 ? [a.slice(2), true] : [a.slice(2, i), a.slice(i + 1)]; })), root = path.resolve(args.checkout ?? ROOT), c = count(root);
  if (args.write) { fs.writeFileSync(path.join(HERE, "RULES.tsv"), [["file", ...KINDS], ...[...c].map(([f, r]) => [f, ...KINDS.map((k) => r[k])])].map((r) => r.join("\t")).join("\n") + "\n"); }
  console.log(`${root}: files with a match ${c.size}; ${JSON.stringify(totals(c))}`);
  if (args.against) { const g = grown(recorded(), c); for (const x of g) console.log(`GREW ${x.file}: ${x.kind} ${x.was} to ${x.now}`); console.log(g.length ? `REFUSED: ${g.length} count${g.length > 1 ? "s" : ""} grew` : "no count grew"); process.exit(g.length ? 1 : 0); }
}
