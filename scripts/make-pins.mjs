#!/usr/bin/env node
// make-pins.mjs: writes bank/pins/<codec file>.json from the filed records and the released codecs, for every codec whose record is whole. A record with a hole gets a pin that lists its gaps, which rebuild.mjs refuses.
//   node scripts/make-pins.mjs <folder of released codecs> --treebank-files=<cache folder> [code ...]
// From bank/: CODEC-RECIPES (treebank, fitting file and hash, cap, passes, subtypes, word list, trainer commit), CODEC-COMMITS (the treebank's commit), WORD-LISTS, RELEASED-CODECS (the tagger's file).
// A trainer commit that no rebuild has shown is taken from the generation of the codec's own feature templates, and the pin says so (`trainer.shown: false`). A pin already filed for other bytes than these
// (written by hand, or for a codec this script has no record of) is left alone, and so is one already filed with a command for these bytes (--again writes it anew): where the
// dev file at the fitting file's commit is not the one the codec was scored on (its meta.scores say how many sentences and words), the pin names the version of the history that is.
import fs from "node:fs"; import path from "node:path"; import crypto from "node:crypto"; import { execFileSync } from "node:child_process"; import { fileURLToPath } from "node:url";
import { codecHash, readCodec } from "./codec-hash.mjs";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), sha = (b) => crypto.createHash("sha256").update(b).digest("hex");
const table = (f) => { const [h, ...r] = fs.readFileSync(path.join(ROOT, f), "utf8").split("\n").filter(Boolean).map((l) => l.split("\t")); return r.map((c) => Object.fromEntries(h.map((k, i) => [k, c[i]]))); };
const full = (c) => execFileSync("git", ["-C", ROOT, "rev-parse", `${c}^{commit}`], { encoding: "utf8" }).trim();
const argv = process.argv.slice(2), released = argv[0], cache = argv.find((a) => a.startsWith("--treebank-files="))?.slice(17), only = argv.slice(1).filter((a) => !a.startsWith("--"));
if (!released || !cache) { console.error("usage: node scripts/make-pins.mjs <folder of released codecs> --treebank-files=<cache folder> [code ...]"); process.exit(2); }
const commits = new Map(table("bank/CODEC-COMMITS.tsv").map((r) => [r.code, r.commit])), lists = new Map(table("bank/WORD-LISTS.tsv").map((r) => [r.code, r]));
const relearned = new Map(table("bank/RELEASED-CODECS.tsv").map((r) => [r.language, r]));
// the generations of the trainer, told apart by the parser's feature templates and, among the 117, by the build date (a codec of 21 November scores the same only with that day's trainer); TAGGER is the commit that filed the release of the 17 relearned taggers
const EARLY = full("1045dcb"), FIRST117 = full("defa88d"), LATE = full("860d3df"), TAGGER = full("18610e1");
async function fetched(url) { const to = path.join(cache, sha(url)); if (!fs.existsSync(to)) { const a = await fetch(url); if (a.status === 404) return null; if (!a.ok) throw new Error(`${url}: ${a.status}`); fs.mkdirSync(cache, { recursive: true }); fs.writeFileSync(to, Buffer.from(await a.arrayBuffer())); } return fs.readFileSync(to); }
const raw = (tb, c, f) => `https://raw.githubusercontent.com/UniversalDependencies/${tb}/${c}/${f}`;
for (const r of table("bank/CODEC-RECIPES.tsv")) {
  const code = r.code, name = r["codec file"], file = path.join(released, name); if ((only.length && !only.includes(code)) || !fs.existsSync(file)) continue;
  const bytes = fs.readFileSync(file), codec = readCodec(file), out = path.join(ROOT, "bank/pins", name.replace(/\.json\.gz$/, ".json")), gaps = [], inputs = [];
  const templates = new Set(Object.keys(codec.parser.w).map((k) => k.split("\u0001")[0])).size, early = templates <= 73, commit = commits.get(code), tb = r.treebank, fit = r["fitting file"];
  const filed = r["trainer commit"] !== "unverified" ? r["trainer commit"] : null, hash = codecHash(codec);
  const pin = { schema: "CodecPin@1", codec: name, code, released: { sha256: sha(bytes) }, expected: { contentHash: hash.sha256, leftOut: hash.leftOut, entries: hash.entries },
    trainer: { commit: filed ?? (early ? EARLY : codec.meta.builtAt?.startsWith("2026-11-21") ? FIRST117 : LATE), shown: false, parserTemplates: templates }, command: null, tagger: null, node: null, inputs, rebuilt: null, gaps };
  if (sha(bytes) !== r.sha256) gaps.push("the released codec's bytes are not the ones the recipe was filed for");
  const unstated = ["treebank", "fitting file", "sha256 of the fitting file", "cap", "passes", "prune"].filter((k) => r[k] === "not stated");
  if (unstated.length) gaps.push(`the codec does not state: ${unstated.join(", ")}`);
  if (!commit || commit === "not found") gaps.push("no commit of the treebank is known to hold the fitting file");
  if (!gaps.length) {
    pin.command = ["reader/scripts/train-ud-language.mjs", `--code=${code}`, `--dir=${tb}`, "--ud=data/ud", `--cap=${r.cap}`, `--iterations=${r.passes}`, `--prune=${r.prune}`, `--subtypes=${r["relation subtypes"] === "yes" ? 1 : 0}`];
    const add = async (f, want = null) => { const url = raw(tb, commit, f), b = await fetched(url); if (!b) return false; if (want && sha(b) !== want) { gaps.push(`${f} at ${commit} is not the file the codec names`); return false; } inputs.push({ path: `data/ud/${tb}/${f}`, sha256: sha(b), from: [url] }); return true; };
    await add(fit, r["sha256 of the fitting file"]);
    // the file the trainer scores on, whose scores are written into the codec: dev, else test
    if (fit.includes("-ud-train")) { if (!(await add(fit.replace("-ud-train", "-ud-dev")))) await add(fit.replace("-ud-train", "-ud-test")); }
    if (r["word list"] !== "none") { const L = lists.get(code), url = L && L.commit !== "not found" ? `https://raw.githubusercontent.com/unimorph/${code}/${L.commit}/${L.file}` : null, b = url ? await fetched(url) : null;
      if (!b) gaps.push("no version of the word list is filed"); else { inputs.push({ path: `data/unimorph/${code}/${code}`, sha256: sha(b), from: [url] }); pin.command.push(`--unimorph=data/unimorph/${code}/${code}`); } }
    const T = relearned.get(code);
    if (T) { const f = T["fitting file"], want = T["sha256 of the fitting file"], at = JSON.parse(fs.readFileSync(path.join(ROOT, "bank/TAGGER-FILES.json"), "utf8"))[code] ?? commit, url = raw(T.treebank, at, f), b = await fetched(url), to = `data/tagger/${T.treebank}/${f}`;
      if (!b || sha(b) !== want) gaps.push(`the tagger's file (sha256 ${want}) was not found upstream`);
      else { inputs.push({ path: to, sha256: sha(b), from: [url] }); pin.tagger = { commit: TAGGER, input: to, sentences: codec.meta.taggerRelearned?.fit?.rule === "index mod 10 under 8" ? "tenths" : "all", seed: T["tagger seed"], iterations: +T.passes, cap: +T.cap, prune: +T.prune }; } }
  }
  if (fs.existsSync(out)) { const had = JSON.parse(fs.readFileSync(out, "utf8")); if (had.released?.sha256 === pin.released.sha256 && had.command && !argv.includes("--again")) continue; }
  fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, JSON.stringify(pin, null, 1) + "\n"); console.log(`${code}: ${gaps.length ? `gaps: ${gaps.join("; ")}` : "pinned"}`);
}
