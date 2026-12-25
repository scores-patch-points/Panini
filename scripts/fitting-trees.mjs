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
// THE DOOR REFUSES (an error, nothing handed out), 2026-12-25:
//   a licence that is not permitted. Trees under CC BY-NC-SA are handed out only to a caller that says its table is non-commercial, fittingTrees(folders, { nonCommercial: true }): such a table is
//     labelled non-commercial in its header and kept apart under tables/nc/. Any other licence (unknown, at odds with the inventory, research-only) is refused whatever the caller says.
//   a held-out file under any name: a fitting file whose sentence ids are a list bank/HELD-OUT.tsv holds (a whole test file, or the held-out tenth of a one-file treebank).
//   a vault sentence wherever it stands: a sentence whose id and text hash to a row of bank/VAULT.tsv (the held-out sentences nobody may read; eval/scoreboard/splits.mjs).
//   fit, select: the same trees by the scoreboard's four parts (fit: the train file, or index mod 10 under 8 of the one fitting file; select: the dev file, or index mod 10 = 8). count and weigh are as they were.
import fs from "node:fs"; import path from "node:path"; import crypto from "node:crypto"; import { fileURLToPath } from "node:url";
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
export const nonCommercial = (licence) => /^CC BY-NC-SA \d/.test(licence);   // regex-ok: a licence tag
const sentences = (text) => text.split(/\n\n+/).filter((b) => /^\d+\t/m.test(b));   // regex-ok: CoNLL-U
const sha = (t) => crypto.createHash("sha256").update(t).digest("hex"), line = (b, tag) => { const i = b.indexOf(tag); if (i < 0 || (i > 0 && b[i - 1] !== "\n")) return null; const e = b.indexOf("\n", i); return b.slice(i + tag.length, e < 0 ? b.length : e).trim(); };
const lists = (ids) => (ids.some(Boolean) ? [sha(ids.join("\n")), sha(ids.join("\n") + "\n")] : []);   // a file with no sentence ids has no list to be known by
export const vault = (file = path.join(ROOT, "bank/VAULT.tsv")) => new Set(tsv(file).slice(1).map((c) => c[1]));
export const sentenceKey = (sid, text) => (sid != null && text != null ? sha(`${sid}\n${text}`).slice(0, 12) : null);   // as eval/scoreboard/splits.mjs keys a sentence: never its words
// a fitting file is looked at before any of it is handed out: its ids against the held-out lists, its sentences against the vault
function checked(t, f, text, held, vaulted) {
  const blocks = sentences(text), ids = blocks.map((b) => line(b, "# sent_id =") ?? ""), whole = lists(ids), tenth = lists(ids.filter((_, i) => i % 10 === 9));
  for (const [name, h] of held) { if (h.rule === WHOLE && whole.includes(h.ids)) throw new Error(`${t}: ${f} holds the held-out sentences of ${name} (bank/HELD-OUT.tsv), whatever it is called: not a fitting file`);
    if (h.rule === TENTH && ids.length >= 10 && tenth.includes(h.ids)) throw new Error(`${t}: ${f} holds the held-out tenth of ${name} (bank/HELD-OUT.tsv): not a fitting file`); }
  if (vaulted.size) { let n = 0; for (const b of blocks) { const k = sentenceKey(line(b, "# sent_id ="), line(b, "# text =")); if (k && vaulted.has(k)) n++; } if (n) throw new Error(`${t}: ${f} holds ${n} vault sentence${n > 1 ? "s" : ""} (bank/VAULT.tsv): nothing is counted from the vault`); }
  return blocks;
}
function one(dir, held, vaulted) {
  const t = path.basename(dir), files = fs.readdirSync(dir).filter((x) => x.endsWith(".conllu")), pick = (s) => files.find((x) => x.endsWith(`-ud-${s}.conllu`)) ?? null, read = (f) => fs.readFileSync(path.join(dir, f), "utf8");
  const train = pick("train"), dev = pick("dev"), h = held.get(t), refuse = (f) => { if (h && h.rule === WHOLE && h.file === f) throw new Error(`${t}: ${f} is held out (bank/HELD-OUT.tsv) and is not a fitting file`); return f; }, join = (blocks) => blocks.join("\n\n") + "\n\n";
  if (train) { const c = read(refuse(train)), cb = checked(t, train, c, held, vaulted), d = dev ? read(refuse(dev)) : null; if (dev) checked(t, dev, d, held, vaulted);
    return { name: t, count: c, weigh: dev ? d : c, fit: dev ? c : join(cb.filter((_, i) => i % 10 < 8)), select: dev ? d : join(cb.filter((_, i) => i % 10 === 8)), parts: { count: "train", weigh: dev ? "dev" : "train" } }; }
  const sole = pick("test") ?? dev; if (!sole) throw new Error(`${t}: no CoNLL-U file`);
  if (h && h.rule !== TENTH) throw new Error(`${t}: ${sole} is held out whole (bank/HELD-OUT.tsv)`);
  const text = read(sole), all = sentences(text), ids = all.map((b) => line(b, "# sent_id =") ?? ""), w = lists(ids); for (const [name, x] of held) if (x.rule === WHOLE && w.includes(x.ids)) throw new Error(`${t}: ${sole} holds the held-out sentences of ${name} (bank/HELD-OUT.tsv), whatever it is called: not a fitting file`);
  const nine = all.filter((_, i) => i % 10 !== 9); if (vaulted.size) { let n = 0; for (const b of nine) { const k = sentenceKey(line(b, "# sent_id ="), line(b, "# text =")); if (k && vaulted.has(k)) n++; } if (n) throw new Error(`${t}: ${sole} holds ${n} vault sentence${n > 1 ? "s" : ""} (bank/VAULT.tsv): nothing is counted from the vault`); }
  const kept = join(nine); return { name: t, count: kept, weigh: kept, fit: join(all.filter((_, i) => i % 10 < 8)), select: join(all.filter((_, i) => i % 10 === 8)), parts: { count: "the nine tenths not held out", weigh: "of those" } };
}
export function fittingTrees(folders, { held = heldOut(), vaulted = vault(), nonCommercial: nc = false } = {}) {
  const dirs = String(folders).split(",").filter(Boolean), lic = [...new Set(dirs.map(licenceOf))], bad = lic.filter((l) => !permitted(l));
  if (bad.some((l) => !nonCommercial(l))) throw new Error(`${dirs.map((d) => path.basename(d)).join(" + ")}: licence ${bad.filter((l) => !nonCommercial(l)).join(" + ")}: these trees are not handed out (only CC BY, CC BY-SA, CC0; CC BY-NC-SA for a table labelled non-commercial)`);
  if (bad.length && !nc) throw new Error(`${dirs.map((d) => path.basename(d)).join(" + ")}: licence ${bad.join(" + ")}: non-commercial trees are handed out only for a table labelled non-commercial and kept apart (tables/nc/): fittingTrees(folders, { nonCommercial: true })`);
  const each = dirs.map((d) => one(d, held, vaulted));
  const parts = each.every((e) => e.parts.count === each[0].parts.count && e.parts.weigh === each[0].parts.weigh) ? each[0].parts : { count: "the fitting sentences", weigh: "fitting" }, all = (k) => each.map((e) => e[k]).join("\n\n");
  return { name: each.map((e) => e.name).join(" + "), count: all("count"), weigh: all("weigh"), fit: all("fit"), select: all("select"), parts, licence: bad.length ? bad.join(" + ") : lic.join(" + "), nonCommercial: bad.length > 0, dirs };
}
