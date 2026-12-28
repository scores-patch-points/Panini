#!/usr/bin/env node
// rebuild.mjs: ONE RELEASED PARSER MADE AGAIN FROM ITS PIN AND NOTHING ELSE (bank/pins/<codec file>.json).
//   node scripts/rebuild.mjs <pin.json> --out <empty folder> [--store <folder of files named by their sha256>] [--trainer-repo <git checkout that holds the pinned commit>] [--check-inputs]
// A pin names: the commit of the whole checkout that trains, the command, every input by sha256 with the places it may be had from, the second tagger pass where there was one, the Node version it was
// rebuilt with, and the content hash (scripts/codec-hash.mjs) the result must have. An input is looked for in --store by its hash, then at each place in turn; another copy (an archive) is one more place,
// added to `from` without changing anything else. NOTHING FALLS BACK: a pin with a gap, a commit that is not held, an input no place gives with that hash, or a result with another hash, is a failure.
import fs from "node:fs"; import path from "node:path"; import zlib from "node:zlib"; import crypto from "node:crypto"; import { spawnSync, execFileSync } from "node:child_process"; import { fileURLToPath, pathToFileURL } from "node:url";
import { codecHash, readCodec } from "./codec-hash.mjs";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sha = (b) => crypto.createHash("sha256").update(b).digest("hex"), HEX = (n) => new RegExp(`^[0-9a-f]{${n}}$`);
export class Refused extends Error {}
/** what a pin does not say, as a list; empty = it can be followed */
export function holes(pin) {
  const out = [...(pin.gaps ?? [])], commit = (c, what) => { if (!HEX(40).test(c ?? "")) out.push(`${what}: no full commit`); };
  if (pin.schema !== "CodecPin@1") out.push("not a CodecPin@1");
  commit(pin.trainer?.commit, "trainer"); if (!pin.command?.length) out.push("no command");
  if (!HEX(64).test(pin.expected?.contentHash ?? "")) out.push("no expected content hash");
  if (!pin.inputs?.length) out.push("no inputs");
  for (const i of pin.inputs ?? []) { if (!HEX(64).test(i.sha256 ?? "")) out.push(`${i.path}: no sha256`); if (!i.from?.length) out.push(`${i.path}: no place to get it`); if (!i.path || path.isAbsolute(i.path) || i.path.split("/").includes("..")) out.push(`${i.path}: not a path inside the work folder`); }
  if (pin.tagger) { commit(pin.tagger.commit, "tagger"); if (!pin.inputs?.some((i) => i.path === pin.tagger.input)) out.push("the tagger's file is not among the inputs"); }
  return out;
}
/** the bytes of one input, from the store or the first place that gives bytes of that hash */
export async function obtain(input, store = null) {
  const tried = [];
  for (const place of [...(store ? [path.join(store, input.sha256)] : []), ...input.from]) {
    try {
      let bytes; if (/^https?:/.test(place)) { const a = await fetch(place); if (!a.ok) { tried.push(`${place}: ${a.status}`); continue; } bytes = Buffer.from(await a.arrayBuffer()); } else bytes = fs.readFileSync(place);
      if (sha(bytes) === input.sha256) return bytes; tried.push(`${place}: other bytes (${sha(bytes).slice(0, 12)})`);
    } catch (e) { tried.push(`${place}: ${e.code ?? e.message}`); }
  }
  throw new Refused(`${input.path}: no place gave the file with sha256 ${input.sha256}\n  ${tried.join("\n  ")}`);
}
function checkout(repo, commit, to) {
  if (spawnSync("git", ["-C", repo, "cat-file", "-e", `${commit}^{commit}`]).status !== 0) throw new Refused(`the commit ${commit} is not held in ${repo}: fetch it; no other commit is used`);
  fs.mkdirSync(to, { recursive: true }); const tar = `${to}.tar`; execFileSync("git", ["-C", repo, "archive", "-o", tar, commit]); execFileSync("tar", ["-xf", tar, "-C", to]); fs.unlinkSync(tar); return to;
}
export async function rebuild(pin, { out, store = null, repo = ROOT, checkInputs = false, say = console.log }) {
  const no = holes(pin); if (no.length) throw new Refused(`${pin.codec}: not pinned: ${no.join("; ")}`);
  if (fs.existsSync(out) && fs.readdirSync(out).length) throw new Refused(`${out} is not empty`);
  if (pin.node && pin.node !== process.versions.node) say(`note: this is Node ${process.versions.node}; the pin was rebuilt with ${pin.node}. The hash decides`);
  const work = path.join(out, "work"); fs.mkdirSync(work, { recursive: true });
  for (const i of pin.inputs) { const at = path.join(work, i.path); fs.mkdirSync(path.dirname(at), { recursive: true }); fs.writeFileSync(at, await obtain(i, store)); }
  say(`${pin.inputs.length} inputs held, each by its hash`); if (checkInputs) return null;
  const env = { PATH: process.env.PATH, HOME: path.join(out, "home"), KHORA_COMPILED_DIR: path.join(out, "cache") }; fs.mkdirSync(env.HOME, { recursive: true });
  const trainer = checkout(repo, pin.trainer.commit, path.join(out, "trainer")), [script, ...args] = pin.command, made = path.join(out, "priors");
  const p = spawnSync(process.execPath, ["--max-old-space-size=16384", path.join(trainer, script), ...args, `--out=${made}`], { cwd: work, env, encoding: "utf8", maxBuffer: 1 << 28 });
  if (p.status !== 0) throw new Refused(`the trainer failed\n${p.stderr}\n${p.stdout}`);
  const file = path.join(made, pin.codec); if (!fs.existsSync(file)) throw new Refused(`the trainer wrote no ${pin.codec}`);
  if (pin.tagger) await taggerAgain(pin, file, work, checkout(repo, pin.tagger.commit, path.join(out, "tagger-trainer")));
  const got = codecHash(readCodec(file));
  if (got.sha256 !== pin.expected.contentHash) throw new Refused(`${pin.codec}: MISMATCH: content hash ${got.sha256}, the pin expects ${pin.expected.contentHash} (made: ${file})`);
  say(`${pin.codec}: rebuilt, content hash ${got.sha256}`); return file;
}
// the second pass of the release taggers-relearned-2026-12-25: the tagger only, with no word list
async function taggerAgain(pin, file, work, at) {
  const T = pin.tagger, from = (f) => import(pathToFileURL(path.join(at, f)).href);
  const { trainTagger } = await from("reader/adapters/text/ud-parser.js"), { parseConllu } = await from("reader/kernel/eot-rich.js"), codec = readCodec(file);
  let text = fs.readFileSync(path.join(work, T.input), "utf8");
  if (T.sentences === "tenths") text = text.split("\n\n").filter((b) => b.split("\n").some((l) => l && l[0] !== "#")).filter((_, i) => i % 10 < 8).join("\n\n") + "\n\n";   // eight of every ten, as relearn.mjs takes them
  const trees = parseConllu(text).filter((s) => s.tokens.length && s.tokens.every((t) => t.head !== null)).slice(0, T.cap);
  const t = trainTagger(trees, { iterations: T.iterations, seed: T.seed }).toJSON(), w = {}; let kept = 0, all = 0;
  for (const [f, a] of Object.entries(t.w)) { all++; let most = 0; for (let i = 1; i < a.length; i += 2) most = Math.max(most, Math.abs(a[i])); if (most >= T.prune) { w[f] = a; kept++; } }
  codec.tagger = { ...t, w, pruned: { kept, all, threshold: T.prune } };
  codec.meta = { ...codec.meta, lexicon: null, taggerRelearned: { trees: trees.length, iterations: T.iterations, seed: T.seed, prune: T.prune } };
  fs.writeFileSync(file, zlib.gzipSync(JSON.stringify(codec)));
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [file, ...rest] = process.argv.slice(2), opt = (k) => { const i = rest.indexOf(`--${k}`); return i < 0 ? null : rest[i + 1] ?? null; }, out = opt("out");
  if (!file || !out) { console.error("usage: node scripts/rebuild.mjs <pin.json> --out <empty folder> [--store <folder>] [--trainer-repo <checkout>] [--check-inputs]"); process.exit(2); }
  try { await rebuild(JSON.parse(fs.readFileSync(file, "utf8")), { out: path.resolve(out), store: opt("store") && path.resolve(opt("store")), repo: path.resolve(opt("trainer-repo") ?? ROOT), checkInputs: rest.includes("--check-inputs") }); }
  catch (e) { console.error(e instanceof Refused ? `refused: ${e.message}` : e.stack); process.exit(1); }
}
