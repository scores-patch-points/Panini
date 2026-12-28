#!/usr/bin/env node
// rebuild.mjs: ONE RELEASED PARSER MADE AGAIN FROM ITS PIN AND NOTHING ELSE (bank/pins/<codec file>.json).
//   node scripts/rebuild.mjs <pin.json> --out <empty folder> [--store <folder of files named by their sha256>] [--trainer-repo <git checkout that holds the pinned commit>] [--check-inputs]
// A pin names: the commit of the whole checkout that trains, the command, every input by sha256 with the places it may be had from, the second tagger pass where there was one, the Node version it was
// rebuilt with, and the content hash (scripts/codec-hash.mjs) the result must have. An input is looked for in --store by its hash, then at each place in turn; another copy (an archive) is one more place,
// added to `from` without changing anything else. A place is a URL, a file, or { archive, member }: one file inside a .tar.gz. An input joined from several files names each under `concat`, in order, with
// its own places; the joined bytes must have the input's hash. A pin with a `driver` runs that script of this repository (by its hash) inside the trainer's checkout, for codecs saved by a script the trainer's commit does not hold.
// NOTHING FALLS BACK: a pin with a gap, a commit that is not held, an input no place gives with that hash, or a result with another hash, is a failure.
import fs from "node:fs"; import path from "node:path"; import crypto from "node:crypto"; import { spawnSync, execFileSync } from "node:child_process"; import { fileURLToPath } from "node:url";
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
  for (const i of pin.inputs ?? []) { if (!HEX(64).test(i.sha256 ?? "")) out.push(`${i.path}: no sha256`); if (!(i.concat?.length ? i.concat.every((p) => p.from?.length) : i.from?.length)) out.push(`${i.path}: no place to get it`); if (!i.path || path.isAbsolute(i.path) || i.path.split("/").includes("..")) out.push(`${i.path}: not a path inside the work folder`); }
  if (pin.driver && (!HEX(64).test(pin.driver.sha256 ?? "") || !/^scripts\/pin-drivers\/[\w.-]+$/.test(pin.driver.file ?? "") || pin.command?.[0] !== pin.driver.file)) out.push("the driver is not a script of scripts/pin-drivers/, named by its hash and run by the command");
  if (pin.tagger) { commit(pin.tagger.commit, "tagger"); if (!pin.inputs?.some((i) => i.path === pin.tagger.input)) out.push("the tagger's file is not among the inputs"); }
  return out;
}
const read = async (place) => { if (!/^https?:/.test(place)) return fs.readFileSync(place); const a = await fetch(place); if (!a.ok) throw new Error(String(a.status)); return Buffer.from(await a.arrayBuffer()); };
// one member of a .tar.gz, to memory: tar writes nothing to disk
const member = (archive, name) => { const p = spawnSync("tar", ["-xzOf", "-", name], { input: archive, maxBuffer: 1 << 30 }); if (p.status !== 0 || !p.stdout.length) throw new Error(`no member ${name}`); return p.stdout; };
/** the bytes of one input, from the store or the first place that gives bytes of that hash */
export async function obtain(input, store = null) {
  const tried = [], held = store && path.join(store, input.sha256);
  if (input.concat && !(held && fs.existsSync(held))) {
    const parts = []; for (const [n, p] of input.concat.entries()) parts.push(await obtain({ ...p, path: `${input.path} part ${n + 1}` }, store));
    const bytes = Buffer.concat(parts); if (sha(bytes) === input.sha256) return bytes; throw new Refused(`${input.path}: its parts joined have sha256 ${sha(bytes)}, the pin names ${input.sha256}`);
  }
  for (const place of [...(held ? [held] : []), ...(input.from ?? [])]) {
    const name = typeof place === "string" ? place : `${place.member} in ${place.archive}`;
    try {
      const bytes = typeof place === "string" ? await read(place) : member(await read(place.archive), place.member);
      if (!input.sha256 || sha(bytes) === input.sha256) return bytes; tried.push(`${name}: other bytes (${sha(bytes).slice(0, 12)})`);
    } catch (e) { tried.push(`${name}: ${e.code ?? e.message}`); }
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
  if (!fs.existsSync(path.join(trainer, "package.json"))) fs.writeFileSync(path.join(trainer, "package.json"), '{"type":"module"}\n');   // or a package.json above the work folder decides what its .js files are
  if (pin.driver) { const at = path.join(ROOT, pin.driver.file); if (sha(fs.readFileSync(at)) !== pin.driver.sha256) throw new Refused(`${pin.driver.file} is not the driver the pin names`); fs.mkdirSync(path.dirname(path.join(trainer, script)), { recursive: true }); fs.copyFileSync(at, path.join(trainer, script)); }
  const p = spawnSync(process.execPath, ["--max-old-space-size=16384", path.join(trainer, script), ...args, `--out=${made}`], { cwd: work, env, encoding: "utf8", maxBuffer: 1 << 28 });
  if (p.status !== 0) throw new Refused(`the trainer failed\n${p.stderr}\n${p.stdout}`);
  const file = path.join(made, pin.codec); if (!fs.existsSync(file)) throw new Refused(`the trainer wrote no ${pin.codec}`);
  if (pin.tagger) {   // tagger-again.mjs runs inside the checkout of the tagger's own commit, as the trainer runs inside its own
    const at = checkout(repo, pin.tagger.commit, path.join(out, "tagger-trainer")), pass = path.join(at, "scripts", "tagger-again.mjs"); fs.copyFileSync(path.join(ROOT, "scripts", "tagger-again.mjs"), pass);
    const t = spawnSync(process.execPath, ["--max-old-space-size=16384", pass, file, path.join(work, pin.tagger.input), JSON.stringify(pin.tagger)], { cwd: work, env, encoding: "utf8", maxBuffer: 1 << 28 });
    if (t.status !== 0) throw new Refused(`the tagger pass failed\n${t.stderr}\n${t.stdout}`);
  }
  const got = codecHash(readCodec(file));
  if (got.sha256 !== pin.expected.contentHash) throw new Refused(`${pin.codec}: MISMATCH: content hash ${got.sha256}, the pin expects ${pin.expected.contentHash} (made: ${file})`);
  say(`${pin.codec}: rebuilt, content hash ${got.sha256}`); return file;
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [file, ...rest] = process.argv.slice(2), opt = (k) => { const i = rest.indexOf(`--${k}`); return i < 0 ? null : rest[i + 1] ?? null; }, out = opt("out");
  if (!file || !out) { console.error("usage: node scripts/rebuild.mjs <pin.json> --out <empty folder> [--store <folder>] [--trainer-repo <checkout>] [--check-inputs]"); process.exit(2); }
  try { await rebuild(JSON.parse(fs.readFileSync(file, "utf8")), { out: path.resolve(out), store: opt("store") && path.resolve(opt("store")), repo: path.resolve(opt("trainer-repo") ?? ROOT), checkInputs: rest.includes("--check-inputs") }); }
  catch (e) { console.error(e instanceof Refused ? `refused: ${e.message}` : e.stack); process.exit(1); }
}
