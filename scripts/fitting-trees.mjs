// fitting-trees.mjs: THE ONE WAY A TABLE BUILDER GETS ITS TREES (2026-12-25). Every builder of a reader table (word-sorts, predicate-witness, short-sayings, understood-subject) asks here and opens no
// treebank file itself, so that no table is ever counted from a sentence kept back for scoring, and so that every table records a licence read from the treebank's own files.
//   fittingTrees(folders) -> { count, weigh, name, parts, licence }
//     folders   one treebank folder, or several of ONE language joined by commas (a language whose codec's own treebank may not be released is counted from its other, permitted treebanks)
//     count     the CoNLL-U text the counts are made from: the train file; with no train file, the one file there is, less every tenth sentence (index mod 10 = 9: the ones its codec held out)
//     weigh     the text a weight or a scale is fitted on: the dev file; with a train file and no dev, the train file; with no train file, the same sentences as count
//     name      the treebanks' names; parts: the words for `from` ("train", "dev", ...); licence: see licenceOf
//   The TEST file of a treebank that has a train file is never opened: it is that treebank's held-out set (bank/HELD-OUT.tsv says which sentences are held out of every treebank used so far, and a
//   folder the manifest names is checked against it: a held-out file asked for as a fitting file is refused).
//   licenceOf(folder) -> "CC BY-SA 4.0" and the like, from the treebank's own LICENSE.txt; where bank/INVENTORY.tsv carries a tag for the treebank and the two disagree, "disagree: …" (never written).
//   permitted(licence): CC BY, CC BY-SA or CC0, of any version, and nothing else.
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const tsv = (f) => (fs.existsSync(f) ? fs.readFileSync(f, "utf8").split("\n").filter(Boolean).map((l) => l.split("\t")) : []);
const INV = new Map(tsv(path.join(ROOT, "bank/INVENTORY.tsv")).map((c) => [c[0], c.at(-1)]));
export const heldOut = (file = path.join(ROOT, "bank/HELD-OUT.tsv")) => new Map(tsv(file).slice(1).map((c) => [c[0], { commit: c[1], file: c[2], rule: c[3], sentences: +c[4], ids: c[5] }]));
export const WHOLE = "the whole test file", TENTH = "every tenth sentence (index mod 10 = 9)";
export function licenceOf(dir) {
  const t = path.basename(dir), f = path.join(dir, "LICENSE.txt"), m = fs.existsSync(f) ? /Attribution(-NonCommercial)?(-ShareAlike)? (\d\.\d)/.exec(fs.readFileSync(f, "utf8").slice(0, 1500)) : null;   // regex-ok: a licence file's own wording
  const own = m ? `CC BY${m[1] ? "-NC" : ""}${m[2] ? "-SA" : ""} ${m[3]}` : null, inv = INV.get(t) || null;
  if (own && inv && own !== inv) return `disagree: LICENSE.txt ${own}, inventory ${inv}`;
  return own ?? inv ?? "unknown";
}
export const permitted = (licence) => /^(CC BY(-SA)? \d|CC0)/.test(licence);   // regex-ok: a licence tag
const sentences = (text) => text.split(/\n\n+/).filter((b) => /^\d+\t/m.test(b));   // regex-ok: CoNLL-U
function one(dir, held) {
  const t = path.basename(dir), files = fs.readdirSync(dir).filter((x) => x.endsWith(".conllu")), pick = (s) => files.find((x) => x.endsWith(`-ud-${s}.conllu`)) ?? null, read = (f) => fs.readFileSync(path.join(dir, f), "utf8");
  const train = pick("train"), dev = pick("dev"), h = held.get(t), refuse = (f) => { if (h && h.rule === WHOLE && h.file === f) throw new Error(`${t}: ${f} is held out (bank/HELD-OUT.tsv) and is not a fitting file`); return f; };
  if (train) { const c = read(refuse(train)); return { name: t, count: c, weigh: dev ? read(refuse(dev)) : c, parts: { count: "train", weigh: dev ? "dev" : "train" } }; }
  const sole = pick("test") ?? dev; if (!sole) throw new Error(`${t}: no CoNLL-U file`);
  if (h && h.rule !== TENTH) throw new Error(`${t}: ${sole} is held out whole (bank/HELD-OUT.tsv)`);
  const kept = sentences(read(sole)).filter((_, i) => i % 10 !== 9).join("\n\n") + "\n\n"; return { name: t, count: kept, weigh: kept, parts: { count: "the nine tenths not held out", weigh: "of those" } };
}
export function fittingTrees(folders, { held = heldOut() } = {}) {
  const dirs = String(folders).split(",").filter(Boolean), each = dirs.map((d) => one(d, held)), lic = [...new Set(dirs.map(licenceOf))];
  const parts = each.every((e) => e.parts.count === each[0].parts.count && e.parts.weigh === each[0].parts.weigh) ? each[0].parts : { count: "the fitting sentences", weigh: "fitting" };
  return { name: each.map((e) => e.name).join(" + "), count: each.map((e) => e.count).join("\n\n"), weigh: each.map((e) => e.weigh).join("\n\n"), parts, licence: lic.every(permitted) ? lic.join(" + ") : lic.filter((l) => !permitted(l)).join(" + "), dirs };
}
