#!/usr/bin/env node
// splits.mjs: THE ONE DOOR TO THE SENTENCES A SCORE IS MADE ON (2026-12-25). Every language's treebank is cut in four parts, by one rule for all:
//   fit        the train file; with no dev file, the sentences of the fitting file with index mod 10 under 8
//   select     the dev file; with no dev file, index mod 10 = 8 of the fitting file. At most 300 a language: a shuffle seeded by SEED and the stem, the first 300
//   confirm-A  the first held-out sample (2026-12-25): held-out per bank/HELD-OUT.tsv, the same seeded shuffle, the first 300
//   fresh      held-out, not confirm-A, not in USED.tsv (sentences earlier work has read). A seeded third of it is the VAULT (bank/VAULT.tsv); the rest is five folds, fold-0 … fold-4
// A sentence's lot (vault or which fold) is a hash of the seed, its treebank, its id and its text. A sentence with no id, or whose id and text are not its own alone in its file, is never vaulted.
// The treebank of a language is the one its codec names; the folders of treebanks are handed in UD_TREEBANKS (several, joined by ':'). There is no default.
//   node eval/scoreboard/splits.mjs --write [--used=<list: a head line, then the hash of a sentence a line, as USED.tsv is>]     writes bank/SPLITS.tsv, bank/VAULT.tsv (counts and hashes only, never a sentence)
// The list of what has been read only grows, and the vault of a treebank on file only loses what has been read since: a --used list that drops a sentence, and a cut that would give another vault, are refused.
// A held-out part is handed out only to the run whose claim took it (takePart, below; confirm.mjs, and audit.mjs for the vault). Its counts and hashes are open (countsOf); what is fresh is never handed out whole.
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
export const isKey = (k) => typeof k === "string" && k.length === 12 && [...k].every((c) => "0123456789abcdef".includes(c));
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
// ---- how a held-out part is opened ----
// SPENT.tsv is the one list of what has been read: claim, part, and the hash of the ticket that opens it. takePart writes the row and gives the ticket to the program that asked; that program hands it to the reading it
// starts (BOARD_TICKET), and nothing else opens the part: not a name in the environment, not a claim made earlier. So a part is read by one run. The vault of one language is written vault/stem: once one is read, the whole is not whole. A part is asked for by its exact name and no other spelling.
// The vault, whole or one language of it, is given only when a person is named, here at the door and not only in the programs that knock (2026-12-25: a third program had walked past the two that asked). Who it was is written in VAULT-OPENED.tsv.
const OPENED = path.join(HERE, "VAULT-OPENED.tsv"), oneLine = (s) => typeof s === "string" && s !== "" && s.trim() === s && ![...s].some((c) => c < " ");
export const SPENT = path.join(HERE, "SPENT.tsv"), CONFIRM_PARTS = Object.freeze(["confirm-A", ...Array.from({ length: FOLDS }, (_, k) => `fold-${k}`)]), HELD_PARTS = [...CONFIRM_PARTS, "vault"];   // CONFIRM_PARTS: all that a confirm reading may ask for
const vaultStem = (p) => (typeof p === "string" && p.startsWith("vault/") && listed().has(p.slice(6)) ? p.slice(6) : null);   // a language of the vault is one on file, by its own name
const within = (a, b) => a === b || a.startsWith(`${b}/`) || b.startsWith(`${a}/`), spentRows = () => { if (!fs.existsSync(SPENT)) throw new Error("the list of what is spent (eval/scoreboard/SPENT.tsv) is not there: nothing held out is opened"); return tsv(SPENT).slice(1); };
export const readBy = (part) => spentRows().filter((r) => within(r[1], part)).map((r) => r[0]);
// THE EXAM SUPPLY, on record (2026-12-26): the parts the self-improving loop may still confirm on. A part is listed by a person; one that is in SPENT.tsv counts no longer. No list, nothing.
export const SUPPLY = path.join(HERE, "SUPPLY.tsv");
export const unread = () => tsv(SUPPLY).slice(1).map((r) => r[0]).filter((p) => CONFIRM_PARTS.includes(p) && !readBy(p).length);
export function takePart(claim, parts, { person } = {}) { if (!oneLine(claim)) throw new Error("a claim needs a name of one line, with no tab in it"); if (!Array.isArray(parts) || !parts.length) throw new Error("say which held-out parts, as a list");
  const vault = parts.filter((p) => p === "vault" || vaultStem(p)); if (vault.length && !oneLine(person)) throw new Error("the vault is closed: only a person opens it, and the person is named (one line)");
  for (const p of parts) { if (!HELD_PARTS.includes(p) && !vaultStem(p)) throw new Error(`${String(p)} is not a held-out part`); const by = readBy(p); if (by.length) throw new Error(`${p} is spent: ${by.includes(claim) ? `claim ${claim} has already read ${p}` : `it was read by ${by.join(", ")}`} (eval/scoreboard/SPENT.tsv). A held-out part is read once, whoever asks and under whatever name`); }
  const ticket = crypto.randomBytes(16).toString("hex"), h = sha(ticket).slice(0, 32); fs.appendFileSync(SPENT, (fs.readFileSync(SPENT, "utf8").endsWith("\n") ? "" : "\n") + parts.map((p) => `${claim}\t${p}\t${h}\n`).join(""));
  for (const p of parts) if (spentRows().find((r) => within(r[1], p))[2] !== h) throw new Error(`${p} is spent: another run took it at the same moment`);   // two runs at once: the row that stands first holds the part
  if (vault.length) { if (!fs.existsSync(OPENED)) fs.writeFileSync(OPENED, "claim\tperson\tpart\n"); fs.appendFileSync(OPENED, vault.map((p) => `${claim}\t${person}\t${p}\n`).join("")); }
  return ticket; }
// throws unless this run holds the ticket of the first claim on this part (of the whole, or of this language's share of it)
export function mustHold(part, stem) { const t = process.env.BOARD_TICKET, r = t ? spentRows().find((x) => x[1] === part || x[1] === `${part}/${stem}`) : null; if (r && r[2] === sha(t).slice(0, 32)) return;
  throw new Error(part === "vault" ? "the vault is closed: a person opens it, once, through audit.mjs" : `${part} is held out: it is read through confirm.mjs, once, whoever asks`); }
// a language's sentences, as this file shares them out. Not exported: what leaves here is a part (partOf) or its counts (countsOf)
const ok = (s) => s.text && s.words.length, draw = (stem, list) => shuffle(list.filter(ok), rng(seedOf(stem)));
const held = (stem, loc, complement = false) => { const whole = fileOf(loc.dir, loc.test); return { whole, order: draw(stem, whole.filter((s) => (complement ? loc.rule !== WHOLE && s.index % 10 !== 9 : loc.rule === WHOLE || s.index % 10 === 9))) }; };
// one part of one language: { file, rule, sentences } in the order they are scored. loc is locate()'s answer. complement: of a one-file treebank, a sample of what is NOT held out.
export function partOf(stem, split, loc, { complement = false } = {}) { const fitting = loc.train ?? loc.test, closed = (f) => { const h = heldOut().get(path.basename(loc.dir)); if (f === loc.test && (loc.rule === WHOLE || (h?.file === f && h.rule === WHOLE))) throw new Error(`${f} is held out whole: no fit, no select and no sample comes from it`); };
  if (split === "fit") { closed(fitting); return loc.train && loc.dev ? { file: loc.train, rule: "the train file", sentences: fileOf(loc.dir, loc.train).filter(ok) } : { file: fitting, rule: "index mod 10 under 8", sentences: fileOf(loc.dir, fitting).filter((s) => s.index % 10 < 8).filter(ok) }; }
  if (split === "select") { const from = loc.dev ?? fitting; closed(from); const all = loc.dev ? fileOf(loc.dir, loc.dev) : fileOf(loc.dir, fitting).filter((s) => s.index % 10 === 8); return { file: from, rule: loc.dev ? "the dev file" : "index mod 10 = 8", all: all.filter(ok).length, sentences: draw(stem, all).slice(0, CAP) }; }
  if (split === "confirm-A" && complement) { if (loc.rule !== WHOLE) closed(loc.test); const { order } = held(stem, loc, true); return { file: loc.test, rule: loc.rule, all: order.length, sentences: order.slice(0, CAP) }; }
  if (split === "fresh" || split === "fold-sizes" || split === "vault-keys") throw new Error(`${split} is held out and never handed out: its counts and hashes are in countsOf`);
  if (!HELD_PARTS.includes(split)) throw new Error(`no such split: ${split}`);
  mustHold(split, stem); const { whole, order } = held(stem, loc); if (split === "confirm-A") return { file: loc.test, rule: loc.rule, all: order.length, sentences: order.slice(0, CAP) };
  const { vault, folds } = shareOut(loc.tb, whole, order, usedKeys()); return split === "vault" ? { file: loc.test, rule: VAULT_RULE, sentences: vault } : { file: loc.test, rule: foldRule(+split.slice(5)), sentences: folds[+split.slice(5)] };
}
const VAULT_RULE = "fresh, lot 0 of 3", foldRule = (k) => `fresh, not vault, fold ${k} of ${FOLDS}`;
// what the lists hold of a language's held-out sentences: counts and hashes, never a sentence. Open to anybody.
export function countsOf(stem, loc, { used = usedKeys() } = {}) { const { whole, order } = held(stem, loc), { fresh, vault, folds } = shareOut(loc.tb, whole, order, used), of = (rule, list) => ({ rule, count: list.length, ids: idsHash(list) });
  return { file: loc.test, confirm: of(loc.rule, order.slice(0, CAP)), fresh: of("held-out, not confirm-A, not used", fresh), folds: folds.map((f, k) => of(foldRule(k), f)), vault: { rule: VAULT_RULE, count: vault.length, ids: sha(vault.map((s) => s.sid).join("\n")), keys: vault.map((s) => keyOf(s.sid, s.text)) } }; }
export const idsHash = (sentences) => sha(sentences.map((s) => s.sid ?? `#${s.index}`).join("\n"));
// every codec language the priors hold, in order
export const stemsIn = (priors) => [...new Set(fs.readdirSync(priors).filter((x) => x.startsWith("ud-parser-") && x.endsWith(".json.gz")).map((x) => x.split("-")[2]))].sort();

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = Object.fromEntries(process.argv.slice(2).map((a) => { const i = a.indexOf("="); return i < 0 ? [a.slice(2), true] : [a.slice(2, i), a.slice(i + 1)]; }));
  if (!args.write) { console.error("node eval/scoreboard/splits.mjs --write [--used=<tsv>]"); process.exit(2); }
  const no = (why) => { console.error(`refused: ${why}. Nothing is written`); process.exit(1); }, US = path.join(HERE, "USED.tsv"), VA = path.join(ROOT, "bank/VAULT.tsv"), was = usedKeys(), wasVault = tsv(VA).slice(1), onFile = new Set([...listed().values()].flatMap((L) => Object.values(L).map((r) => r.treebank)).concat(wasVault.map((r) => r[0])));
  const priors = process.env.FOLD_UD_CODECS ?? process.env.KHORA_PRIORS_DIR; if (!priors) throw new Error("the priors folder is not handed in (FOLD_UD_CODECS)");
  // the sentences earlier work has read: kept as hashes of id and text
  if (!fs.existsSync(US)) no("the list of what has been read (eval/scoreboard/USED.tsv) is not there: without it, what is fresh cannot be told"); let used = was;
  if ("used" in args) { const rows = typeof args.used === "string" && args.used && fs.existsSync(args.used) ? tsv(args.used) : no("--used names no list"), keys = rows.slice(1).map((c) => c[0]), bad = keys.filter((k) => !isKey(k)).length; if (isKey(rows[0]?.[0])) no("--used has no head line: its first sentence would be lost"); if (bad) no(`--used has ${bad} lines that do not begin with a sentence's hash`);
    used = new Set(keys); const lost = [...was].filter((k) => !used.has(k)).length; if (lost) no(`--used drops ${lost} of the ${was.size} sentences on file as read. A sentence that has been read stays read`); }
  const R = await import(pathToFileURL(path.join(ROOT, "reader/reading.js")).href), rows = [["stem", "treebank", "split", "file", "rule", "sentences", "sha256 of the sentence ids, one a line"]], vault = [["treebank", "hash of the sentence's id and text"]]; let nv = 0;
  for (const stem of stemsIn(priors)) { let p; try { p = await R.rowsOfWithPaniniRoles(stem); } catch { continue; } const loc = locate(p?.grammar?.model?.meta ?? {}); if (loc.gap) { console.error(stem, loc.gap); continue; }
    const row = (split, file, rule, count, ids) => rows.push([stem, loc.tb, split, file, rule, count, ids]); for (const split of ["fit", "select"]) { const part = partOf(stem, split, loc); row(split, part.file, part.rule, part.sentences.length, idsHash(part.sentences)); }
    const n = countsOf(stem, loc, { used }), put = (split, x) => row(split, n.file, x.rule, x.count, x.ids); put("confirm-A", n.confirm); put("fresh", n.fresh); n.folds.forEach((f, k) => put(`fold-${k}`, f)); put("vault", n.vault); for (const k of n.vault.keys) vault.push([loc.tb, k]); nv += n.vault.count; cache.clear(); }
  // a treebank on file keeps its vault, less what has been read since: nothing sealed falls out of the list because a bank is not on this disk, and nothing already handed out in another part is sealed
  const setOf = (R) => { const m = new Map(); for (const [t, k] of R) (m.get(t) ?? m.set(t, new Set()).get(t)).add(k); return m; }, A = setOf(wasVault), B = setOf(vault.slice(1)), other = [...onFile].filter((t) => { const a = [...(A.get(t) ?? [])].filter((k) => !used.has(k)), b = B.get(t) ?? new Set(); return a.length !== b.size || a.some((k) => !b.has(k)); }).sort(); if (other.length) no(`the vault of ${other.slice(0, 5).join(", ")}${other.length > 5 ? ` and ${other.length - 5} more` : ""} would not be the one on file less what has been read since (is every treebank in UD_TREEBANKS?)`);
  if (used !== was) fs.writeFileSync(US, "hash of a held-out sentence's id and text (sentences read by earlier work; they are in no fresh fold and not in the vault)\n" + [...used].sort().join("\n") + "\n");
  fs.writeFileSync(path.join(ROOT, "bank/SPLITS.tsv"), rows.map((r) => r.join("\t")).join("\n") + "\n"); fs.writeFileSync(path.join(ROOT, "bank/VAULT.tsv"), vault.map((r) => r.join("\t")).join("\n") + "\n");
  console.log(`bank/SPLITS.tsv: ${rows.length - 1} rows, ${new Set(rows.slice(1).map((r) => r[0])).size} languages; bank/VAULT.tsv: ${nv} sentences`); process.exit(0);
}
