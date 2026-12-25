#!/usr/bin/env node
// splits.mjs: THE ONE DOOR TO THE SENTENCES A SCORE IS MADE ON (2026-12-25). Every language's treebank is cut in four parts, by one rule for all:
//   fit        the train file; with no dev file, the sentences of the fitting file with index mod 10 under 8
//   select     the dev file; with no dev file, index mod 10 = 8 of the fitting file. At most 300 a language: a shuffle seeded by SEED and the stem, the first 300
//   confirm-A  the first held-out sample (2026-12-25): held-out per bank/HELD-OUT.tsv, the same seeded shuffle, the first 300
//   fresh      held-out, not confirm-A, not in USED.tsv (sentences earlier work has read). A seeded third of it is the VAULT (bank/VAULT.tsv); the rest is five folds, fold-0 … fold-4
// A sentence's lot (vault or which fold) is a hash of the seed, its treebank, its id and its text. A sentence with no id, or whose id and text are not its own alone in its file, is never vaulted.
// The treebank of a language is the one its codec names; the folders of treebanks are handed in UD_TREEBANKS (several, joined by ':'). There is no default.
//   node eval/scoreboard/splits.mjs --write [--used=<tsv: stem, sentence id, text hash>]     writes bank/SPLITS.tsv, bank/VAULT.tsv (counts and hashes only, never a sentence)
// The vault is handed out only where VAULT_OPEN names a claim (audit.mjs, a person); a held-out part only where BOARD_CLAIM does (confirm.mjs).
import fs from "node:fs"; import path from "node:path"; import crypto from "node:crypto"; import { fileURLToPath, pathToFileURL } from "node:url";
const HERE = path.dirname(fileURLToPath(import.meta.url)); export const ROOT = path.resolve(HERE, "../..");
export const SEED = 20261225, CAP = 300, WHOLE = "the whole test file", TENTH = "every tenth sentence (index mod 10 = 9)", FOLDS = 5;
export const sha = (b) => crypto.createHash("sha256").update(b).digest("hex");
export const tsv = (f) => (fs.existsSync(f) ? fs.readFileSync(f, "utf8").split("\n").filter(Boolean).map((l) => l.split("\t")) : []);
export const stores = () => { const v = process.env.UD_TREEBANKS; if (!v) throw new Error("UD_TREEBANKS is not handed in (the folders that hold UD_* treebanks, joined by ':')"); return v.split(":").filter(Boolean); };
const base = (r) => String(r ?? "").split(":")[0], fset = (f) => (f && f !== "_" ? String(f).split("|").sort() : []);
// CoNLL-U to sentences: index (its place among the sentences of the file), id, text, words. Words the trees cut out of one written word carry that word's range.
export function sentencesOf(text) { const out = []; let i = 0;
  for (const b of text.split("\n\n")) { const lines = b.split("\n").filter(Boolean), words = []; let txt = null, sid = null, range = null; if (!lines.some((l) => l[0] !== "#")) continue; const index = i++;
    for (const l of lines) { if (l.startsWith("# text =")) { txt = l.slice(8).trim(); continue; } if (l.startsWith("# sent_id =")) { sid = l.slice(11).trim(); continue; } if (l[0] === "#") continue;
      const f = l.split("\t"), id = f[0]; if (id.includes(".")) continue; if (id.includes("-")) { const [a, b2] = id.split("-").map(Number); range = { a, b: b2, form: f[1] }; continue; }
      const n = +id, inR = range && n >= range.a && n <= range.b ? range : null; words.push({ id: n, form: f[1], upos: f[3], feats: fset(f[5]), head: +f[6], rel: base(f[7]), range: inR, k: inR ? n - inR.a : 0 }); }
    out.push({ index, sid, text: txt, words }); }
  return out; }
export function rng(seed) { let x = seed >>> 0; return () => (x = (Math.imul(x, 1664525) + 1013904223) >>> 0) / 4294967296; }
export function shuffle(a, rnd) { const o = a.slice(); for (let i = o.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } return o; }
export const seedOf = (stem) => { let h = SEED; for (const ch of stem) h = (Math.imul(h, 31) + ch.codePointAt(0)) >>> 0; return h; };
export const keyOf = (sid, text) => (sid != null && text != null ? sha(`${sid}\n${text}`).slice(0, 12) : null);   // what a sentence is known by in VAULT.tsv and USED.tsv: never its words
const lotOf = (tb, s) => parseInt(sha(`${SEED}\t${tb}\t${s.sid}\t${s.text}`).slice(0, 8), 16) % 15;   // 0 3 6 9 12: the vault (a third); the other ten: the folds, two lots each
const FOLD_OF = new Map([1, 2, 4, 5, 7, 8, 10, 11, 13, 14].map((n, i) => [n, i % FOLDS]));
// THE ONE WAY FRESH SENTENCES ARE SHARED OUT (scripts/improve/splits.mjs calls it too, so there is one vault and one set of folds): whole = the file's sentences; order = the held-out ones, drawn; the first CAP are confirm-A
export function shareOut(tb, whole, order, used) { const seen = new Set(order.slice(0, CAP).map((s) => s.index)), n = new Map(); for (const s of whole) { const k = keyOf(s.sid, s.text); if (k) n.set(k, (n.get(k) ?? 0) + 1); }
  const fresh = order.slice(CAP).filter((s) => !seen.has(s.index) && !used.has(keyOf(s.sid, s.text))).sort((a, b) => a.index - b.index), own = (s) => { const k = keyOf(s.sid, s.text); return k && n.get(k) === 1; };
  const vault = fresh.filter((s) => own(s) && lotOf(tb, s) % 3 === 0), inVault = new Set(vault.map((s) => s.index)), foldOf = (s) => (own(s) ? FOLD_OF.get(lotOf(tb, s)) : s.index % FOLDS); return { fresh, vault, folds: Array.from({ length: FOLDS }, (_, k) => fresh.filter((s) => !inVault.has(s.index) && foldOf(s) === k)) }; }
export const heldOut = () => new Map(tsv(path.join(ROOT, "bank/HELD-OUT.tsv")).slice(1).map((c) => [c[0], { commit: c[1], file: c[2], rule: c[3], sentences: +c[4], ids: c[5] }]));
export const listed = () => { const m = new Map(); for (const c of tsv(path.join(ROOT, "bank/SPLITS.tsv")).slice(1)) (m.get(c[0]) ?? m.set(c[0], {}).get(c[0]))[c[2]] = { treebank: c[1], file: c[3], rule: c[4], sentences: +c[5], ids: c[6] }; return m; };
export const vaultKeys = () => new Set(tsv(path.join(ROOT, "bank/VAULT.tsv")).slice(1).map((c) => c[1]));
export const usedKeys = () => new Set(tsv(path.join(HERE, "USED.tsv")).slice(1).map((c) => c[0]));
// where a language's treebank is: of the stores that hold its test file, the one whose fitting file is the very file the codec was fitted on (by sha256), else the first
export function locate(meta) {
  const tb = meta.treebank ?? (String(meta.seed ?? "").startsWith("UD_") ? String(meta.seed).split("#")[0] : null); if (!tb) return { gap: "the codec names no treebank" };
  const pick = (d, s) => (fs.existsSync(d) ? fs.readdirSync(d).find((x) => x.endsWith(`-ud-${s}.conllu`)) ?? null : null), same = (d) => !!(meta.file && meta.sha256 && fs.existsSync(path.join(d, meta.file)) && sha(fs.readFileSync(path.join(d, meta.file))) === meta.sha256);
  const cands = stores().map((u) => path.join(u, tb)).filter((d) => fs.existsSync(d)); if (!cands.length) return { tb, gap: "treebank not on disk" }; const withTest = cands.filter((d) => pick(d, "test")); if (!withTest.length) return { tb, gap: "no test split on disk" };
  const dir = withTest.find(same) ?? withTest[0], test = pick(dir, "test"), train = pick(dir, "train"), dev = pick(dir, "dev"), held = heldOut().get(tb), rule = held && held.file === test ? held.rule : meta.file === test ? TENTH : WHOLE;
  if (rule === WHOLE && meta.file === test) return { tb, gap: "contradiction: codec fitted on the test file, held-out list says whole" };
  return { tb, dir, test, train, dev, rule, ruleFrom: held && held.file === test ? "bank/HELD-OUT.tsv" : "the codec's own meta", held, fittedFileSame: meta.file && meta.sha256 ? (same(dir) ? "yes" : fs.existsSync(path.join(dir, meta.file)) ? "NO" : "fitting file not here") : "not recorded" };
}
const cache = new Map(), fileOf = (dir, f) => { const k = path.join(dir, f); if (!cache.has(k)) { cache.clear(); cache.set(k, sentencesOf(fs.readFileSync(k, "utf8"))); } return cache.get(k); };
// one part of one language: { file, rule, sentences } in the order they are scored. loc is locate()'s answer.
export function partOf(stem, split, loc, { used = usedKeys(), complement = false } = {}) {
  const ok = (s) => s.text && s.words.length, draw = (list) => shuffle(list.filter(ok), rng(seedOf(stem))), fitting = loc.train ?? loc.test;
  if (split === "fit") return loc.train && loc.dev ? { file: loc.train, rule: "the train file", sentences: fileOf(loc.dir, loc.train).filter(ok) } : { file: fitting, rule: "index mod 10 under 8", sentences: fileOf(loc.dir, fitting).filter((s) => s.index % 10 < 8).filter(ok) };
  if (split === "select") { const all = loc.dev ? fileOf(loc.dir, loc.dev) : fileOf(loc.dir, fitting).filter((s) => s.index % 10 === 8); return { file: loc.dev ?? fitting, rule: loc.dev ? "the dev file" : "index mod 10 = 8", all: all.filter(ok).length, sentences: draw(all).slice(0, CAP) }; }
  const whole = fileOf(loc.dir, loc.test), heldAll = whole.filter((s) => (complement ? loc.rule !== WHOLE && s.index % 10 !== 9 : loc.rule === WHOLE || s.index % 10 === 9)), order = draw(heldAll);
  if (split === "confirm-A") { if (!process.env.BOARD_CLAIM && !complement) throw new Error("confirm-A is held out: it is read through confirm.mjs, once a claim"); return { file: loc.test, rule: loc.rule, all: order.length, heldAll, sentences: order.slice(0, CAP) }; }
  const { fresh, vault, folds } = shareOut(loc.tb, whole, order, used);
  if (split === "fresh") return { file: loc.test, rule: "held-out, not confirm-A, not used", sentences: fresh, count: fresh.length };
  if (split === "vault") { if (!process.env.VAULT_OPEN) throw new Error("the vault is closed: a person opens it through audit.mjs with VAULT_OPEN=<claim>"); return { file: loc.test, rule: "fresh, lot 0 of 3", sentences: vault }; }
  if (split === "vault-keys") return { file: loc.test, rule: "fresh, lot 0 of 3", keys: vault.map((s) => keyOf(s.sid, s.text)), ids: vault.map((s) => s.sid) };
  const m = /^fold-(\d)$/.exec(split); if (m && +m[1] < FOLDS) { if (!process.env.BOARD_CLAIM) throw new Error(`${split} is held out: it is read through confirm.mjs, once a claim`); return { file: loc.test, rule: `fresh, not vault, fold ${m[1]} of ${FOLDS}`, sentences: folds[+m[1]] }; }   // regex-ok: a split's name
  if (split === "fold-sizes") return { sizes: folds };
  throw new Error(`no such split: ${split}`);
}
export const idsHash = (sentences) => sha(sentences.map((s) => s.sid ?? `#${s.index}`).join("\n"));
// every codec language the priors hold, in order
export const stemsIn = (priors) => [...new Set(fs.readdirSync(priors).filter((x) => x.startsWith("ud-parser-") && x.endsWith(".json.gz")).map((x) => x.split("-")[2]))].sort();

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = Object.fromEntries(process.argv.slice(2).map((a) => { const i = a.indexOf("="); return i < 0 ? [a.slice(2), true] : [a.slice(2, i), a.slice(i + 1)]; }));
  if (!args.write) { console.error("node eval/scoreboard/splits.mjs --write [--used=<tsv>]"); process.exit(2); }
  const priors = process.env.FOLD_UD_CODECS ?? process.env.KHORA_PRIORS_DIR; if (!priors) throw new Error("the priors folder is not handed in (FOLD_UD_CODECS)");
  // the sentences earlier work has read: kept as hashes of id and text
  if (args.used) { const keys = [...new Set(tsv(args.used).slice(1).map((c) => c[0]))].sort(); fs.writeFileSync(path.join(HERE, "USED.tsv"), "hash of a held-out sentence's id and text (sentences read by earlier work; they are in no fresh fold and not in the vault)\n" + keys.join("\n") + "\n"); }
  const R = await import(pathToFileURL(path.join(ROOT, "reader/reading.js")).href), used = usedKeys(), rows = [["stem", "treebank", "split", "file", "rule", "sentences", "sha256 of the sentence ids, one a line"]], vault = [["treebank", "hash of the sentence's id and text"]]; let nv = 0;
  for (const stem of stemsIn(priors)) { let p; try { p = await R.rowsOfWithPaniniRoles(stem); } catch { continue; } const loc = locate(p?.grammar?.model?.meta ?? {}); if (loc.gap) { console.error(stem, loc.gap); continue; }
    process.env.BOARD_CLAIM = "writing the lists";   // the lists are written from ids and hashes; nothing is read by the reader here
    const row = (split, part) => rows.push([stem, loc.tb, split, part.file, part.rule, part.sentences.length, idsHash(part.sentences)]);
    row("fit", partOf(stem, "fit", loc)); row("select", partOf(stem, "select", loc)); row("confirm-A", partOf(stem, "confirm-A", loc)); row("fresh", partOf(stem, "fresh", loc, { used }));
    const folds = partOf(stem, "fold-sizes", loc, { used }).sizes; folds.forEach((f, k) => rows.push([stem, loc.tb, `fold-${k}`, loc.test, `fresh, not vault, fold ${k} of ${FOLDS}`, f.length, idsHash(f)]));
    const v = partOf(stem, "vault-keys", loc, { used }); rows.push([stem, loc.tb, "vault", loc.test, v.rule, v.keys.length, sha(v.ids.join("\n"))]); for (const k of v.keys) vault.push([loc.tb, k]); nv += v.keys.length; delete process.env.BOARD_CLAIM; cache.clear(); }
  fs.writeFileSync(path.join(ROOT, "bank/SPLITS.tsv"), rows.map((r) => r.join("\t")).join("\n") + "\n"); fs.writeFileSync(path.join(ROOT, "bank/VAULT.tsv"), vault.map((r) => r.join("\t")).join("\n") + "\n");
  console.log(`bank/SPLITS.tsv: ${rows.length - 1} rows, ${new Set(rows.slice(1).map((r) => r[0])).size} languages; bank/VAULT.tsv: ${nv} sentences`); process.exit(0);
}
